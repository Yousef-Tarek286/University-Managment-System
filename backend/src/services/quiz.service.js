import prisma from "../config/prisma.js";
import AppError from "../utils/AppError.js";
import { assertStaffCourseAccess, verifyCourseAccess } from "./quizAccess.helper.js";
import {
  GRADING_METHODS,
  REVIEW_VISIBILITY,
  computeAggregatedAttemptGrade,
  gradeAttemptQuestions,
  isReviewVisible,
  validateQuestionInput,
} from "./quizGrading.service.js";

function parseVisibility(value, fallback) {
  if (!value) return fallback;
  const upper = String(value).trim().toUpperCase();
  if (!REVIEW_VISIBILITY.has(upper)) {
    throw new AppError(`Invalid review visibility value: ${value}`, 400);
  }
  return upper;
}

function parseGradingMethod(value, fallback = "HIGHEST") {
  if (!value) return fallback;
  const upper = String(value).trim().toUpperCase();
  if (!GRADING_METHODS.has(upper)) {
    throw new AppError(`Invalid gradingMethod: ${value}`, 400);
  }
  return upper;
}

/**
 * Validates quiz creation/update payload and returns normalized settings + inline questions.
 */
export function validateQuizInput(payload = {}, { isUpdate = false } = {}) {
  const {
    title,
    description,
    instructions,
    durationMinutes,
    startDate,
    endDate,
    status,
    maxGrade,
    passingGrade,
    maxAttempts,
    shuffleQuestions,
    shuffleOptions,
    allowBackNavigation,
    questionsPerPage,
    gradingMethod,
    showScoreWhen,
    showCorrectAnswersWhen,
    showFeedbackWhen,
    questions,
    quizQuestions,
  } = payload;

  if (!isUpdate || title !== undefined) {
    if (!title || typeof title !== "string" || !title.trim()) {
      throw new AppError("Quiz title is required", 400);
    }
  }

  let parsedDuration;
  if (!isUpdate || durationMinutes !== undefined) {
    parsedDuration = Number(durationMinutes);
    if (!Number.isInteger(parsedDuration) || parsedDuration <= 0) {
      throw new AppError("durationMinutes must be a positive integer", 400);
    }
  }

  const parsedStart = startDate ? new Date(startDate) : isUpdate ? undefined : new Date();
  const parsedEnd = endDate
    ? new Date(endDate)
    : isUpdate
      ? undefined
      : new Date((parsedStart || new Date()).getTime() + 30 * 24 * 60 * 60 * 1000);

  if (parsedStart !== undefined && Number.isNaN(parsedStart.getTime())) {
    throw new AppError("Invalid startDate", 400);
  }
  if (parsedEnd !== undefined && Number.isNaN(parsedEnd.getTime())) {
    throw new AppError("Invalid endDate", 400);
  }
  if (parsedStart && parsedEnd && parsedEnd <= parsedStart) {
    throw new AppError("endDate must be after startDate", 400);
  }

  const allowedStatuses = new Set(["DRAFT", "PUBLISHED", "CLOSED"]);
  const normalizedStatus =
    status !== undefined
      ? String(status).trim().toUpperCase()
      : isUpdate
        ? undefined
        : "PUBLISHED";
  if (normalizedStatus !== undefined && !allowedStatuses.has(normalizedStatus)) {
    throw new AppError("Invalid quiz status", 400);
  }

  let parsedMaxAttempts = maxAttempts !== undefined ? Number(maxAttempts) : isUpdate ? undefined : 1;
  if (
    parsedMaxAttempts !== undefined &&
    (!Number.isInteger(parsedMaxAttempts) || parsedMaxAttempts < 0)
  ) {
    throw new AppError("maxAttempts must be 0 (unlimited) or a positive integer", 400);
  }

  let parsedQuestionsPerPage =
    questionsPerPage !== undefined
      ? Number(questionsPerPage)
      : isUpdate
        ? undefined
        : 1;
  if (
    parsedQuestionsPerPage !== undefined &&
    (!Number.isInteger(parsedQuestionsPerPage) || parsedQuestionsPerPage < 0)
  ) {
    throw new AppError("questionsPerPage must be 0 (all) or a positive integer", 400);
  }

  let parsedPassingGrade =
    passingGrade !== undefined
      ? passingGrade === null || passingGrade === ""
        ? null
        : Number(passingGrade)
      : undefined;
  if (
    parsedPassingGrade !== undefined &&
    parsedPassingGrade !== null &&
    (!Number.isFinite(parsedPassingGrade) || parsedPassingGrade < 0)
  ) {
    throw new AppError("passingGrade must be a non-negative number", 400);
  }

  let parsedMaxGrade =
    maxGrade !== undefined
      ? Number(maxGrade)
      : undefined;
  if (
    parsedMaxGrade !== undefined &&
    (!Number.isFinite(parsedMaxGrade) || parsedMaxGrade <= 0)
  ) {
    throw new AppError("maxGrade must be greater than 0", 400);
  }

  const normalizedGradingMethod =
    gradingMethod !== undefined
      ? parseGradingMethod(gradingMethod)
      : isUpdate
        ? undefined
        : "HIGHEST";

  const normalizedShowScore =
    showScoreWhen !== undefined
      ? parseVisibility(showScoreWhen, "IMMEDIATE")
      : isUpdate
        ? undefined
        : "IMMEDIATE";
  const normalizedShowAnswers =
    showCorrectAnswersWhen !== undefined
      ? parseVisibility(showCorrectAnswersWhen, "AFTER_CLOSE")
      : isUpdate
        ? undefined
        : "AFTER_CLOSE";
  const normalizedShowFeedback =
    showFeedbackWhen !== undefined
      ? parseVisibility(showFeedbackWhen, "AFTER_SUBMIT")
      : isUpdate
        ? undefined
        : "AFTER_SUBMIT";

  const hasInlineQuestions = Array.isArray(questions);
  const hasQuizQuestionRefs = Array.isArray(quizQuestions);

  if (!isUpdate && normalizedStatus === "PUBLISHED") {
    const countInline = hasInlineQuestions ? questions.length : 0;
    const countRefs = hasQuizQuestionRefs ? quizQuestions.length : 0;
    if (countInline + countRefs === 0) {
      throw new AppError("Quiz must include at least one question", 400);
    }
  }

  let totalMarks = 0;
  const normalizedQuestions = hasInlineQuestions
    ? questions.map((q, index) => {
        const validated = validateQuestionInput(q, `Question ${index + 1}`);
        totalMarks += validated.defaultMarks;
        return {
          ...validated,
          marks: validated.defaultMarks,
          orderIndex: index,
          categoryId: q.categoryId ? Number(q.categoryId) : null,
        };
      })
    : [];

  return {
    ...(title !== undefined ? { title: title.trim() } : {}),
    ...(description !== undefined ? { description: description?.trim() || null } : {}),
    ...(instructions !== undefined ? { instructions: instructions?.trim() || null } : {}),
    ...(parsedDuration !== undefined ? { durationMinutes: parsedDuration } : {}),
    ...(parsedStart !== undefined ? { startDate: parsedStart } : {}),
    ...(parsedEnd !== undefined ? { endDate: parsedEnd } : {}),
    ...(normalizedStatus !== undefined ? { status: normalizedStatus } : {}),
    ...(parsedMaxAttempts !== undefined ? { maxAttempts: parsedMaxAttempts } : {}),
    ...(shuffleQuestions !== undefined
      ? { shuffleQuestions: Boolean(shuffleQuestions) }
      : isUpdate
        ? {}
        : { shuffleQuestions: false }),
    ...(shuffleOptions !== undefined
      ? { shuffleOptions: Boolean(shuffleOptions) }
      : isUpdate
        ? {}
        : { shuffleOptions: false }),
    ...(allowBackNavigation !== undefined
      ? { allowBackNavigation: Boolean(allowBackNavigation) }
      : isUpdate
        ? {}
        : { allowBackNavigation: true }),
    ...(parsedQuestionsPerPage !== undefined
      ? { questionsPerPage: parsedQuestionsPerPage }
      : {}),
    ...(parsedPassingGrade !== undefined ? { passingGrade: parsedPassingGrade } : {}),
    ...(parsedMaxGrade !== undefined ? { maxGrade: parsedMaxGrade } : {}),
    ...(normalizedGradingMethod !== undefined
      ? { gradingMethod: normalizedGradingMethod }
      : {}),
    ...(normalizedShowScore !== undefined
      ? { showScoreWhen: normalizedShowScore }
      : {}),
    ...(normalizedShowAnswers !== undefined
      ? { showCorrectAnswersWhen: normalizedShowAnswers }
      : {}),
    ...(normalizedShowFeedback !== undefined
      ? { showFeedbackWhen: normalizedShowFeedback }
      : {}),
    totalMarks,
    questions: normalizedQuestions,
  };
}

