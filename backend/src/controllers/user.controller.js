
import bcrypt from "bcrypt";
import prisma from "../config/prisma.js";
import { logAuditEvent } from "../services/auditLogService.js";

function formatUniversityNumber(role, id, createdAt = new Date()) {
  const year = new Date(createdAt).getFullYear();
  const paddedId = String(id).padStart(4, "0");
  return role === "STUDENT" ? `STU-${year}-${paddedId}` : `DOC-${year}-${paddedId}`;
}

const userController = {
  // GET /api/users
  // List users with optional search and role filters.
  async getUsers(req, res) {
    try {
      const { search, role } = req.query;

      const validRoles = ["STUDENT", "DOCTOR", "ADMIN"];

      if (role && !validRoles.includes(role)) {
        return res.status(400).json({
          message: "Invalid role filter.",
        });
      }

      const where = {};

      if (search && typeof search === "string") {
        where.OR = [
          { fullName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ];
      }

      if (role) {
        where.role = role;
      }

      const users = await prisma.user.findMany({
        where,
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true,
          department: true,
          avatarUrl: true,
          studentNumber: true,
          employeeNumber: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return res.status(200).json({ users });
    } catch (error) {
      console.error("Get users error:", error);

      return res.status(500).json({
        message: "Failed to retrieve users.",
      });
    }
  },

  // POST /api/users
  // Create a student or doctor account.
// POST /api/users
// Create a student or doctor account.
async createUser(req, res) {
  try {
    const {
      fullName,
      email,
      password,
      role,
      department,
      studentNumber,
      employeeNumber,
    } = req.body;

    if (
      typeof fullName !== "string" ||
      !fullName.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        message: "Full name, email, and password are required.",
      });
    }

    if (!["STUDENT", "DOCTOR"].includes(role)) {
      return res.status(400).json({
        message: "Only student and doctor accounts can be created.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters long.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          fullName: fullName.trim(),
          email: normalizedEmail,
          passwordHash,
          role,
          department: department?.trim() || null,
        },
      });

      const generatedNumber = formatUniversityNumber(
        role,
        created.id,
        created.createdAt
      );

      const createdUser = await tx.user.update({
        where: { id: created.id },
        data:
          role === "STUDENT"
            ? {
                studentNumber:
                  studentNumber?.trim() || generatedNumber,
              }
            : {
                employeeNumber:
                  employeeNumber?.trim() || generatedNumber,
              },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true,
          department: true,
          studentNumber: true,
          employeeNumber: true,
          createdAt: true,
        },
      });

      // Record user creation in the audit log.
      await logAuditEvent(tx, {
        userId: req.user.id,
        action: "USER_CREATED",
        entityType: "User",
        entityId: createdUser.id,
        details: {
          role: createdUser.role,
        },
        ipAddress: req.ip,
      });

      return createdUser;
    });

    return res.status(201).json({
      message: "User created successfully.",
      user,
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "Email, student number, or employee number already exists.",
      });
    }

    console.error("Create user error:", error);

    return res.status(500).json({
      message: "Failed to create user.",
    });
  }
},

  // PATCH /api/users/:id/status
  // Activate or deactivate a user account.
// PATCH /api/users/:id/status
// Activate or deactivate a user account.
async updateUserStatus(req, res) {
  try {
    const userId = Number(req.params.id);
    const { isActive } = req.body;

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        message: "isActive must be true or false.",
      });
    }

    if (userId === req.user.id && !isActive) {
      return res.status(400).json({
        message: "You cannot deactivate your own account.",
      });
    }

    const user = await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          isActive: true,
        },
      });

      if (!existingUser) {
        return null;
      }

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { isActive },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true,
        },
      });

      // Log only when an active user becomes inactive.
      if (existingUser.isActive && !isActive) {
        await logAuditEvent(tx, {
          userId: req.user.id,
          action: "USER_DEACTIVATED",
          entityType: "User",
          entityId: userId,
          details: {
            fullName: updatedUser.fullName,
            email: updatedUser.email,
          },
          ipAddress: req.ip,
        });
      }

      return updatedUser;
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      message: `User ${isActive ? "activated" : "deactivated"} successfully.`,
      user,
    });
  } catch (error) {
    console.error("Update user status error:", error);

    return res.status(500).json({
      message: "Failed to update user status.",
    });
  }
},
};

export default userController;
