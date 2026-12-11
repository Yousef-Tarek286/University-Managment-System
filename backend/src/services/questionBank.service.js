import path from "path";
import prisma from "../config/prisma.js";
import AppError from "../utils/AppError.js";
import { uploadBlob, getBlobDownloadSasUrl } from "../config/azureStorage.js";
import { assertStaffCourseAccess } from "./quizAccess.helper.js";
import {
  normalizeQuestionType,
  validateQuestionInput,
} from "./quizGrading.service.js";

function sanitizeFileName(originalName) {
  const baseName = path.basename(originalName || "attachment");
  return baseName.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function listCategories({ courseId, requester }, db = prisma) {
  const course = await assertStaffCourseAccess(courseId, requester, db);

  return db.questionCategory.findMany({
    where: { courseId: course.id },
    orderBy: [{ name: "asc" }],
    include: {
      _count: { select: { questions: true } },
    },
  });
}

export async function createCategory(
  { courseId, name, description, parentId, requester },
  db = prisma
) {
  const course = await assertStaffCourseAccess(courseId, requester, db);

  const trimmedName = typeof name === "string" ? name.trim() : "";
  if (!trimmedName) {
    throw new AppError("Category name is required", 400);
  }

  const parsedParentId =
    parentId !== undefined && parentId !== null && parentId !== ""
      ? Number(parentId)
      : null;

  if (parsedParentId !== null) {
    const parent = await db.questionCategory.findFirst({
      where: { id: parsedParentId, courseId: course.id },
      select: { id: true },
    });
    if (!parent) {
      throw new AppError("Parent category not found in this course", 404);
    }
  }

  const existing = await db.questionCategory.findUnique({
    where: {
      courseId_name: {
        courseId: course.id,
        name: trimmedName,
      },
    },
    select: { id: true },
  });

  if (existing) {
    throw new AppError("A category with this name already exists in the course", 409);
  }

  return db.questionCategory.create({
    data: {
      name: trimmedName,
      description:
        typeof description === "string" && description.trim()
          ? description.trim()
          : null,
      courseId: course.id,
      parentId: parsedParentId,
      createdById: requester.id,
    },
    include: {
      _count: { select: { questions: true } },
    },
  });
}

export async function updateCategory(
  { categoryId, name, description, parentId, requester },
  db = prisma
) {
  const parsedId = Number(categoryId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new AppError("Invalid category ID", 400);
  }

  const category = await db.questionCategory.findUnique({
    where: { id: parsedId },
  });
  if (!category) {
    throw new AppError("Question category not found", 404);
  }

  await assertStaffCourseAccess(category.courseId, requester, db);

  const nextName =
    name !== undefined ? String(name).trim() : category.name;
  if (!nextName) {
    throw new AppError("Category name cannot be empty", 400);
  }

  if (nextName !== category.name) {
    const dup = await db.questionCategory.findUnique({
      where: {
        courseId_name: {
          courseId: category.courseId,
          name: nextName,
        },
      },
      select: { id: true },
    });
    if (dup) {
      throw new AppError("A category with this name already exists in the course", 409);
    }
  }

  let nextParentId = category.parentId;
  if (parentId !== undefined) {
    nextParentId =
      parentId !== null && parentId !== "" ? Number(parentId) : null;
    if (nextParentId === parsedId) {
      throw new AppError("A category cannot be its own parent", 400);
    }
    if (nextParentId !== null) {
      const parent = await db.questionCategory.findFirst({
        where: { id: nextParentId, courseId: category.courseId },
        select: { id: true },
      });
      if (!parent) {
        throw new AppError("Parent category not found in this course", 404);
      }
    }
  }

  return db.questionCategory.update({
    where: { id: parsedId },
    data: {
      name: nextName,
      description:
        description !== undefined
          ? description?.trim() || null
          : category.description,
      parentId: nextParentId,
    },
    include: {
      _count: { select: { questions: true } },
    },
  });
}

export async function deleteCategory({ categoryId, requester }, db = prisma) {
  const parsedId = Number(categoryId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new AppError("Invalid category ID", 400);
  }

  const category = await db.questionCategory.findUnique({
    where: { id: parsedId },
  });
  if (!category) {
    throw new AppError("Question category not found", 404);
  }

  await assertStaffCourseAccess(category.courseId, requester, db);

  await db.questionCategory.delete({
    where: { id: parsedId },
  });

  return { deleted: true, id: parsedId };
}

export async function listQuestions(
  { courseId, categoryId, questionType, search, page = 1, limit = 20, requester },
  db = prisma
) {
  const course = await assertStaffCourseAccess(courseId, requester, db);

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;

  const where = {
    courseId: course.id,
  };

  if (categoryId === "uncategorized") {
    where.categoryId = null;
  } else if (categoryId !== undefined && categoryId !== "" && categoryId !== null) {
    const parsedCat = Number(categoryId);
    if (!Number.isInteger(parsedCat) || parsedCat <= 0) {
      throw new AppError("Invalid categoryId filter", 400);
    }
    where.categoryId = parsedCat;
  }

  if (questionType) {
    where.questionType = normalizeQuestionType(questionType);
  }

  if (typeof search === "string" && search.trim()) {
    const q = search.trim();
    where.OR = [
      { questionText: { contains: q, mode: "insensitive" } },
      { title: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, items] = await Promise.all([
    db.question.count({ where }),
    db.question.findMany({
      where,
      skip,
      take: safeLimit,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      include: {
        category: { select: { id: true, name: true } },
        options: { orderBy: { orderIndex: "asc" } },
        _count: { select: { quizQuestions: true } },
      },
    }),
  ]);

  return {
    items: items.map((q) => ({
      ...q,
      quizUsageCount: q._count?.quizQuestions ?? 0,
      _count: undefined,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function createQuestion({ courseId, payload, requester }, db = prisma) {
  const course = await assertStaffCourseAccess(courseId, requester, db);
  const validated = validateQuestionInput(payload, "Question");

  let categoryId = null;
  if (
    payload?.categoryId !== undefined &&
    payload?.categoryId !== null &&
    payload?.categoryId !== ""
  ) {
    const parsedCat = Number(payload.categoryId);
    const cat = await db.questionCategory.findFirst({
      where: { id: parsedCat, courseId: course.id },
      select: { id: true },
    });
    if (!cat) {
      throw new AppError("Question category not found in this course", 404);
    }
    categoryId = cat.id;
  }

  return db.question.create({
    data: {
      courseId: course.id,
      categoryId,
      createdById: requester.id,
      title: validated.title,
      questionText: validated.questionText,
      questionType: validated.questionType,
      defaultMarks: validated.defaultMarks,
      attachmentUrl: validated.attachmentUrl,
      attachmentName: validated.attachmentName,
      generalFeedback: validated.generalFeedback,
      config: validated.config ?? undefined,
      options: {
        create: validated.options,
      },
    },
    include: {
      category: { select: { id: true, name: true } },
      options: { orderBy: { orderIndex: "asc" } },
    },
  });
}

export async function updateQuestion({ questionId, payload, requester }, db = prisma) {
  const parsedId = Number(questionId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new AppError("Invalid question ID", 400);
  }

  const existing = await db.question.findUnique({
    where: { id: parsedId },
    include: { options: { orderBy: { orderIndex: "asc" } } },
  });
  if (!existing) {
    throw new AppError("Question not found", 404);
  }

  await assertStaffCourseAccess(existing.courseId, requester, db);

  const mergedPayload = {
    title: payload.title !== undefined ? payload.title : existing.title,
    questionText:
      payload.questionText !== undefined
        ? payload.questionText
        : existing.questionText,
    questionType:
      payload.questionType !== undefined
        ? payload.questionType
        : existing.questionType,
    defaultMarks:
      payload.defaultMarks !== undefined
        ? payload.defaultMarks
        : payload.marks !== undefined
          ? payload.marks
          : existing.defaultMarks,
    attachmentUrl:
      payload.attachmentUrl !== undefined
        ? payload.attachmentUrl
        : existing.attachmentUrl,
    attachmentName:
      payload.attachmentName !== undefined
        ? payload.attachmentName
        : existing.attachmentName,
    generalFeedback:
      payload.generalFeedback !== undefined
        ? payload.generalFeedback
        : existing.generalFeedback,
    config: payload.config !== undefined ? payload.config : existing.config,
    options: payload.options !== undefined ? payload.options : existing.options,
  };

  const validated = validateQuestionInput(mergedPayload, "Question");

  let categoryId = existing.categoryId;
  if (payload.categoryId !== undefined) {
    if (payload.categoryId === null || payload.categoryId === "") {
      categoryId = null;
    } else {
      const parsedCat = Number(payload.categoryId);
      const cat = await db.questionCategory.findFirst({
        where: { id: parsedCat, courseId: existing.courseId },
        select: { id: true },
      });
      if (!cat) {
        throw new AppError("Question category not found in this course", 404);
      }
      categoryId = cat.id;
    }
  }

  return db.$transaction(async (tx) => {
    await tx.questionOption.deleteMany({
      where: { questionId: parsedId },
    });

    return tx.question.update({
      where: { id: parsedId },
      data: {
        categoryId,
        title: validated.title,
        questionText: validated.questionText,
        questionType: validated.questionType,
        defaultMarks: validated.defaultMarks,
        attachmentUrl: validated.attachmentUrl,
        attachmentName: validated.attachmentName,
        generalFeedback: validated.generalFeedback,
        config: validated.config ?? null,
        options: {
          create: validated.options,
        },
      },
      include: {
        category: { select: { id: true, name: true } },
        options: { orderBy: { orderIndex: "asc" } },
      },
    });
  });
}

export async function duplicateQuestion({ questionId, requester }, db = prisma) {
  const parsedId = Number(questionId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new AppError("Invalid question ID", 400);
  }

  const existing = await db.question.findUnique({
    where: { id: parsedId },
    include: { options: { orderBy: { orderIndex: "asc" } } },
  });
  if (!existing) {
    throw new AppError("Question not found", 404);
  }

  await assertStaffCourseAccess(existing.courseId, requester, db);

  return db.question.create({
    data: {
      courseId: existing.courseId,
      categoryId: existing.categoryId,
      createdById: requester.id,
      title: existing.title ? `${existing.title} (Copy)` : "Copy",
      questionText: existing.questionText,
      questionType: existing.questionType,
      defaultMarks: existing.defaultMarks,
      attachmentUrl: existing.attachmentUrl,
      attachmentName: existing.attachmentName,
      generalFeedback: existing.generalFeedback,
      config: existing.config ?? undefined,
      options: {
        create: existing.options.map((o) => ({
          optionText: o.optionText,
          isCorrect: o.isCorrect,
          matchText: o.matchText,
          fraction: o.fraction,
          feedback: o.feedback,
          orderIndex: o.orderIndex,
        })),
      },
    },
    include: {
      category: { select: { id: true, name: true } },
      options: { orderBy: { orderIndex: "asc" } },
    },
  });
}

export async function deleteQuestion({ questionId, requester }, db = prisma) {
  const parsedId = Number(questionId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new AppError("Invalid question ID", 400);
  }

  const existing = await db.question.findUnique({
    where: { id: parsedId },
    include: { _count: { select: { quizQuestions: true, answers: true } } },
  });
  if (!existing) {
    throw new AppError("Question not found", 404);
  }

  await assertStaffCourseAccess(existing.courseId, requester, db);

  if ((existing._count?.answers ?? 0) > 0) {
    throw new AppError(
      "Cannot delete a question that already has student answers in recorded attempts",
      409
    );
  }

  await db.question.delete({ where: { id: parsedId } });
  return { deleted: true, id: parsedId };
}

export async function uploadQuestionAttachment({ courseId, file, requester }, db = prisma) {
  const course = await assertStaffCourseAccess(courseId, requester, db);

  if (!file) {
    throw new AppError("Attachment file is required", 400);
  }

  const safeName = sanitizeFileName(file.originalname);
  const storagePath = `quiz-questions/${course.id}/${Date.now()}-${safeName}`;

  await uploadBlob(storagePath, file.buffer, file.mimetype);
  const previewUrl = await getBlobDownloadSasUrl(storagePath, file.originalname, 3600);

  return {
    attachmentUrl: `blob://${storagePath}`,
    attachmentName: file.originalname,
    previewUrl,
  };
}

export async function resolveQuestionAttachmentUrl({ questionId, requester }, db = prisma) {
  const parsedId = Number(questionId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new AppError("Invalid question ID", 400);
  }

  const question = await db.question.findUnique({
    where: { id: parsedId },
    select: { id: true, courseId: true, attachmentUrl: true, attachmentName: true },
  });
  if (!question || !question.attachmentUrl) {
    throw new AppError("Question attachment not found", 404);
  }

  // Verify course access (staff or enrolled student)
  const course = await db.course.findUnique({
    where: { id: question.courseId },
    select: { id: true, doctorId: true },
  });
  if (!course) throw new AppError("Course not found", 404);

  if (requester.role === "DOCTOR" && course.doctorId !== requester.id) {
    throw new AppError("You are not assigned to this course", 403);
  }
  if (requester.role === "STUDENT") {
    const enr = await db.enrollment.findUnique({
      where: {
        studentId_courseId: { studentId: requester.id, courseId: course.id },
      },
      select: { status: true },
    });
    if (!enr || enr.status !== "ENROLLED") {
      throw new AppError("You are not enrolled in this course", 403);
    }
  }

  if (question.attachmentUrl.startsWith("blob://")) {
    const blobPath = question.attachmentUrl.slice("blob://".length);
    const url = await getBlobDownloadSasUrl(
      blobPath,
      question.attachmentName || "attachment",
      900
    );
    return { url, fileName: question.attachmentName };
  }

  return { url: question.attachmentUrl, fileName: question.attachmentName };
}

export default {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listQuestions,
  createQuestion,
  updateQuestion,
  duplicateQuestion,
  deleteQuestion,
  uploadQuestionAttachment,
  resolveQuestionAttachmentUrl,
};