/**
 * Pure automated grading helper (preserved for backward compatibility with unit tests).
 */
export function gradeQuizSubmission(questions, submittedAnswers = []) {
  return gradeAttemptQuestions(
    questions.map((q) => ({ question: q, marks: q.marks ?? q.defaultMarks ?? 1 })),
    submittedAnswers
  );
}

async function recalculateQuizTotalMarks(quizId, db = prisma) {
  const slots = await db.quizQuestion.findMany({
    where: { quizId },
    select: { marks: true, isRandom: true, randomCount: true },
  });

  const totalMarks =
    Math.round(
      slots.reduce(
        (sum, s) =>
          sum + Number(s.marks || 0) * (s.isRandom ? Number(s.randomCount || 1) : 1),
        0
      ) * 100
    ) / 100;

  return db.quiz.update({
    where: { id: quizId },
    data: { totalMarks },
    select: { id: true, totalMarks: true },
  });
}

function formatQuizForStaff(quiz) {
  const orderedSlots = [...(quiz.quizQuestions || [])].sort(
    (a, b) => a.orderIndex - b.orderIndex
  );
  const questions = orderedSlots
    .filter((slot) => slot.question)
    .map((slot) => ({
      quizQuestionId: slot.id,
      id: slot.question.id,
      title: slot.question.title,
      questionText: slot.question.questionText,
      questionType: slot.question.questionType,
      marks: slot.marks,
      defaultMarks: slot.question.defaultMarks,
      orderIndex: slot.orderIndex,
      categoryId: slot.question.categoryId,
      category: slot.question.category || null,
      attachmentUrl: slot.question.attachmentUrl,
      attachmentName: slot.question.attachmentName,
      generalFeedback: slot.question.generalFeedback,
      config: slot.question.config,
      options: (slot.question.options || []).sort((a, b) => a.orderIndex - b.orderIndex),
    }));

  const randomSlots = orderedSlots
    .filter((slot) => slot.isRandom)
    .map((slot) => ({
      quizQuestionId: slot.id,
      randomCategoryId: slot.randomCategoryId,
      randomCategoryName: slot.randomCategory?.name || "Category",
      randomCount: slot.randomCount,
      marks: slot.marks,
      orderIndex: slot.orderIndex,
    }));

  return {
    ...quiz,
    quizQuestions: orderedSlots,
    questions,
    randomSlots,
    attemptCount: quiz._count?.attempts ?? quiz.attemptCount ?? 0,
    _count: undefined,
  };
}

