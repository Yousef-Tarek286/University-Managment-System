
import path from "path";
import { randomUUID } from "crypto";
import prisma from "../config/prisma.js";
import {
  uploadBlob,
  getBlobDownloadSasUrl,
  deleteBlob,
} from "../config/azureStorage.js";

const sanitizeFileName = (originalName) => {
  const baseName = path.basename(originalName || "submission");
  return baseName.replace(/[^a-zA-Z0-9._-]/g, "_");
};

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Verify that the doctor owns the course or the student is enrolled.
const verifyCourseAccess = async (courseId, requester) => {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      doctorId: true,
    },
  });

  if (!course) {
    throw createError("Course not found.", 404);
  }

  if (requester.role === "DOCTOR") {
    if (course.doctorId !== requester.id) {
      throw createError(
        "You are not assigned to this course.",
        403
      );
    }

    return course;
  }

  if (requester.role === "STUDENT") {
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: requester.id,
          courseId,
        },
      },
      select: {
        status: true,
      },
    });

    if (!enrollment || enrollment.status !== "ENROLLED") {
      throw createError(
        "You must be enrolled in this course.",
        403
      );
    }

    return course;
  }

  throw createError("You are not authorized to access this course.", 403);
};

// Create an assignment.
const createAssignment = async ({
  courseId,
  title,
  description,
  dueDate,
  maxScore,
  requester,
}) => {
  const parsedCourseId = Number(courseId);

  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw createError("Invalid course ID.", 400);
  }

  if (typeof title !== "string" || !title.trim()) {
    throw createError("Assignment title is required.", 400);
  }

  const parsedDueDate = new Date(dueDate);

  if (!dueDate || Number.isNaN(parsedDueDate.getTime())) {
    throw createError("A valid due date is required.", 400);
  }

  if (parsedDueDate <= new Date()) {
    throw createError("Due date must be in the future.", 400);
  }

  if (
    typeof maxScore !== "number" ||
    !Number.isFinite(maxScore) ||
    maxScore <= 0
  ) {
    throw createError("Maximum score must be a positive number.", 400);
  }

  const course = await verifyCourseAccess(parsedCourseId, requester);

  if (requester.role !== "DOCTOR" || course.doctorId !== requester.id) {
    throw createError(
      "Only the doctor assigned to this course can create assignments.",
      403
    );
  }

  return prisma.assignment.create({
    data: {
      title: title.trim(),
      description:
        typeof description === "string"
          ? description.trim() || null
          : null,
      dueDate: parsedDueDate,
      maxScore,
      courseId: parsedCourseId,
    },
  });
};

// Retrieve assignments for a course.
const getCourseAssignments = async (courseId, requester) => {
  const parsedCourseId = Number(courseId);

  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw createError("Invalid course ID.", 400);
  }

  await verifyCourseAccess(parsedCourseId, requester);

const assignments = await prisma.assignment.findMany({
  where: {
    courseId: parsedCourseId,
  },
  orderBy: {
    dueDate: "asc",
  },
  include:
    requester.role === "STUDENT"
      ? {
          submissions: {
            where: {
              studentId: requester.id,
            },
            select: {
              id: true,
              submittedAt: true,
              textContent: true,
              score: true,
              feedback: true,
              fileUrl: true,
            },
          },
        }
      : undefined,
});

if (requester.role === "STUDENT") {
  return assignments.map((assignment) => ({
    ...assignment,
    submissions: assignment.submissions.map((submission) => ({
      id: submission.id,
      submittedAt: submission.submittedAt,
      textContent: submission.textContent,
      score: submission.score,
      feedback: submission.feedback,
      hasFile: Boolean(submission.fileUrl),
    })),
  }));
}

return assignments;
};

