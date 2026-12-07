import express from "express";
import quizController from "../controllers/quiz.controller.js";
import {
  authenticateToken,
  authorizeRole,
} from "../middleware/auth.middleware.js";

const router = express.Router();

// POST /api/courses/:id/quizzes — Doctor/Admin creates a quiz
router.post(
  "/courses/:id/quizzes",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  quizController.createQuiz
);

// GET /api/courses/:id/quizzes — Enrolled student, assigned doctor, or admin
router.get(
  "/courses/:id/quizzes",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR", "ADMIN"),
  quizController.getCourseQuizzes
);

// POST /api/quizzes/:id/attempt — Enrolled student submits & gets auto-graded
router.post(
  "/quizzes/:id/attempt",
  authenticateToken,
  authorizeRole("STUDENT"),
  quizController.submitQuizAttempt
);

export default router;