const staffQuizInclude = {
  quizQuestions: {
    orderBy: { orderIndex: "asc" },
    include: {
      randomCategory: { select: { id: true, name: true } },
      question: {
        include: {
          category: { select: { id: true, name: true } },
          options: { orderBy: { orderIndex: "asc" } },
        },
      },
    },
  },
  _count: { select: { attempts: true } },
};

export async function createQuiz({ courseId, payload, requester }, db = prisma) {
  const course = await assertStaffCourseAccess(courseId, requester, db);
  const validated = validateQuizInput(payload, { isUpdate: false });
  const rawSlots = Array.isArray(payload?.quizQuestions) ? payload.quizQuestions : null;

  const createdQuizId = await db.$transaction(async (tx) => {
    const quiz = await tx.quiz.create({
      data: {
        title: validated.title,
        description: validated.description ?? null,
        instructions: validated.instructions ?? null,
        durationMinutes: validated.durationMinutes,
        totalMarks: validated.totalMarks || 0,
        maxGrade: validated.maxGrade ?? (validated.totalMarks || 100),
        passingGrade: validated.passingGrade ?? null,
        startDate: validated.startDate,
        endDate: validated.endDate,
        status: validated.status,
        maxAttempts: validated.maxAttempts,
        shuffleQuestions: validated.shuffleQuestions,
        shuffleOptions: validated.shuffleOptions,
        allowBackNavigation: validated.allowBackNavigation,
        questionsPerPage: validated.questionsPerPage,
        gradingMethod: validated.gradingMethod,
        showScoreWhen: validated.showScoreWhen,
        showCorrectAnswersWhen: validated.showCorrectAnswersWhen,
        showFeedbackWhen: validated.showFeedbackWhen,
        courseId: course.id,
        createdById: requester.id,
      },
    });

    let orderIdx = 0;

    if (validated.questions.length > 0) {
      for (const q of validated.questions) {
        const bankQuestion = await tx.question.create({
          data: {
            courseId: course.id,
            categoryId: q.categoryId || null,
            createdById: requester.id,
            title: q.title,
            questionText: q.questionText,
            questionType: q.questionType,
            defaultMarks: q.defaultMarks,
            attachmentUrl: q.attachmentUrl,
            attachmentName: q.attachmentName,
            generalFeedback: q.generalFeedback,
            config: q.config ?? undefined,
            options: {
              create: q.options,
            },
          },
        });

        await tx.quizQuestion.create({
          data: {
            quizId: quiz.id,
            questionId: bankQuestion.id,
            isRandom: false,
            marks: q.marks,
            orderIndex: orderIdx++,
          },
        });
      }
    }

    if (rawSlots && rawSlots.length > 0) {
      for (const slot of rawSlots) {
        if (slot.isRandom) {
          const catId = Number(slot.randomCategoryId);
          const randomCount = Math.max(1, Number(slot.randomCount) || 1);
          const marks = Number(slot.marks ?? 1);
          const cat = await tx.questionCategory.findFirst({
            where: { id: catId, courseId: course.id },
            include: { _count: { select: { questions: true } } },
          });
          if (!cat) {
            throw new AppError("Random question category not found in this course", 404);
          }
          if (cat._count.questions < randomCount) {
            throw new AppError(
              `Category "${cat.name}" only has ${cat._count.questions} questions, cannot draw ${randomCount}`,
              400
            );
          }
          await tx.quizQuestion.create({
            data: {
              quizId: quiz.id,
              randomCategoryId: catId,
              isRandom: true,
              randomCount,
              marks: marks > 0 ? marks : 1,
              orderIndex: orderIdx++,
            },
          });
        } else if (slot.questionId) {
          const qId = Number(slot.questionId);
          const bankQ = await tx.question.findFirst({
            where: { id: qId, courseId: course.id },
            select: { id: true, defaultMarks: true },
          });
          if (!bankQ) {
            throw new AppError(`Bank question ${qId} not found in this course`, 404);
          }
          const marks = Number(slot.marks ?? bankQ.defaultMarks ?? 1);
          await tx.quizQuestion.create({
            data: {
              quizId: quiz.id,
              questionId: bankQ.id,
              isRandom: false,
              marks: marks > 0 ? marks : bankQ.defaultMarks,
              orderIndex: orderIdx++,
            },
          });
        }
      }
    }

    await recalculateQuizTotalMarks(quiz.id, tx);
    return quiz.id;
  });

  const full = await db.quiz.findUnique({
    where: { id: createdQuizId },
    include: staffQuizInclude,
  });
  return formatQuizForStaff(full);
}

