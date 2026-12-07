import { describe, it } from "node:test";
import assert from "node:assert/strict";
import quizService, {
  gradeQuizSubmission,
  validateQuizInput,
} from "../src/services/quiz.service.js";
import AppError from "../src/utils/AppError.js";

describe("Quiz Creation Validation", () => {
  it("calculates totalMarks and normalizes valid quiz payload", () => {
    const result = validateQuizInput({
      title: "  Midterm Review Quiz  ",
      description: "Covers chapters 1-3",
      durationMinutes: 20,
      questions: [
        {
          questionText: "What is 2 + 2?",
          questionType: "MCQ",
          marks: 5,
          options: [
            { optionText: "3", isCorrect: false },
            { optionText: "4", isCorrect: true },
          ],
        },
        {
          questionText: "HTTP is stateless.",
          questionType: "TRUE_FALSE",
          marks: 3,
          options: [
            { optionText: "True", isCorrect: true },
            { optionText: "False", isCorrect: false },
          ],
        },
      ],
    });

    assert.equal(result.title, "Midterm Review Quiz");
    assert.equal(result.totalMarks, 8);
    assert.equal(result.status, "PUBLISHED");
    assert.equal(result.questions.length, 2);
  });

  it("rejects quiz without a title or without questions", () => {
    assert.throws(
      () =>
        validateQuizInput({
          title: "",
          durationMinutes: 15,
          questions: [
            {
              questionText: "Q1",
              options: [
                { optionText: "A", isCorrect: true },
                { optionText: "B", isCorrect: false },
              ],
            },
          ],
        }),
      (err) => err instanceof AppError && err.statusCode === 400
    );

    assert.throws(
      () =>
        validateQuizInput({
          title: "Quiz 1",
          durationMinutes: 15,
          questions: [],
        }),
      (err) => err instanceof AppError && err.statusCode === 400
    );
  });

  it("rejects a question with no correct option", () => {
    assert.throws(
      () =>
        validateQuizInput({
          title: "Quiz 1",
          durationMinutes: 10,
          questions: [
            {
              questionText: "Pick one",
              marks: 2,
              options: [
                { optionText: "A", isCorrect: false },
                { optionText: "B", isCorrect: false },
              ],
            },
          ],
        }),
      (err) => err instanceof AppError && err.statusCode === 400
    );
  });
});

describe("Automated Score Calculation", () => {
  const sampleQuestions = [
    {
      id: 1,
      marks: 4,
      options: [
        { id: 10, isCorrect: true },
        { id: 11, isCorrect: false },
      ],
    },
    {
      id: 2,
      marks: 6,
      options: [
        { id: 20, isCorrect: false },
        { id: 21, isCorrect: true },
      ],
    },
  ];

  it("awards full marks when all answers are correct", () => {
    const graded = gradeQuizSubmission(sampleQuestions, [
      { questionId: 1, selectedOptionId: 10 },
      { questionId: 2, selectedOptionId: 21 },
    ]);

    assert.equal(graded.score, 10);
    assert.equal(graded.totalMarks, 10);
    assert.equal(graded.percentage, 100);
    assert.equal(graded.correctCount, 2);
  });

  it("awards partial weighted marks when some answers are wrong or missing", () => {
    const graded = gradeQuizSubmission(sampleQuestions, [
      { questionId: 1, selectedOptionId: 10 },
      { questionId: 2, selectedOptionId: 20 },
    ]);

    assert.equal(graded.score, 4);
    assert.equal(graded.totalMarks, 10);
    assert.equal(graded.percentage, 40);
    assert.equal(graded.correctCount, 1);
  });

  it("awards zero marks when all answers are wrong or unmapped", () => {
    const graded = gradeQuizSubmission(sampleQuestions, [
      { questionId: 1, selectedOptionId: 999 },
    ]);

    assert.equal(graded.score, 0);
    assert.equal(graded.percentage, 0);
    assert.equal(graded.correctCount, 0);
  });
});

describe("Duplicate Attempt Prevention", () => {
  it("throws 409 Conflict if student already has an attempt for the quiz", async () => {
    const now = new Date();
    const fakeDb = {
      quiz: {
        findUnique: async () => ({
          id: 5,
          courseId: 2,
          status: "PUBLISHED",
          startDate: new Date(now.getTime() - 60_000),
          endDate: new Date(now.getTime() + 60_000),
          questions: [],
        }),
      },
      enrollment: {
        findUnique: async () => ({ status: "ENROLLED" }),
      },
      quizAttempt: {
        findFirst: async () => ({ id: 99 }),
      },
    };

    await assert.rejects(
      () =>
        quizService.submitQuizAttempt(
          {
            quizId: 5,
            answers: [],
            studentId: 12,
          },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 409
    );
  });
});