// Submit text, a file, or both.
// Submit text, a file, or both.
const submitAssignment = async ({
  assignmentId,
  studentId,
  textContent,
  file,
}) => {
  const parsedAssignmentId = Number(assignmentId);

  if (!Number.isInteger(parsedAssignmentId) || parsedAssignmentId <= 0) {
    throw createError("Invalid assignment ID.", 400);
  }

  const validText =
    typeof textContent === "string" && textContent.trim().length > 0;

  if (!validText && !file) {
    throw createError(
      "You must provide text content or upload a file.",
      400
    );
  }

  if (
    textContent !== undefined &&
    textContent !== null &&
    typeof textContent !== "string"
  ) {
    throw createError("Text content must be a string.", 400);
  }

  const assignment = await prisma.assignment.findUnique({
    where: { id: parsedAssignmentId },
    select: { id: true, dueDate: true, courseId: true },
  });

  if (!assignment) {
    throw createError("Assignment not found.", 404);
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      studentId_courseId: {
        studentId,
        courseId: assignment.courseId,
      },
    },
    select: { status: true },
  });

  if (!enrollment || enrollment.status !== "ENROLLED") {
    throw createError(
      "You must be enrolled in this course to submit assignments.",
      403
    );
  }

  if (new Date() > assignment.dueDate) {
    throw createError("The assignment deadline has passed.", 400);
  }

  let storagePath = null;

  if (file) {
    const safeName = sanitizeFileName(file.originalname);
    storagePath =
      `assignments/${parsedAssignmentId}/` +
      `${Date.now()}-${randomUUID()}-${safeName}`;

    try {
      await uploadBlob(storagePath, file.buffer, file.mimetype);
    } catch (error) {
      throw createError(
        error.message || "Failed to upload submission to Azure.",
        error.statusCode || 500
      );
    }
  }

  try {
    const submission = await prisma.submission.create({
      data: {
        assignmentId: parsedAssignmentId,
        studentId,
        textContent: validText ? textContent.trim() : null,
        fileUrl: storagePath,
      },
      select: {
        id: true,
        assignmentId: true,
        studentId: true,
        textContent: true,
        submittedAt: true,
        score: true,
        feedback: true,
      },
    });

    return {
      ...submission,
      hasFile: Boolean(storagePath),
    };
  } catch (error) {
    if (storagePath) {
      try {
        await deleteBlob(storagePath);
      } catch (deleteError) {
        console.error(
          "Failed to clean up uploaded submission:",
          deleteError
        );
      }
    }

    if (error.code === "P2002") {
      throw createError(
        "You have already submitted this assignment.",
        409
      );
    }

    throw error;
  }
};

// Retrieve submissions for an assignment.
// Only the doctor assigned to the course can do this.
const getAssignmentSubmissions = async (assignmentId, requester) => {
  const parsedAssignmentId = Number(assignmentId);

  if (
    !Number.isInteger(parsedAssignmentId) ||
    parsedAssignmentId <= 0
  ) {
    throw createError("Invalid assignment ID.", 400);
  }

  const assignment = await prisma.assignment.findUnique({
    where: {
      id: parsedAssignmentId,
    },
    select: {
      id: true,
      course: {
        select: {
          doctorId: true,
        },
      },
    },
  });

  if (!assignment) {
    throw createError("Assignment not found.", 404);
  }

  if (assignment.course.doctorId !== requester.id) {
    throw createError(
      "You can only view submissions for your own courses.",
      403
    );
  }

  const submissions = await prisma.submission.findMany({
    where: {
      assignmentId: parsedAssignmentId,
    },
    include: {
      student: {
        select: {
          id: true,
          fullName: true,
          email: true,
          studentNumber: true,
        },
      },
    },
    orderBy: {
      submittedAt: "desc",
    },
  });

  // Do not expose internal Azure blob paths as public download URLs.
  return submissions.map((submission) => ({
    id: submission.id,
    assignmentId: submission.assignmentId,
    studentId: submission.studentId,
    student: submission.student,
    textContent: submission.textContent,
    submittedAt: submission.submittedAt,
    score: submission.score,
    feedback: submission.feedback,
    hasFile: Boolean(submission.fileUrl),
    fileName: submission.fileUrl
      ? path.basename(submission.fileUrl).replace(
          /^[0-9]+-[a-f0-9-]+-/,
          ""
        )
      : null,
  }));
};

// Generate a temporary download link for an authorized submission.
const getSubmissionDownloadUrl = async (submissionId, requester) => {
  const parsedSubmissionId = Number(submissionId);

  if (
    !Number.isInteger(parsedSubmissionId) ||
    parsedSubmissionId <= 0
  ) {
    throw createError("Invalid submission ID.", 400);
  }

  const submission = await prisma.submission.findUnique({
    where: {
      id: parsedSubmissionId,
    },
    include: {
      assignment: {
        include: {
          course: {
            select: {
              doctorId: true,
            },
          },
        },
      },
    },
  });

  if (!submission) {
    throw createError("Submission not found.", 404);
  }

  const isAssignedDoctor =
    requester.role === "DOCTOR" &&
    submission.assignment.course.doctorId === requester.id;

  const isSubmittingStudent =
    requester.role === "STUDENT" &&
    submission.studentId === requester.id;

  if (!isAssignedDoctor && !isSubmittingStudent) {
    throw createError(
      "You are not authorized to download this submission.",
      403
    );
  }

  if (!submission.fileUrl) {
    throw createError("This submission does not contain a file.", 404);
  }

  const fileName = path.basename(submission.fileUrl).replace(
    /^[0-9]+-[a-f0-9-]+-/,
    ""
  );

  const downloadUrl = await getBlobDownloadSasUrl(
    submission.fileUrl,
    fileName,
    60
  );

  return {
    downloadUrl,
    fileName,
  };
};

export default {
  createAssignment,
  getCourseAssignments,
  submitAssignment,
  getAssignmentSubmissions,
  getSubmissionDownloadUrl,
};
