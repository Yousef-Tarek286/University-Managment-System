
import express from "express";
import multer from "multer";
import path from "path";
import assignmentController from "../controllers/assignment.controller.js";
import {
  authenticateToken,
  authorizeRole,
} from "../middleware/auth.middleware.js";

const router = express.Router();

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([".pdf", ".ppt", ".pptx"]);

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();

    if (
      !ALLOWED_EXTENSIONS.has(ext) ||
      !ALLOWED_MIME_TYPES.has(file.mimetype)
    ) {
      return cb(
        new Error(
          "Only PDF and PowerPoint (.pdf, .ppt, .pptx) files are allowed."
        )
      );
    }

    cb(null, true);
  },
});

const handleFileUpload = (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      const message =
        err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
          ? "File size exceeds the 10 MB limit."
          : err.message || "Invalid file upload.";

      return res.status(400).json({
        success: false,
        message,
      });
    }

    next();
  });
};

// POST /api/courses/:id/assignments
// Doctor creates an assignment for their own course.
router.post(
  "/courses/:id/assignments",
  authenticateToken,
  authorizeRole("DOCTOR"),
  assignmentController.createAssignment
);

// GET /api/courses/:id/assignments
// Enrolled students and the assigned doctor retrieve course assignments.
router.get(
  "/courses/:id/assignments",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR"),
  assignmentController.getCourseAssignments
);

// POST /api/assignments/:id/submit
// Student submits text, a file, or both.
router.post(
  "/assignments/:id/submit",
  authenticateToken,
  authorizeRole("STUDENT"),
  handleFileUpload,
  assignmentController.submitAssignment
);

// GET /api/assignments/:id/submissions
// Assigned doctor retrieves submissions for an assignment.
router.get(
  "/assignments/:id/submissions",
  authenticateToken,
  authorizeRole("DOCTOR"),
  assignmentController.getAssignmentSubmissions
);

router.get(
  "/submissions/:id/download",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR"),
  assignmentController.downloadSubmission
);

export default router;
