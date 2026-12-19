import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import "dotenv/config";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import multer from "multer";
import prisma from "./src/config/prisma.js";
import courseRoutes from "./src/routes/course.routes.js";
import materialRoutes from "./src/routes/material.routes.js";
import enrollmentRoutes from "./src/routes/enrollment.routes.js";
import doctorRoutes from "./src/routes/doctor.routes.js";
import semesterRoutes from "./src/routes/semester.routes.js";
import quizRoutes from "./src/routes/quiz.routes.js";
import questionBankRoutes from "./src/routes/questionBank.routes.js";
import authRoutes from "./src/routes/auth.routes.js";
import userRoutes from "./src/routes/user.routes.js";
import errorHandler from "./src/middleware/errorHandler.js";
import assignmentRoutes from "./src/routes/assignment.routes.js";
import {
  authenticateToken,
  authorizeRole,
} from "./src/middleware/auth.middleware.js";
import { logAuditEvent } from "./src/services/auditLogService.js";
import { loginLimiter } from "./src/middleware/rateLimiter.js";
import adminRoutes from "./src/routes/admin.routes.js";
import gpaRoutes from "./src/routes/gpa.routes.js";
// Initialize Express
const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET =
  process.env.JWT_SECRET || "university_super_secret_jwt_key_2026";

// Middleware
const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(",").map((origin) => origin.trim())
  : "*";
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

// Home route (only when frontend bundle is not present, e.g. local dev)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "public");
const indexHtmlPath = path.join(publicDir, "index.html");

if (!fs.existsSync(indexHtmlPath)) {
  app.get("/", (_req, res) => {
    res.send("Backend server is running!");
  });
}

// Login route
// Login route
app.post("/api/auth/login", loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    // Log failed login attempts.
    if (!user || !user.isActive) {
      await logAuditEvent(prisma, {
        userId: user?.id ?? null,
        action: "LOGIN_FAILED",
        entityType: user ? "User" : null,
        entityId: user?.id ?? null,
        details: {
          reason: "INVALID_CREDENTIALS",
        },
        ipAddress: req.ip,
      });

      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      await logAuditEvent(prisma, {
        userId: user.id,
        action: "LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        details: {
          reason: "INVALID_CREDENTIALS",
        },
        ipAddress: req.ip,
      });

      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
      },
      JWT_SECRET,
      {
        expiresIn: "1d",
      }
    );

    // Log successful login.
    await logAuditEvent(prisma, {
      userId: user.id,
      action: "LOGIN",
      entityType: "User",
      entityId: user.id,
      details: {},
      ipAddress: req.ip,
    });

    return res.status(200).json({
      message: `Welcome ${user.fullName}`,
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
});