export async function updateQuiz({ quizId, payload, requester }, db = prisma) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }

  const existing = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: { _count: { select: { quizQuestions: true } } },
  });
  if (!existing) {
    throw new AppError("Quiz not found", 404);
  }

  await assertStaffCourseAccess(existing.courseId, requester, db);

  const validated = validateQuizInput(payload, { isUpdate: true });
  const nextStart = validated.startDate ?? existing.startDate;
  const nextEnd = validated.endDate ?? existing.endDate;
  if (nextEnd <= nextStart) {
    throw new AppError("endDate must be after startDate", 400);
  }

  const nextStatus = validated.status ?? existing.status;
  if (
    validated.passingGrade !== undefined &&
    validated.passingGrade !== null &&
    existing.totalMarks > 0 &&
    validated.passingGrade > existing.totalMarks
  ) {
    throw new AppError(
      `passingGrade (${validated.passingGrade}) cannot exceed quiz totalMarks (${existing.totalMarks})`,
      400
    );
  }
  if (
    nextStatus === "PUBLISHED" &&
    existing._count.quizQuestions === 0 &&
    (!Array.isArray(payload.questions) || payload.questions.length === 0) &&
    (!Array.isArray(payload.quizQuestions) || payload.quizQuestions.length === 0)
  ) {
    throw new AppError("Cannot publish a quiz with zero questions", 400);
  }

  const { questions: _ignoredQ, totalMarks: _ignoredT, ...updateFields } = validated;

  await db.quiz.update({
    where: { id: parsedQuizId },
    data: updateFields,
  });

  const updated = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: staffQuizInclude,
  });
  return formatQuizForStaff(updated);
}

