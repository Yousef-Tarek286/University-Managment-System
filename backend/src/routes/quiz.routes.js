import express from "express";
import quizController from "../controllers/quiz.controller.js";
import quizAttemptController from "../controllers/quizAttempt.controller.js";
import quizReportController from "../controllers/quizReport.controller.js";
import {
  authenticateToken,
  authorizeRole,
} from "../middleware/auth.middleware.js";

const router = express.Router();

// Course-level quiz CRUD & gradebook
router.post(
  "/courses/:id/quizzes",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizController.createQuiz
);

router.get(
  "/courses/:id/quizzes",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR", "ADMIN"),
  quizController.getCourseQuizzes
);

router.get(
  "/courses/:id/quiz-grades",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR", "ADMIN"),
  quizReportController.getCourseQuizGrades
);

// Single quiz management
router.get(
  "/quizzes/:id",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR", "ADMIN"),
  quizController.getQuizById
);

router.patch(
  "/quizzes/:id",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizController.updateQuiz
);

router.patch(
  "/quizzes/:id/status",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizController.updateQuizStatus
);

router.delete(
  "/quizzes/:id",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizController.deleteQuiz
);

// Quiz questions (link bank items, random category slots, reorder, unlink)
router.post(
  "/quizzes/:id/questions",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizController.addQuestionsToQuiz
);

router.put(
  "/quizzes/:id/questions/order",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizController.updateQuizQuestionsOrder
);

router.delete(
  "/quizzes/:id/questions/:quizQuestionId",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizController.removeQuizQuestion
);

// Quiz attempt lifecycle (Student + Doctor Preview)
router.post(
  "/quizzes/:id/attempts/start",
  authenticateToken,
  authorizeRole("STUDENT"),
  quizAttemptController.startAttempt
);

router.post(
  "/quizzes/:id/preview",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizAttemptController.startPreviewAttempt
);

router.get(
  "/attempts/:attemptId",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR", "ADMIN"),
  quizAttemptController.getAttemptState
);

router.put(
  "/attempts/:attemptId/answers",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR", "ADMIN"),
  quizAttemptController.autosaveAttempt
);

router.post(
  "/attempts/:attemptId/submit",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR", "ADMIN"),
  quizAttemptController.submitAttempt
);

router.get(
  "/attempts/:attemptId/review",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR", "ADMIN"),
  quizAttemptController.getAttemptReview
);

// Reports, Manual Essay Grading, Regrade, Release & CSV Export
router.get(
  "/quizzes/:id/attempts",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizReportController.getQuizAttemptsReport
);

router.patch(
  "/attempts/:attemptId/grade",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizReportController.gradeAttemptManually
);

router.patch(
  "/quizzes/:id/release",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizReportController.releaseQuizResults
);

router.post(
  "/quizzes/:id/regrade",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizReportController.regradeQuizAttempts
);

router.get(
  "/quizzes/:id/analytics",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizReportController.getQuizAnalytics
);

router.get(
  "/quizzes/:id/export",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizReportController.exportQuizResultsCsv
);

// Legacy single-shot submission route (backward compatible)
router.post(
  "/quizzes/:id/attempt",
  authenticateToken,
  authorizeRole("STUDENT"),
  quizController.submitQuizAttempt
);

export default router;
