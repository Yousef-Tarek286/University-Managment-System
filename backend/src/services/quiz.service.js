import prisma from "../config/prisma.js";
import AppError from "../utils/AppError.js";

/**
 * Validates quiz creation payload and returns normalized data with totalMarks.
 */
export function validateQuizInput({
  title,
  description,
  durationMinutes,
  startDate,
  endDate,
  status,
  questions,
}) {
  if (!title || typeof title !== "string" || !title.trim()) {
    throw new AppError("Quiz title is required", 400);
  }

  const parsedDuration = Number(durationMinutes);
  if (!Number.isInteger(parsedDuration) || parsedDuration <= 0) {
    throw new AppError("durationMinutes must be a positive integer", 400);
  }

  if (!Array.isArray(questions) || questions.length === 0) {
    throw new AppError("Quiz must include at least one question", 400);
  }

  const parsedStart = startDate ? new Date(startDate) : new Date();
  const parsedEnd = endDate
    ? new Date(endDate)
    : new Date(parsedStart.getTime() + 30 * 24 * 60 * 60 * 1000);

  if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime())) {
    throw new AppError("Invalid startDate or endDate", 400);
  }
  if (parsedEnd <= parsedStart) {
    throw new AppError("endDate must be after startDate", 400);
  }

  const allowedStatuses = new Set(["DRAFT", "PUBLISHED", "CLOSED"]);
  const normalizedStatus = status ? String(status).toUpperCase() : "PUBLISHED";
  if (!allowedStatuses.has(normalizedStatus)) {
    throw new AppError("Invalid quiz status", 400);
  }

  let totalMarks = 0;
  const normalizedQuestions = questions.map((q, index) => {
    if (!q?.questionText || typeof q.questionText !== "string" || !q.questionText.trim()) {
      throw new AppError(`Question ${index + 1} text is required`, 400);
    }

    const marks = Number(q.marks ?? 1);
    if (!Number.isFinite(marks) || marks <= 0) {
      throw new AppError(`Question ${index + 1} marks must be greater than 0`, 400);
    }

    const qType = q.questionType === "TRUE_FALSE" ? "TRUE_FALSE" : "MCQ";
    if (!Array.isArray(q.options) || q.options.length < 2) {
      throw new AppError(`Question ${index + 1} must have at least 2 options`, 400);
    }

    const normalizedOptions = q.options.map((opt, optIdx) => {
      if (!opt?.optionText || typeof opt.optionText !== "string" || !opt.optionText.trim()) {
        throw new AppError(
          `Question ${index + 1}, Option ${optIdx + 1} text is required`,
          400
        );
      }
      return {
        optionText: opt.optionText.trim(),
        isCorrect: Boolean(opt.isCorrect),
      };
    });

    if (!normalizedOptions.some((o) => o.isCorrect)) {
      throw new AppError(
        `Question ${index + 1} must have at least one correct option`,
        400
      );
    }

    totalMarks += marks;
    return {
      questionText: q.questionText.trim(),
      questionType: qType,
      marks,
      orderIndex: index,
      options: normalizedOptions,
    };
  });

  return {
    title: title.trim(),
    description: description?.trim() || null,
    durationMinutes: parsedDuration,
    startDate: parsedStart,
    endDate: parsedEnd,
    status: normalizedStatus,
    totalMarks,
    questions: normalizedQuestions,
  };
}

/**
 * Pure automated grading helper for MCQ and True/False quiz submissions.
 */
export function gradeQuizSubmission(questions, submittedAnswers = []) {
  const answerByQuestionId = new Map();
  for (const ans of submittedAnswers) {
    const qId = Number(ans?.questionId);
    if (Number.isInteger(qId) && qId > 0) {
      answerByQuestionId.set(qId, Number(ans?.selectedOptionId) || null);
    }
  }

  let score = 0;
  let totalMarks = 0;
  let correctCount = 0;

  const gradedAnswers = questions.map((question) => {
    totalMarks += question.marks;
    const selectedOptionId = answerByQuestionId.get(question.id) ?? null;
    const matchedOption = question.options.find(
      (opt) => opt.id === selectedOptionId
    );
    const isCorrect = Boolean(matchedOption?.isCorrect);
    const awardedMarks = isCorrect ? question.marks : 0;

    if (isCorrect) {
      score += awardedMarks;
      correctCount += 1;
    }

    return {
      questionId: question.id,
      selectedOptionId: matchedOption ? matchedOption.id : null,
      isCorrect,
      awardedMarks,
    };
  });

  const percentage =
    totalMarks > 0 ? Math.round((score / totalMarks) * 1000) / 10 : 0;

  return {
    score,
    totalMarks,
    percentage,
    correctCount,
    totalQuestions: questions.length,
    gradedAnswers,
  };
}