export async function updateQuizStatus({ quizId, status, requester }, db = prisma) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }

  const normalizedStatus = String(status || "").trim().toUpperCase();
  if (!["DRAFT", "PUBLISHED", "CLOSED"].includes(normalizedStatus)) {
    throw new AppError("Invalid quiz status", 400);
  }

  const existing = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: { _count: { select: { quizQuestions: true } } },
  });
  if (!existing) {
    throw new AppError("Quiz not found", 404);
  }

  await assertStaffCourseAccess(existing.courseId, requester, db);

  if (normalizedStatus === "PUBLISHED" && existing._count.quizQuestions === 0) {
    throw new AppError("Add at least one question before publishing", 400);
  }
  if (
    normalizedStatus === "PUBLISHED" &&
    existing.passingGrade !== null &&
    existing.passingGrade > existing.totalMarks
  ) {
    throw new AppError(
      `passingGrade (${existing.passingGrade}) cannot exceed quiz totalMarks (${existing.totalMarks})`,
      400
    );
  }

  await db.quiz.update({
    where: { id: parsedQuizId },
    data: { status: normalizedStatus },
  });

  const updated = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: staffQuizInclude,
  });
  return formatQuizForStaff(updated);
}

export async function deleteQuiz({ quizId, requester }, db = prisma) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }

  const existing = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    select: { id: true, courseId: true },
  });
  if (!existing) {
    throw new AppError("Quiz not found", 404);
  }

  await assertStaffCourseAccess(existing.courseId, requester, db);

  await db.quiz.delete({ where: { id: parsedQuizId } });
  return { deleted: true, id: parsedQuizId };
}

