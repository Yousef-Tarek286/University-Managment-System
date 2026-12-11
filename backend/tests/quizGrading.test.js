import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeAggregatedAttemptGrade,
  gradeAttemptQuestions,
  gradeSingleQuestion,
  isReviewVisible,
  sanitizeQuestionForTaking,
  validateQuestionInput,
} from "../src/services/quizGrading.service.js";
import AppError from "../src/utils/AppError.js";

describe("Question Validation (All 8 Types)", () => {
  it("validates MCQ_SINGLE, MCQ_MULTI, TRUE_FALSE, SHORT_ANSWER, NUMERICAL, ESSAY, MATCHING, FILL_BLANK", () => {
    const mcqSingle = validateQuestionInput({
      questionText: "2 + 2?",
      questionType: "MCQ_SINGLE",
      defaultMarks: 2,
      options: [
        { optionText: "3", isCorrect: false },
        { optionText: "4", isCorrect: true },
      ],
    });
    assert.equal(mcqSingle.questionType, "MCQ_SINGLE");

    const mcqMulti = validateQuestionInput({
      questionText: "Select primes",
      questionType: "MCQ_MULTI",
      defaultMarks: 4,
      options: [
        { optionText: "2", isCorrect: true },
        { optionText: "3", isCorrect: true },
        { optionText: "4", isCorrect: false },
      ],
      config: { allowPartialCredit: true },
    });
    assert.equal(mcqMulti.config.allowPartialCredit, true);

    const shortAns = validateQuestionInput({
      questionText: "Capital of Egypt?",
      questionType: "SHORT_ANSWER",
      defaultMarks: 2,
      config: { acceptedAnswers: ["Cairo", "Al-Qahirah"], caseSensitive: false },
    });
    assert.equal(shortAns.options.length, 2);

    const numerical = validateQuestionInput({
      questionText: "Value of pi to 2 decimals?",
      questionType: "NUMERICAL",
      defaultMarks: 3,
      config: { correctValue: 3.14, tolerance: 0.02, unit: "rad" },
    });
    assert.equal(numerical.config.correctValue, 3.14);

    const essay = validateQuestionInput({
      questionText: "Explain ACID properties.",
      questionType: "ESSAY",
      defaultMarks: 10,
      config: { minWords: 20, maxWords: 500 },
    });
    assert.equal(essay.config.minWords, 20);

    const matching = validateQuestionInput({
      questionText: "Match HTTP verbs",
      questionType: "MATCHING",
      defaultMarks: 4,
      options: [
        { optionText: "GET", matchText: "Read" },
        { optionText: "POST", matchText: "Create" },
      ],
    });
    assert.equal(matching.options[0].matchText, "Read");

    const fillBlank = validateQuestionInput({
      questionText: "HTTP is {{1}} and runs on {{2}}.",
      questionType: "FILL_BLANK",
      defaultMarks: 4,
      config: {
        blanks: [
          { acceptedAnswers: ["stateless"] },
          { acceptedAnswers: ["TCP", "tcp"] },
        ],
      },
    });
    assert.equal(fillBlank.config.blanks.length, 2);
  });

  it("rejects invalid question configs across types", () => {
    assert.throws(
      () =>
        validateQuestionInput({
          questionText: "Bad numerical",
          questionType: "NUMERICAL",
          config: { correctValue: "abc" },
        }),
      (err) => err instanceof AppError && err.statusCode === 400
    );

    assert.throws(
      () =>
        validateQuestionInput({
          questionText: "Bad single MCQ with 2 correct",
          questionType: "MCQ_SINGLE",
          options: [
            { optionText: "A", isCorrect: true },
            { optionText: "B", isCorrect: true },
          ],
        }),
      (err) => err instanceof AppError && err.statusCode === 400
    );

    assert.throws(
      () =>
        validateQuestionInput({
          questionText: "Empty blanks",
          questionType: "FILL_BLANK",
          config: { blanks: [] },
        }),
      (err) => err instanceof AppError && err.statusCode === 400
    );
  });
});

