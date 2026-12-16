// =================================================================
// routes/course.routes.js — API Endpoints for Courses
//
// Mounted at /api/courses in server.js
// =================================================================


import express from "express";
import courseController from "../controllers/course.controller.js";
import * as enrollmentController from "../controllers/enrollment.controller.js";
import {
  authenticateToken,
  authorizeRole,
} from "../middleware/auth.middleware.js";

const router = express.Router();

// GET /api/courses/semesters
router.get("/semesters", courseController.getSemesters);

// GET /api/courses/rooms — List preset rooms from database
router.get("/rooms", courseController.getRooms);

// GET /api/courses/doctors — Admin lists active doctors for assignment
router.get(
  "/doctors",
  authenticateToken,
  authorizeRole("ADMIN"),
  courseController.getDoctors
);

// GET /api/courses
router.get("/", courseController.getCourses);

// GET /api/courses/:id — requires authentication and enrollment/assignment
router.get("/:id", authenticateToken, courseController.getCourseById);

// POST /api/courses/:id/waitlist — Student joins waitlist when course is full
router.post(
  "/:id/waitlist",
  authenticateToken,
  authorizeRole("STUDENT"),
  enrollmentController.joinWaitlist
);

// DELETE /api/courses/:id/waitlist — Student leaves waitlist
router.delete(
  "/:id/waitlist",
  authenticateToken,
  authorizeRole("STUDENT"),
  enrollmentController.leaveWaitlist
);

// POST /api/courses — Admin creates a course
router.post(
  "/",
  authenticateToken,
  authorizeRole("ADMIN"),
  courseController.createCourse
);

// PATCH /api/courses/:id/doctor — Admin assigns, switches, or clears course doctor
router.patch(
  "/:id/doctor",
  authenticateToken,
  authorizeRole("ADMIN"),
  courseController.assignDoctor
);

// PATCH /api/courses/:id/archive — Admin archives a completed course
router.patch(
  "/:id/archive",
  authenticateToken,
  authorizeRole("ADMIN"),
  courseController.archiveCourse
);

export default router;