export async function addQuestionsToQuiz({ quizId, items, requester }, db = prisma) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError("items must be a non-empty array", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: { quizQuestions: { select: { orderIndex: true, questionId: true } } },
  });
  if (!quiz) {
    throw new AppError("Quiz not found", 404);
  }

  await assertStaffCourseAccess(quiz.courseId, requester, db);

  const existingQuestionIds = new Set(
    quiz.quizQuestions.map((qq) => qq.questionId).filter(Boolean)
  );
  let nextOrder =
    quiz.quizQuestions.reduce((max, qq) => Math.max(max, qq.orderIndex), -1) + 1;

  await db.$transaction(async (tx) => {
    for (const item of items) {
      if (item.isRandom) {
        const catId = Number(item.randomCategoryId);
        const randomCount = Math.max(1, Number(item.randomCount) || 1);
        const marks = Number(item.marks ?? 1);
        if (!Number.isFinite(marks) || marks <= 0) {
          throw new AppError("Marks must be greater than 0", 400);
        }
        const cat = await tx.questionCategory.findFirst({
          where: { id: catId, courseId: quiz.courseId },
          include: { _count: { select: { questions: true } } },
        });
        if (!cat) {
          throw new AppError("Category not found in this course", 404);
        }
        if (cat._count.questions < randomCount) {
          throw new AppError(
            `Category "${cat.name}" only contains ${cat._count.questions} questions`,
            400
          );
        }
        await tx.quizQuestion.create({
          data: {
            quizId: parsedQuizId,
            randomCategoryId: catId,
            isRandom: true,
            randomCount,
            marks,
            orderIndex: nextOrder++,
          },
        });
      } else if (item.questionId) {
        const qId = Number(item.questionId);
        if (existingQuestionIds.has(qId)) {
          continue;
        }
        const bankQ = await tx.question.findFirst({
          where: { id: qId, courseId: quiz.courseId },
          select: { id: true, defaultMarks: true },
        });
        if (!bankQ) {
          throw new AppError(`Question ${qId} not found in this course`, 404);
        }
        const marks = Number(item.marks ?? bankQ.defaultMarks ?? 1);
        if (!Number.isFinite(marks) || marks <= 0) {
          throw new AppError("Marks must be greater than 0", 400);
        }
        await tx.quizQuestion.create({
          data: {
            quizId: parsedQuizId,
            questionId: bankQ.id,
            isRandom: false,
            marks,
            orderIndex: nextOrder++,
          },
        });
        existingQuestionIds.add(qId);
      } else if (item.inlineQuestion) {
        const validated = validateQuestionInput(item.inlineQuestion, "Question");
        const createdQ = await tx.question.create({
          data: {
            courseId: quiz.courseId,
            categoryId: item.inlineQuestion.categoryId
              ? Number(item.inlineQuestion.categoryId)
              : null,
            createdById: requester.id,
            title: validated.title,
            questionText: validated.questionText,
            questionType: validated.questionType,
            defaultMarks: validated.defaultMarks,
            attachmentUrl: validated.attachmentUrl,
            attachmentName: validated.attachmentName,
            generalFeedback: validated.generalFeedback,
            config: validated.config ?? undefined,
            options: { create: validated.options },
          },
        });
        await tx.quizQuestion.create({
          data: {
            quizId: parsedQuizId,
            questionId: createdQ.id,
            isRandom: false,
            marks: Number(item.marks ?? validated.defaultMarks),
            orderIndex: nextOrder++,
          },
        });
      }
    }

    await recalculateQuizTotalMarks(parsedQuizId, tx);
  });

  const updated = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: staffQuizInclude,
  });
  return formatQuizForStaff(updated);
}

export async function updateQuizQuestionsOrder(
  { quizId, items, requester },
  db = prisma
) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }
  if (!Array.isArray(items)) {
    throw new AppError("items must be an array", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    select: { id: true, courseId: true },
  });
  if (!quiz) throw new AppError("Quiz not found", 404);

  await assertStaffCourseAccess(quiz.courseId, requester, db);

  await db.$transaction(async (tx) => {
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const qqId = Number(item.quizQuestionId ?? item.id);
      if (!Number.isInteger(qqId) || qqId <= 0) continue;

      const data = {
        orderIndex: item.orderIndex !== undefined ? Number(item.orderIndex) : idx,
      };
      if (item.marks !== undefined) {
        const marks = Number(item.marks);
        if (!Number.isFinite(marks) || marks <= 0) {
          throw new AppError("Question marks must be greater than 0", 400);
        }
        data.marks = marks;
      }

      await tx.quizQuestion.updateMany({
        where: { id: qqId, quizId: parsedQuizId },
        data,
      });
    }

    await recalculateQuizTotalMarks(parsedQuizId, tx);
  });

  const updated = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: staffQuizInclude,
  });
  return formatQuizForStaff(updated);
}

export async function removeQuizQuestion(
  { quizId, quizQuestionId, requester },
  db = prisma
) {
  const parsedQuizId = Number(quizId);
  const parsedSlotId = Number(quizQuestionId);
  if (
    !Number.isInteger(parsedQuizId) ||
    parsedQuizId <= 0 ||
    !Number.isInteger(parsedSlotId) ||
    parsedSlotId <= 0
  ) {
    throw new AppError("Invalid quiz or quizQuestion ID", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    select: { id: true, courseId: true },
  });
  if (!quiz) throw new AppError("Quiz not found", 404);

  await assertStaffCourseAccess(quiz.courseId, requester, db);

  await db.$transaction(async (tx) => {
    await tx.quizQuestion.deleteMany({
      where: { id: parsedSlotId, quizId: parsedQuizId },
    });
    await recalculateQuizTotalMarks(parsedQuizId, tx);
  });

  const updated = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: staffQuizInclude,
  });
  return formatQuizForStaff(updated);
}

