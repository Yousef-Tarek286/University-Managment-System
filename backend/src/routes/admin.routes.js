
import express from "express";
import auditLogController from "../controllers/auditLog.controller.js";
import {
  authenticateToken,
  authorizeRole,
} from "../middleware/auth.middleware.js";

const router = express.Router();

// GET /api/admin/audit-logs
// Only authenticated administrators can retrieve audit logs.
router.get(
  "/audit-logs",
  authenticateToken,
  authorizeRole("ADMIN"),
  auditLogController.getAuditLogs
);

export default router;
