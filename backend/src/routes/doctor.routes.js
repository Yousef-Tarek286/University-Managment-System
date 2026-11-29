// =================================================================
// routes/doctor.routes.js — API Endpoints for Doctor Courses & Roster
//
// Mounted at /api in server.js
// =================================================================

import express from "express";
import doctorController from "../controllers/doctor.controller.js";
import {
  authenticateToken,
  authorizeRole,
} from "../middleware/auth.middleware.js";

const router = express.Router();

// GET /api/doctor/courses — list courses assigned to the logged-in doctor
router.get(
  "/doctor/courses",
  authenticateToken,
  authorizeRole("DOCTOR"),
  doctorController.getMyCourses
);

// GET /api/courses/:id/students — list enrolled students for a course
router.get(
  "/courses/:id/students",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  doctorController.getCourseStudents
);

export default router;