export async function getCourseQuizzes({ courseId, requester }, db = prisma) {
  const course = await verifyCourseAccess(courseId, requester, db);
  const isStaff = requester.role === "DOCTOR" || requester.role === "ADMIN";

  if (isStaff) {
    const quizzes = await db.quiz.findMany({
      where: { courseId: course.id },
      orderBy: { createdAt: "desc" },
      include: {
        ...staffQuizInclude,
        _count: {
          select: {
            attempts: { where: { isPreview: false } },
          },
        },
      },
    });
    return quizzes.map(formatQuizForStaff);
  }

  const now = new Date();
  const quizzes = await db.quiz.findMany({
    where: {
      courseId: course.id,
      status: { in: ["PUBLISHED", "CLOSED"] },
    },
    orderBy: { startDate: "asc" },
    include: {
      _count: { select: { quizQuestions: true } },
      quizQuestions: {
        select: { isRandom: true, randomCount: true },
      },
      attempts: {
        where: { studentId: requester.id, isPreview: false },
        orderBy: { attemptNumber: "asc" },
        select: {
          id: true,
          attemptNumber: true,
          startedAt: true,
          expiresAt: true,
          submittedAt: true,
          score: true,
          maxScore: true,
          percentage: true,
          timeTakenSeconds: true,
          status: true,
          isReleased: true,
        },
      },
    },
  });

  return quizzes.map((quiz) => {
    const questionCount = quiz.quizQuestions.reduce(
      (sum, slot) => sum + (slot.isRandom ? slot.randomCount : 1),
      0
    );

    const sanitizedAttempts = quiz.attempts.map((a) => {
      const canShowScore = isReviewVisible(quiz.showScoreWhen, quiz, a, now);
      return {
        ...a,
        score: canShowScore ? a.score : null,
        percentage: canShowScore ? a.percentage : null,
        canViewReview: a.status !== "IN_PROGRESS" && canShowScore,
      };
    });

    const activeAttempt =
      sanitizedAttempts.find(
        (a) => a.status === "IN_PROGRESS" && new Date(a.expiresAt) > now
      ) || null;

    const completedCount = sanitizedAttempts.filter(
      (a) => a.status !== "IN_PROGRESS"
    ).length;

    const aggregatedScore = computeAggregatedAttemptGrade(
      sanitizedAttempts.filter((a) => a.score !== null),
      quiz.gradingMethod
    );

    const myAttempt =
      sanitizedAttempts.length > 0
        ? sanitizedAttempts[sanitizedAttempts.length - 1]
        : null;

    return {
      id: quiz.id,
      title: quiz.title,
      description: quiz.description,
      instructions: quiz.instructions,
      durationMinutes: quiz.durationMinutes,
      totalMarks: quiz.totalMarks,
      maxGrade: quiz.maxGrade,
      passingGrade: quiz.passingGrade,
      startDate: quiz.startDate,
      endDate: quiz.endDate,
      status: quiz.status,
      maxAttempts: quiz.maxAttempts,
      shuffleQuestions: quiz.shuffleQuestions,
      shuffleOptions: quiz.shuffleOptions,
      allowBackNavigation: quiz.allowBackNavigation,
      questionsPerPage: quiz.questionsPerPage,
      gradingMethod: quiz.gradingMethod,
      showScoreWhen: quiz.showScoreWhen,
      showCorrectAnswersWhen: quiz.showCorrectAnswersWhen,
      showFeedbackWhen: quiz.showFeedbackWhen,
      courseId: quiz.courseId,
      questionCount,
      completedAttemptsCount: completedCount,
      attemptsRemaining:
        quiz.maxAttempts === 0
          ? null
          : Math.max(0, quiz.maxAttempts - completedCount),
      activeAttemptId: activeAttempt ? activeAttempt.id : null,
      aggregatedScore,
      attempts: sanitizedAttempts,
      myAttempt,
      questions: [], // NEVER leak quiz questions or answer keys in student listing
    };
  });
}