describe("Automated Grading & Partial Credit", () => {
  it("calculates partial credit safely for MCQ_MULTI without letting guessing score full marks", () => {
    const q = {
      id: 10,
      questionType: "MCQ_MULTI",
      marks: 4,
      config: { allowPartialCredit: true },
      options: [
        { id: 1, isCorrect: true },
        { id: 2, isCorrect: true },
        { id: 3, isCorrect: false },
        { id: 4, isCorrect: false },
      ],
    };

    const half = gradeSingleQuestion(q, { selectedOptionIds: [1] }, 4);
    assert.equal(half.awardedMarks, 2);
    assert.equal(half.isCorrect, false);

    // 1 correct + 1 wrong = (1 - 1)/2 = 0
    const penaltyZero = gradeSingleQuestion(q, { selectedOptionIds: [1, 3] }, 4);
    assert.equal(penaltyZero.awardedMarks, 0);

    const full = gradeSingleQuestion(q, { selectedOptionIds: [1, 2] }, 4);
    assert.equal(full.awardedMarks, 4);
    assert.equal(full.isCorrect, true);
  });

  it("grades SHORT_ANSWER, NUMERICAL tolerance, MATCHING partial credit, FILL_BLANK, and ESSAY", () => {
    const shortQ = {
      id: 1,
      questionType: "SHORT_ANSWER",
      config: { caseSensitive: false, trimWhitespace: true },
      options: [{ id: 1, optionText: "PostgreSQL", isCorrect: true }],
    };
    assert.equal(
      gradeSingleQuestion(shortQ, { answerText: "  postgresql " }, 2).awardedMarks,
      2
    );

    const numQ = {
      id: 2,
      questionType: "NUMERICAL",
      config: { correctValue: 9.81, tolerance: 0.05 },
      options: [],
    };
    assert.equal(gradeSingleQuestion(numQ, { answerText: "9.85" }, 3).isCorrect, true);
    assert.equal(gradeSingleQuestion(numQ, { answerText: "9.90" }, 3).isCorrect, false);

    const matchQ = {
      id: 3,
      questionType: "MATCHING",
      options: [
        { id: 101, optionText: "GET", matchText: "Read" },
        { id: 102, optionText: "DELETE", matchText: "Remove" },
      ],
    };
    const matchPartial = gradeSingleQuestion(
      matchQ,
      { answerJson: { matches: { "101": "Read", "102": "Read" } } },
      4
    );
    assert.equal(matchPartial.awardedMarks, 2);
    assert.equal(matchPartial.isCorrect, false);

    const fillQ = {
      id: 4,
      questionType: "FILL_BLANK",
      config: {
        allowPartialCredit: true,
        blanks: [
          { index: 1, acceptedAnswers: ["stateless"], caseSensitive: false },
          { index: 2, acceptedAnswers: ["443"], caseSensitive: true },
        ],
      },
      options: [],
    };
    const fillPartial = gradeSingleQuestion(
      fillQ,
      { answerJson: { blanks: ["Stateless", "80"] } },
      4
    );
    assert.equal(fillPartial.awardedMarks, 2);

    const essayQ = {
      id: 5,
      questionType: "ESSAY",
      options: [],
    };
    const essayRes = gradeSingleQuestion(
      essayQ,
      { answerText: "My essay response" },
      10
    );
    assert.equal(essayRes.needsManualGrading, true);
    assert.equal(essayRes.isCorrect, null);
    assert.equal(essayRes.awardedMarks, 0);
  });

  it("flags attempt as needing manual grading when an essay exists", () => {
    const summary = gradeAttemptQuestions(
      [
        {
          marks: 2,
          question: {
            id: 1,
            questionType: "TRUE_FALSE",
            options: [
              { id: 11, optionText: "True", isCorrect: true },
              { id: 12, optionText: "False", isCorrect: false },
            ],
          },
        },
        {
          marks: 8,
          question: {
            id: 2,
            questionType: "ESSAY",
            options: [],
          },
        },
      ],
      [
        { questionId: 1, selectedOptionId: 11 },
        { questionId: 2, answerText: "Detailed explanation" },
      ]
    );

    assert.equal(summary.score, 2);
    assert.equal(summary.maxScore, 10);
    assert.equal(summary.hasManualQuestions, true);
  });
});

describe("Grading Policies & Answer Key Redaction", () => {
  it("computes HIGHEST, AVERAGE, FIRST, and LAST attempt scores", () => {
    const attempts = [
      { attemptNumber: 1, status: "GRADED", isPreview: false, score: 6 },
      { attemptNumber: 2, status: "GRADED", isPreview: false, score: 10 },
      { attemptNumber: 3, status: "GRADED", isPreview: false, score: 8 },
      { attemptNumber: 4, status: "GRADED", isPreview: true, score: 100 },
    ];

    assert.equal(computeAggregatedAttemptGrade(attempts, "HIGHEST"), 10);
    assert.equal(computeAggregatedAttemptGrade(attempts, "AVERAGE"), 8);
    assert.equal(computeAggregatedAttemptGrade(attempts, "FIRST"), 6);
    assert.equal(computeAggregatedAttemptGrade(attempts, "LAST"), 8);
  });

  it("strips correct answers, tolerances, and feedback during active attempt", () => {
    const sanitized = sanitizeQuestionForTaking({
      marks: 3,
      orderIndex: 0,
      isFlagged: false,
      optionOrder: [2, 1],
      question: {
        id: 50,
        title: "Secret check",
        questionText: "Choose 4",
        questionType: "MCQ_SINGLE",
        attachmentUrl: null,
        attachmentName: null,
        generalFeedback: "Hidden feedback",
        options: [
          { id: 1, optionText: "3", isCorrect: false, feedback: "No" },
          { id: 2, optionText: "4", isCorrect: true, feedback: "Yes!" },
        ],
      },
    });

    assert.equal(sanitized.options[0].id, 2);
    assert.equal("isCorrect" in sanitized.options[0], false);
    assert.equal("feedback" in sanitized.options[0], false);
    assert.equal("generalFeedback" in sanitized, false);
  });

  it("enforces ReviewVisibility settings accurately", () => {
    const futureClose = { endDate: new Date(Date.now() + 60_000), status: "PUBLISHED" };
    const pastClose = { endDate: new Date(Date.now() - 60_000), status: "PUBLISHED" };
    const submitted = { status: "GRADED", isReleased: false };
    const released = { status: "GRADED", isReleased: true };

    assert.equal(isReviewVisible("NEVER", futureClose, released), false);
    assert.equal(isReviewVisible("AFTER_CLOSE", futureClose, submitted), false);
    assert.equal(isReviewVisible("AFTER_CLOSE", pastClose, submitted), true);
    assert.equal(isReviewVisible("MANUAL_RELEASE", futureClose, submitted), false);
    assert.equal(isReviewVisible("MANUAL_RELEASE", futureClose, released), true);
  });
});