// Course, Material, Enrollment, Doctor & Semester routes
app.use("/api/courses", courseRoutes);
app.use("/api", materialRoutes);
app.use("/api/enrollments", enrollmentRoutes);
app.use("/api", doctorRoutes);
app.use("/api/semesters", semesterRoutes);
app.use("/api", quizRoutes);
app.use("/api", questionBankRoutes);
app.use("/api/auth", authRoutes);
app.use("/api", assignmentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/gpa", gpaRoutes);
// 1. Create an announcement (course-specific or system-wide)
app.post(
  "/api/announcements",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  async (req, res) => {
    try {
      const { title, content, courseId } = req.body;

      if (!title || !content) {
        return res
          .status(400)
          .json({ error: "Title and content are required" });
      }

      const parsedCourseId = courseId ? Number(courseId) : null;
      let targetCourse = null;
      if (parsedCourseId !== null) {
        const course = await prisma.course.findUnique({
          where: { id: parsedCourseId },
          select: { id: true, doctorId: true, courseCode: true, courseName: true },
        });
        if (!course) {
          return res.status(404).json({ error: "Course not found" });
        }
        if (req.user.role === "DOCTOR" && course.doctorId !== req.user.id) {
          return res
            .status(403)
            .json({ error: "You are not assigned to this course" });
        }
        targetCourse = course;
      } else if (req.user.role !== "ADMIN") {
        return res.status(403).json({
          error: "Only administrators can post system-wide announcements",
        });
      }

      const announcement = await prisma.announcement.create({
        data: {
          title: title.trim(),
          content: content.trim(),
          courseId: parsedCourseId,
          createdById: req.user.id,
        },
        include: {
          createdBy: { select: { fullName: true, role: true, avatarUrl: true } },
          course: { select: { courseCode: true, courseName: true } },
        },
      });

      // Create notifications for target recipients
      try {
        let recipientIds = [];
        if (parsedCourseId !== null) {
          const enrollments = await prisma.enrollment.findMany({
            where: { courseId: parsedCourseId, status: "ENROLLED" },
            select: { studentId: true },
          });
          recipientIds = enrollments.map((e) => e.studentId);
          if (targetCourse?.doctorId && targetCourse.doctorId !== req.user.id) {
            recipientIds.push(targetCourse.doctorId);
          }
        } else {
          const activeUsers = await prisma.user.findMany({
            where: { isActive: true, id: { not: req.user.id } },
            select: { id: true },
          });
          recipientIds = activeUsers.map((u) => u.id);
        }

        const uniqueRecipientIds = [...new Set(recipientIds)].filter(
          (id) => id !== req.user.id
        );

        if (uniqueRecipientIds.length > 0) {
          const notifTitle = targetCourse
            ? `[${targetCourse.courseCode}] ${announcement.title}`
            : announcement.title;

          await prisma.notification.createMany({
            data: uniqueRecipientIds.map((userId) => ({
              userId,
              title: notifTitle,
              message: announcement.content,
              type: "ANNOUNCEMENT",
              relatedEntityId: announcement.id,
            })),
          });
        }
      } catch (notifError) {
        console.error("Failed to create announcement notifications:", notifError);
      }

      return res.status(201).json(announcement);
    } catch (error) {
      console.error("Create announcement error:", error);
      return res.status(500).json({ error: "Failed to create announcement" });
    }
  }
);

// 2. Get announcements for a specific course
app.get("/api/courses/:id/announcements", authenticateToken, async (req, res) => {
    try {
        const courseId = Number(req.params.id);
        if (!Number.isInteger(courseId) || courseId <= 0) {
            return res.status(400).json({ error: "Invalid course ID" });
        }

        if (req.user.role === "STUDENT") {
            const enrollment = await prisma.enrollment.findUnique({
                where: {
                    studentId_courseId: {
                        studentId: req.user.id,
                        courseId,
                    },
                },
                select: { status: true },
            });
            if (!enrollment || enrollment.status !== "ENROLLED") {
                return res.status(403).json({
                    error: "You must be enrolled in this course to view its announcements",
                });
            }
        } else if (req.user.role === "DOCTOR") {
            const course = await prisma.course.findUnique({
                where: { id: courseId },
                select: { doctorId: true },
            });
            if (!course || course.doctorId !== req.user.id) {
                return res.status(403).json({
                    error: "You are not assigned to this course",
                });
            }
        }

        const announcements = await prisma.announcement.findMany({
            where: { courseId },
            include: {
                createdBy: { select: { fullName: true, role: true, avatarUrl: true } },
            },
            orderBy: { createdAt: "desc" },
        });
        return res.status(200).json(announcements);
    } catch (error) {
        console.error("Get course announcements error:", error);
        return res.status(500).json({ error: "Failed to fetch announcements" });
    }
});

// 3. Get announcements feed (system-wide + enrolled/assigned courses)
app.get("/api/announcements/feed", authenticateToken, async (req, res) => {
  try {
    let where = {};

    if (req.user.role === "STUDENT") {
      const enrollments = await prisma.enrollment.findMany({
        where: { studentId: req.user.id, status: "ENROLLED" },
        select: { courseId: true },
      });
      const courseIds = enrollments.map((e) => e.courseId);
      where = {
        OR: [{ courseId: null }, { courseId: { in: courseIds } }],
      };
    } else if (req.user.role === "DOCTOR") {
      const courses = await prisma.course.findMany({
        where: { doctorId: req.user.id },
        select: { id: true },
      });
      const courseIds = courses.map((c) => c.id);
      where = {
        OR: [{ courseId: null }, { courseId: { in: courseIds } }],
      };
    }

    const announcements = await prisma.announcement.findMany({
      where,
      include: {
        createdBy: { select: { fullName: true, role: true, avatarUrl: true } },
        course: { select: { courseCode: true, courseName: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return res.status(200).json(announcements);
  } catch (error) {
    console.error("Get announcements feed error:", error);
    return res.status(500).json({ error: " feed" });
  }
});
const avatarUpload = multer({ storage: multer.memoryStorage() });

app.patch("/api/users/profile/avatar", authenticateToken, avatarUpload.single("avatar"), async (req, res) => {
  try {
    let avatarUrl = req.body?.avatarUrl || null;
    if (req.file) {
      avatarUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`;
    }
    if (!avatarUrl) {
      return res.status(400).json({ error: "No avatar image provided" });
    }
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: { avatarUrl },
      select: { id: true, fullName: true, email: true, role: true, isActive: true, avatarUrl: true },
    });
    return res.status(200).json({ user: updated });
  } catch (error) {
    console.error("Update avatar error:", error);
    return res.status(500).json({ error: "Failed to update profile picture" });
  }
});

app.patch("/api/users/:id/avatar", authenticateToken, authorizeRole("ADMIN"), avatarUpload.single("avatar"), async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, isActive: true },
    });
    if (!targetUser) {
      return res.status(404).json({ error: "User not found" });
    }
    if (!targetUser.isActive) {
      return res.status(400).json({ error: "Cannot update profile picture of a deactivated account" });
    }
    let avatarUrl = req.body?.avatarUrl || null;
    if (req.file) {
      avatarUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`;
    }
    if (!avatarUrl) {
      return res.status(400).json({ error: "No avatar image provided" });
    }
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
      select: { id: true, fullName: true, email: true, role: true, isActive: true, avatarUrl: true },
    });
    return res.status(200).json({ user: updated });
  } catch (error) {
    console.error("Admin update avatar error:", error);
    return res.status(500).json({ error: "Failed to update user profile picture" });
  }
});

app.delete("/api/users/profile/avatar", authenticateToken, async (req, res) => {
  try {
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: { avatarUrl: null },
      select: { id: true, fullName: true, email: true, role: true, isActive: true, avatarUrl: true },
    });
    return res.status(200).json({ user: updated });
  } catch (error) {
    console.error("Remove avatar error:", error);
    return res.status(500).json({ error: "Failed to remove profile picture" });
  }
});

app.delete("/api/users/:id/avatar", authenticateToken, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, isActive: true },
    });
    if (!targetUser) {
      return res.status(404).json({ error: "User not found" });
    }
    if (!targetUser.isActive) {
      return res.status(400).json({ error: "Cannot modify profile picture of a deactivated account" });
    }
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: null },
      select: { id: true, fullName: true, email: true, role: true, isActive: true, avatarUrl: true },
    });
    return res.status(200).json({ user: updated });
  } catch (error) {
    console.error("Admin remove avatar error:", error);
    return res.status(500).json({ error: "Failed to remove user profile picture" });
  }
});

