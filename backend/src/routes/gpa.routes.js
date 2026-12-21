// =================================================================
// routes/gpa.routes.js — API Endpoints for GPA & Gradebook
//
// Mounted at /api/gpa in server.js.
// =================================================================

import express from "express";
import * as gpaController from "../controllers/gpa.controller.js";
import {
  authenticateToken,
  authorizeRole,
} from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(authenticateToken);

// Active grading policy (readable by all authenticated roles)
router.get("/policy", gpaController.getPolicy);

// Student GPA dashboard & full academic history
router.get("/me", authorizeRole("STUDENT"), gpaController.getMyGpa);

// Course Gradebook (Doctor owning course or Admin)
router.get(
  "/courses/:courseId/gradebook",
  authorizeRole("DOCTOR", "ADMIN"),
  gpaController.getCourseGradebook
);
router.put(
  "/courses/:courseId/students/:studentId/grade",
  authorizeRole("DOCTOR", "ADMIN"),
  gpaController.saveGrade
);
router.post(
  "/courses/:courseId/publish-all",
  authorizeRole("DOCTOR", "ADMIN"),
  gpaController.publishAll
);

// Admin GPA controls & student performance overview
router.get(
  "/admin/students",
  authorizeRole("ADMIN"),
  gpaController.getAdminStudents
);
router.get(
  "/admin/students/:studentId",
  authorizeRole("ADMIN"),
  gpaController.getAdminStudentReport
);
router.put(
  "/admin/policy",
  authorizeRole("ADMIN"),
  gpaController.updatePolicy
);
router.post(
  "/admin/recalculate",
  authorizeRole("ADMIN"),
  gpaController.recalculateAll
);

export default router;
