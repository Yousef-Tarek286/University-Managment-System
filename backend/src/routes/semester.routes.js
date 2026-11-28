// =================================================================
// routes/semester.routes.js — API Endpoints for Semesters
//
// Mounted at /api/semesters in server.js
// =================================================================

import express from "express";
import semesterController from "../controllers/semester.controller.js";
import {
  authenticateToken,
  authorizeRole,
} from "../middleware/auth.middleware.js";

const router = express.Router();

// GET /api/semesters — list all semesters
router.get("/", authenticateToken, semesterController.getSemesters);

// POST /api/semesters — create a new semester (Admin only)
router.post(
  "/",
  authenticateToken,
  authorizeRole("ADMIN"),
  semesterController.createSemester
);

// PATCH /api/semesters/:id/status — toggle registrationOpen (Admin only)
router.patch(
  "/:id/status",
  authenticateToken,
  authorizeRole("ADMIN"),
  semesterController.toggleRegistrationStatus
);

export default router;