async function verifyCourseAccess(courseId, requester) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, doctorId: true },
  });

  if (!course) {
    throw new AppError("Course not found", 404);
  }

  if (requester.role === "ADMIN") return course;

  if (requester.role === "DOCTOR") {
    if (course.doctorId !== requester.id) {
      throw new AppError("You are not assigned to this course", 403);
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
      select: { status: true },
    });

    if (!enrollment || enrollment.status !== "ENROLLED") {
      throw new AppError(
        "You must be enrolled in this course to access quizzes",
        403
      );
    }
    return course;
  }

  throw new AppError("Unauthorized", 403);
}

async function createQuiz({ courseId, payload, requester }) {
  const parsedCourseId = Number(courseId);
  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw new AppError("Invalid course ID", 400);
  }

  const course = await prisma.course.findUnique({
    where: { id: parsedCourseId },
    select: { id: true, doctorId: true },
  });

  if (!course) {
    throw new AppError("Course not found", 404);
  }

  if (requester.role === "DOCTOR" && course.doctorId !== requester.id) {
    throw new AppError("You are not assigned to this course", 403);
  }

  const validated = validateQuizInput(payload);

  return prisma.quiz.create({
    data: {
      title: validated.title,
      description: validated.description,
      durationMinutes: validated.durationMinutes,
      totalMarks: validated.totalMarks,
      startDate: validated.startDate,
      endDate: validated.endDate,
      status: validated.status,
      courseId: parsedCourseId,
      createdById: requester.id,
      questions: {
        create: validated.questions.map((q) => ({
          questionText: q.questionText,
          questionType: q.questionType,
          marks: q.marks,
          orderIndex: q.orderIndex,
          options: {
            create: q.options.map((opt) => ({
              optionText: opt.optionText,
              isCorrect: opt.isCorrect,
            })),
          },
        })),
      },
    },
    include: {
      questions: {
        orderBy: { orderIndex: "asc" },
        include: { options: true },
      },
    },
  });
}

async function getCourseQuizzes({ courseId, requester }) {
  const parsedCourseId = Number(courseId);
  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw new AppError("Invalid course ID", 400);
  }

  await verifyCourseAccess(parsedCourseId, requester);

  const isStaff = requester.role === "DOCTOR" || requester.role === "ADMIN";

  const quizzes = await prisma.quiz.findMany({
    where: {
      courseId: parsedCourseId,
      ...(isStaff ? {} : { status: "PUBLISHED" }),
    },
    orderBy: { createdAt: "desc" },
    include: {
      questions: {
        orderBy: { orderIndex: "asc" },
        include: {
          options: {
            select: {
              id: true,
              optionText: true,
              ...(isStaff ? { isCorrect: true } : {}),
            },
          },
        },
      },
      ...(isStaff
        ? {
            _count: { select: { attempts: true } },
          }
        : {
            attempts: {
              where: { studentId: requester.id },
              select: {
                id: true,
                score: true,
                status: true,
                submittedAt: true,
              },
            },
          }),
    },
  });

  return quizzes.map((quiz) => {
    if (isStaff) {
      return {
        ...quiz,
        attemptCount: quiz._count?.attempts ?? 0,
        _count: undefined,
      };
    }

    const myAttempt = quiz.attempts?.[0] ?? null;
    return {
      ...quiz,
      attempts: undefined,
      myAttempt,
    };
  });
}

async function submitQuizAttempt({ quizId, answers, studentId }, db = prisma) {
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
      questions: {
        orderBy: { orderIndex: "asc" },
        include: { options: true },
      },
    },
  });

  if (!quiz) {
    throw new AppError("Quiz not found", 404);
  }

  if (quiz.status !== "PUBLISHED") {
    throw new AppError("This quiz is not currently open for attempts", 400);
  }

  const now = new Date();
  if (now < quiz.startDate || now > quiz.endDate) {
    throw new AppError("This quiz is outside its availability window", 400);
  }

  const enrollment = await db.enrollment.findUnique({
    where: {
      studentId_courseId: {
        studentId,
        courseId: quiz.courseId,
      },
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
    where: {
      quizId: parsedQuizId,
      studentId,
    },
    select: { id: true },
  });

  if (existingAttempt) {
    throw new AppError(
      "You have already submitted an attempt for this quiz",
      409
    );
  }

  const grading = gradeQuizSubmission(quiz.questions, answers);

  const attempt = await db.quizAttempt.create({
    data: {
      quizId: parsedQuizId,
      studentId,
      score: grading.score,
      status: "GRADED",
      isReleased: true,
      submittedAt: now,
      answers: {
        create: grading.gradedAnswers.map((item) => ({
          questionId: item.questionId,
          selectedOptionId: item.selectedOptionId,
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
  getCourseQuizzes,
  submitQuizAttempt,
};