app.use("/api/users", userRoutes);

// Notifications routes (authenticated, registered before static fallback & errorHandler)
app.get("/api/notifications", authenticateToken, async (req, res) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
    });
    return res.status(200).json(notifications);
  } catch (error) {
    console.error("Get notifications error:", error);
    return res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

app.patch("/api/notifications/read-all", authenticateToken, async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, isRead: false },
      data: { isRead: true },
    });
    return res.status(200).json({ message: "All notifications marked as read" });
  } catch (error) {
    console.error("Mark all read error:", error);
    return res.status(500).json({ error: "Failed to mark all as read" });
  }
});

app.patch("/api/notifications/:id/read", authenticateToken, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid notification ID" });
    }

    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing || existing.userId !== req.user.id) {
      return res.status(404).json({ error: "Notification not found" });
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
    return res.status(200).json(updated);
  } catch (error) {
    console.error("Mark notification read error:", error);
    return res.status(500).json({ error: "Failed to mark notification as read" });
  }
});

// Calendar events endpoint
app.get("/api/calendar/events", async (req, res) => {
  try {
    const [semesters, assignments, quizzes] = await Promise.all([
      prisma.semester.findMany({ orderBy: { startDate: "asc" } }),
      prisma.assignment.findMany({
        include: { course: { select: { courseCode: true, courseName: true } } },
        orderBy: { dueDate: "asc" },
      }),
      prisma.quiz.findMany({
        include: { course: { select: { courseCode: true, courseName: true } } },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const events = [
      ...semesters.map((s) => ({
        id: `sem-start-${s.id}`,
        title: `${s.name} Starts`,
        date: s.startDate,
        type: "SEMESTER",
        course: "University-wide",
      })),
      ...semesters.map((s) => ({
        id: `sem-end-${s.id}`,
        title: `${s.name} Ends`,
        date: s.endDate,
        type: "SEMESTER",
        course: "University-wide",
      })),
      ...assignments.map((a) => ({
        id: `assign-${a.id}`,
        title: `Assignment: ${a.title}`,
        date: a.dueDate,
        type: "ASSIGNMENT",
        course: `${a.course.courseCode} - ${a.course.courseName}`,
      })),
      ...quizzes.map((q) => ({
        id: `quiz-${q.id}`,
        title: `Quiz: ${q.title}`,
        date: q.createdAt,
        type: "QUIZ",
        course: `${q.course.courseCode} - ${q.course.courseName}`,
      })),
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return res.status(200).json(events);
  } catch (error) {
    console.error("Get calendar events error:", error);
    return res.status(500).json({ error: "Failed to fetch calendar events" });
  }
});

// Serve built frontend in production (when bundled into backend/public)
if (fs.existsSync(indexHtmlPath)) {
  app.use(express.static(publicDir));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(indexHtmlPath);
  });
}

app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});
