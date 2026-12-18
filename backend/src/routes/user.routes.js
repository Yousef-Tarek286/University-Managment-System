import express from "express";
import userController from "../controllers/user.controller.js";
import {
  authenticateToken,
  authorizeRole,
} from "../middleware/auth.middleware.js";
console.log({
  authenticateToken: typeof authenticateToken,
  authorizeRole: typeof authorizeRole,
  getUsers: typeof userController.getUsers,
  createUser: typeof userController.createUser,
  updateUserStatus: typeof userController.updateUserStatus,
});
const router = express.Router();

// Get all users
router.get(
  "/",
  authenticateToken,
  authorizeRole("ADMIN"),
  userController.getUsers
);

// Create a new student or doctor
router.post(
  "/",
  authenticateToken,
  authorizeRole("ADMIN"),
  userController.createUser
);

// Activate or deactivate a user
router.patch(
  "/:id/status",
  authenticateToken,
  authorizeRole("ADMIN"),
  userController.updateUserStatus
);

export default router;