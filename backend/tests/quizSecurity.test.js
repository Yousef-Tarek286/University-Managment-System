import { describe, it } from "node:test";
import assert from "node:assert/strict";
import quizAttemptService from "../src/services/quizAttempt.service.js";
import questionBankService from "../src/services/questionBank.service.js";
import quizService from "../src/services/quiz.service.js";
import AppError from "../src/utils/AppError.js";

describe("Quiz Security, Authorization & Attempt Lifecycle", () => {
  const now = new Date();

  it("forbids a doctor from creating a quiz in a course they do not teach (403)", async () => {
    const fakeDb = {
      course: {
        findUnique: async () => ({ id: 10, doctorId: 99, courseCode: "CS101", courseName: "CS" }),
      },
    };

    await assert.rejects(
      () =>
        quizService.createQuiz(
          {
            courseId: 10,
            payload: { title: "Unauthorized Quiz", durationMinutes: 15, questions: [] },
            requester: { id: 5, role: "DOCTOR" },
          },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 403
    );
  });

  it("forbids an unenrolled student from starting a quiz attempt (403)", async () => {
    const fakeDb = {
      quiz: {
        findUnique: async () => ({
          id: 1,
          courseId: 10,
          status: "PUBLISHED",
          startDate: new Date(now.getTime() - 60_000),
          endDate: new Date(now.getTime() + 60_000),
          quizQuestions: [{ id: 1, isRandom: false, question: { id: 1, options: [] } }],
        }),
      },
      course: {
        findUnique: async () => ({ id: 10, doctorId: 2 }),
      },
      enrollment: {
        findUnique: async () => null,
      },
    };

    await assert.rejects(
      () =>
        quizAttemptService.startAttempt(
          { quizId: 1, requester: { id: 42, role: "STUDENT" } },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 403
    );
  });

  it("rejects starting an attempt when quiz availability window has expired (400)", async () => {
    const fakeDb = {
      quiz: {
        findUnique: async () => ({
          id: 1,
          courseId: 10,
          status: "PUBLISHED",
          startDate: new Date(now.getTime() - 120_000),
          endDate: new Date(now.getTime() - 60_000),
          quizQuestions: [{ id: 1, isRandom: false, question: { id: 1, options: [] } }],
        }),
      },
      course: {
        findUnique: async () => ({ id: 10, doctorId: 2 }),
      },
      enrollment: {
        findUnique: async () => ({ status: "ENROLLED" }),
      },
    };

    await assert.rejects(
      () =>
        quizAttemptService.startAttempt(
          { quizId: 1, requester: { id: 42, role: "STUDENT" } },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 400
    );
  });

  it("enforces maxAttempts limit (409)", async () => {
    const fakeTx = {
      quizAttempt: {
        findMany: async () => [
          { id: 101, attemptNumber: 1, status: "GRADED" },
          { id: 102, attemptNumber: 2, status: "GRADED" },
        ],
      },
    };
    const fakeDb = {
      quiz: {
        findUnique: async () => ({
          id: 1,
          courseId: 10,
          status: "PUBLISHED",
          maxAttempts: 2,
          startDate: new Date(now.getTime() - 60_000),
          endDate: new Date(now.getTime() + 60_000),
          quizQuestions: [{ id: 1, isRandom: false, question: { id: 1, options: [] } }],
        }),
      },
      course: {
        findUnique: async () => ({ id: 10, doctorId: 2 }),
      },
      enrollment: {
        findUnique: async () => ({ status: "ENROLLED" }),
      },
      $transaction: async (fn) => fn(fakeTx),
    };

    await assert.rejects(
      () =>
        quizAttemptService.startAttempt(
          { quizId: 1, requester: { id: 42, role: "STUDENT" } },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 409
    );
  });

  it("isolates student attempts so one student cannot view, autosave, or submit another student's attempt (403)", async () => {
    const fakeDb = {
      quizAttempt: {
        findUnique: async () => ({
          id: 77,
          studentId: 100, // owned by student 100
          status: "IN_PROGRESS",
          expiresAt: new Date(now.getTime() + 60_000),
          quiz: { id: 1, courseId: 10 },
          attemptQuestions: [],
          answers: [],
        }),
      },
    };

    await assert.rejects(
      () =>
        quizAttemptService.getAttemptState(
          { attemptId: 77, requester: { id: 200, role: "STUDENT" } },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 403
    );

    await assert.rejects(
      () =>
        quizAttemptService.autosaveAttempt(
          { attemptId: 77, payload: { answers: [] }, requester: { id: 200, role: "STUDENT" } },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 403
    );

    await assert.rejects(
      () =>
        quizAttemptService.submitAttempt(
          { attemptId: 77, payload: {}, requester: { id: 200, role: "STUDENT" } },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 403
    );
  });

  it("prevents submitting or autosaving an already submitted attempt (409)", async () => {
    const fakeDb = {
      quizAttempt: {
        findUnique: async () => ({
          id: 88,
          studentId: 42,
          status: "GRADED",
          expiresAt: new Date(now.getTime() + 60_000),
          quiz: { id: 1, courseId: 10 },
          attemptQuestions: [],
          answers: [],
        }),
      },
    };

    await assert.rejects(
      () =>
        quizAttemptService.autosaveAttempt(
          { attemptId: 88, payload: { answers: [] }, requester: { id: 42, role: "STUDENT" } },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 409
    );

    await assert.rejects(
      () =>
        quizAttemptService.submitAttempt(
          { attemptId: 88, payload: {}, requester: { id: 42, role: "STUDENT" } },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 409
    );
  });

  it("blocks deleting a bank question that already has recorded student answers (409)", async () => {
    const fakeDb = {
      question: {
        findUnique: async () => ({
          id: 12,
          courseId: 10,
          _count: { quizQuestions: 1, answers: 3 },
        }),
      },
      course: {
        findUnique: async () => ({ id: 10, doctorId: 5 }),
      },
    };

    await assert.rejects(
      () =>
        questionBankService.deleteQuestion(
          { questionId: 12, requester: { id: 5, role: "DOCTOR" } },
          fakeDb
        ),
      (err) => err instanceof AppError && err.statusCode === 409
    );
  });
});