export async function getQuizById({ quizId, requester }, db = prisma) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    select: { id: true, courseId: true, status: true },
  });
  if (!quiz) throw new AppError("Quiz not found", 404);

  await verifyCourseAccess(quiz.courseId, requester, db);

  const isStaff = requester.role === "DOCTOR" || requester.role === "ADMIN";
  if (!isStaff && quiz.status === "DRAFT") {
    throw new AppError("Quiz is not available", 404);
  }

  if (isStaff) {
    const full = await db.quiz.findUnique({
      where: { id: parsedQuizId },
      include: staffQuizInclude,
    });
    return formatQuizForStaff(full);
  }

  const list = await getCourseQuizzes({ courseId: quiz.courseId, requester }, db);
  return list.find((q) => q.id === parsedQuizId) || null;
}

/**
 * Legacy single-shot direct quiz submission endpoint (kept for backward compatibility).
 */
export async function submitQuizAttempt(
  { quizId, answers, studentId },
  db = prisma
) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }
  if (!Array.isArray(answers)) {
    throw new AppError("answers must be an array", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: {
      quizQuestions: {
        orderBy: { orderIndex: "asc" },
        include: {
          question: { include: { options: { orderBy: { orderIndex: "asc" } } } },
        },
      },
    },
  });

  if (!quiz) throw new AppError("Quiz not found", 404);
  if (quiz.status !== "PUBLISHED") {
    throw new AppError("This quiz is not currently open for attempts", 400);
  }

  const now = new Date();
  if (now < new Date(quiz.startDate) || now > new Date(quiz.endDate)) {
    throw new AppError("This quiz is outside its availability window", 400);
  }

  const enrollment = await db.enrollment.findUnique({
    where: {
      studentId_courseId: { studentId, courseId: quiz.courseId },
    },
    select: { status: true },
  });
  if (!enrollment || enrollment.status !== "ENROLLED") {
    throw new AppError(
      "You must be enrolled in this course to take this quiz",
      403
    );
  }

  const existingAttempt = await db.quizAttempt.findFirst({
    where: { quizId: parsedQuizId, studentId, isPreview: false },
    select: { id: true },
  });
  if (existingAttempt) {
    throw new AppError(
      "You have already submitted an attempt for this quiz",
      409
    );
  }

  const resolvedQuestions = Array.isArray(quiz.questions)
    ? quiz.questions.map((q) => ({ question: q, marks: q.marks ?? 1 }))
    : (quiz.quizQuestions || [])
        .filter((qq) => qq.question)
        .map((qq) => ({ question: qq.question, marks: qq.marks }));

  const grading = gradeAttemptQuestions(resolvedQuestions, answers);
  const expiresAt = new Date(
    now.getTime() + Number(quiz.durationMinutes || 15) * 60_000
  );

  const attempt = await db.quizAttempt.create({
    data: {
      quizId: parsedQuizId,
      studentId,
      attemptNumber: 1,
      startedAt: now,
      expiresAt,
      submittedAt: now,
      score: grading.score,
      maxScore: grading.maxScore,
      percentage: grading.percentage,
      timeTakenSeconds: 0,
      status: grading.hasManualQuestions ? "PENDING_GRADING" : "GRADED",
      isReleased: true,
      answers: {
        create: grading.gradedAnswers.map((item) => ({
          questionId: item.questionId,
          selectedOptionId: item.selectedOptionId,
          answerText: item.answerText,
          answerJson: item.answerJson ?? undefined,
          isCorrect: item.isCorrect,
          awardedMarks: item.awardedMarks,
        })),
      },
    },
  });

  return {
    attemptId: attempt.id,
    quizId: parsedQuizId,
    score: grading.score,
    totalMarks: grading.totalMarks,
    percentage: grading.percentage,
    correctCount: grading.correctCount,
    totalQuestions: grading.totalQuestions,
    submittedAt: attempt.submittedAt,
  };
}

export default {
  validateQuizInput,
  gradeQuizSubmission,
  createQuiz,
  updateQuiz,
  updateQuizStatus,
  deleteQuiz,
  addQuestionsToQuiz,
  updateQuizQuestionsOrder,
  removeQuizQuestion,
  getCourseQuizzes,
  getQuizById,
  submitQuizAttempt,
};
