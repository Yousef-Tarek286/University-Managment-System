import express from "express";
import multer from "multer";
import path from "path";
import questionBankController from "../controllers/questionBank.controller.js";
import {
  authenticateToken,
  authorizeRole,
} from "../middleware/auth.middleware.js";

const router = express.Router();

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf"]);
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "application/pdf",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new Error("Only image (.png, .jpg, .webp, .gif) or PDF files are allowed"));
    }
    cb(null, true);
  },
});

const handleAttachmentUpload = (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      const message =
        err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
          ? "File size exceeds the 10 MB limit"
          : err.message || "Invalid file upload";
      return res.status(400).json({ success: false, message });
    }
    next();
  });
};

// Categories
router.get(
  "/courses/:id/question-categories",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  questionBankController.listCategories
);

router.post(
  "/courses/:id/question-categories",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  questionBankController.createCategory
);

router.patch(
  "/question-categories/:categoryId",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  questionBankController.updateCategory
);

router.delete(
  "/question-categories/:categoryId",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  questionBankController.deleteCategory
);

// Question Bank CRUD
router.get(
  "/courses/:id/questions",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  questionBankController.listQuestions
);

router.post(
  "/courses/:id/questions",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  questionBankController.createQuestion
);

router.post(
  "/courses/:id/questions/upload-attachment",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  handleAttachmentUpload,
  questionBankController.uploadAttachment
);

router.patch(
  "/questions/:questionId",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  questionBankController.updateQuestion
);

router.post(
  "/questions/:questionId/duplicate",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  questionBankController.duplicateQuestion
);

router.delete(
  "/questions/:questionId",
  authenticateToken,
  authorizeRole("DOCTOR", "ADMIN"),
  questionBankController.deleteQuestion
);

// Attachment URL resolver (for enrolled students & staff)
router.get(
  "/questions/:questionId/attachment",
  authenticateToken,
  authorizeRole("STUDENT", "DOCTOR", "ADMIN"),
  questionBankController.getAttachmentUrl
);

export default router;
