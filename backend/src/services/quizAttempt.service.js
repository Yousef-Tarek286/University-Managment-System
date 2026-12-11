import prisma from "../config/prisma.js";
import AppError from "../utils/AppError.js";
import { verifyCourseAccess } from "./quizAccess.helper.js";
import {
  gradeAttemptQuestions,
  isReviewVisible,
  normalizeQuestionType,
  sanitizeQuestionForTaking,
} from "./quizGrading.service.js";

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildOptionOrder(question, shuffleOptions) {
  const qType = normalizeQuestionType(question.questionType);
  const options = [...(question.options || [])].sort(
    (a, b) => a.orderIndex - b.orderIndex
  );

  if (qType === "MATCHING") {
    const choices = options.map((o) => o.matchText).filter(Boolean);
    return { matchChoices: shuffleArray(choices) };
  }

  if (qType === "MCQ_SINGLE" || qType === "MCQ_MULTI" || qType === "TRUE_FALSE") {
    const ids = options.map((o) => o.id);
    return shuffleOptions && qType !== "TRUE_FALSE" ? shuffleArray(ids) : ids;
  }

  return null;
}

function formatSavedAnswerMap(answers = []) {
  const map = {};
  for (const ans of answers) {
    map[ans.questionId] = {
      questionId: ans.questionId,
      selectedOptionId: ans.selectedOptionId ?? null,
      answerText: ans.answerText ?? null,
      answerJson: ans.answerJson ?? null,
      updatedAt: ans.updatedAt,
    };
  }
  return map;
}

async function loadAttemptWithQuestions(attemptId, db = prisma) {
  return db.quizAttempt.findUnique({
    where: { id: attemptId },
    include: {
      quiz: true,
      attemptQuestions: {
        orderBy: { orderIndex: "asc" },
        include: {
          question: {
            include: {
              options: { orderBy: { orderIndex: "asc" } },
            },
          },
        },
      },
      answers: true,
    },
  });
}

async function verifyAttemptOwnerOrStaff(attemptId, requester, { allowStaff = false } = {}, db = prisma) {
  const parsedId = Number(attemptId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new AppError("Invalid attempt ID", 400);
  }

  const attempt = await loadAttemptWithQuestions(parsedId, db);
  if (!attempt) {
    throw new AppError("Quiz attempt not found", 404);
  }

  if (attempt.studentId === requester.id) {
    return attempt;
  }

  if (allowStaff && (requester.role === "ADMIN" || requester.role === "DOCTOR")) {
    await verifyCourseAccess(attempt.quiz.courseId, requester, db);
    return attempt;
  }

  throw new AppError("You are not authorized to access this quiz attempt", 403);
}

/**
 * Finalizes and grades an IN_PROGRESS attempt inside a transaction.
 */
export async function finalizeAndGradeAttempt(
  attempt,
  tx,
  { incomingAnswers = null, isExpired = false } = {}
) {
  const now = new Date();
  const effectiveSubmittedAt = isExpired
    ? new Date(Math.min(now.getTime(), new Date(attempt.expiresAt).getTime()))
    : now;

  // Merge incoming answers (if provided at submit) with previously autosaved answers
  const answerByQuestionId = new Map();
  for (const existing of attempt.answers || []) {
    answerByQuestionId.set(existing.questionId, existing);
  }
  if (Array.isArray(incomingAnswers)) {
    for (const ans of incomingAnswers) {
      const qId = Number(ans?.questionId);
      if (Number.isInteger(qId) && qId > 0) {
        answerByQuestionId.set(qId, {
          ...(answerByQuestionId.get(qId) || {}),
          ...ans,
          questionId: qId,
        });
      }
    }
  }

  const grading = gradeAttemptQuestions(
    attempt.attemptQuestions,
    Array.from(answerByQuestionId.values())
  );

  for (const item of grading.gradedAnswers) {
    await tx.studentAnswer.upsert({
      where: {
        attemptId_questionId: {
          attemptId: attempt.id,
          questionId: item.questionId,
        },
      },
      create: {
        attemptId: attempt.id,
        questionId: item.questionId,
        selectedOptionId: item.selectedOptionId,
        answerText: item.answerText,
        answerJson: item.answerJson ?? undefined,
        isCorrect: item.isCorrect,
        awardedMarks: item.awardedMarks,
      },
      update: {
        selectedOptionId: item.selectedOptionId,
        answerText: item.answerText,
        answerJson: item.answerJson ?? null,
        isCorrect: item.isCorrect,
        awardedMarks: item.awardedMarks,
      },
    });
  }

  const finalStatus = grading.hasManualQuestions
    ? "PENDING_GRADING"
    : isExpired
      ? "EXPIRED"
      : "GRADED";

  const isReleased =
    attempt.quiz.showScoreWhen === "IMMEDIATE" ||
    attempt.quiz.showScoreWhen === "AFTER_SUBMIT";

  const timeTakenSeconds = Math.max(
    0,
    Math.round(
      (effectiveSubmittedAt.getTime() - new Date(attempt.startedAt).getTime()) /
        1000
    )
  );

  const updatedAttempt = await tx.quizAttempt.update({
    where: { id: attempt.id },
    data: {
      score: grading.score,
      maxScore: grading.maxScore,
      percentage: grading.percentage,
      submittedAt: effectiveSubmittedAt,
      timeTakenSeconds,
      status: finalStatus,
      isReleased,
    },
  });

  return { updatedAttempt, grading };
}

function formatAttemptTakingResponse(attempt, now = new Date()) {
  const remainingSeconds = Math.max(
    0,
    Math.floor((new Date(attempt.expiresAt).getTime() - now.getTime()) / 1000)
  );

  return {
    attemptId: attempt.id,
    quizId: attempt.quizId,
    courseId: attempt.quiz.courseId,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    isPreview: attempt.isPreview,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    remainingSeconds,
    maxScore: attempt.maxScore,
    currentQuestionIndex: attempt.currentQuestionIndex,
    quizSettings: {
      title: attempt.quiz.title,
      description: attempt.quiz.description,
      instructions: attempt.quiz.instructions,
      durationMinutes: attempt.quiz.durationMinutes,
      allowBackNavigation: attempt.quiz.allowBackNavigation,
      questionsPerPage: attempt.quiz.questionsPerPage,
      passingGrade: attempt.quiz.passingGrade,
      maxAttempts: attempt.quiz.maxAttempts,
    },
    questions: attempt.attemptQuestions.map(sanitizeQuestionForTaking),
    answers: formatSavedAnswerMap(attempt.answers),
  };
}

export async function startAttempt(
  { quizId, requester, isPreview = false },
  db = prisma
) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: {
      quizQuestions: {
        orderBy: { orderIndex: "asc" },
        include: {
          question: {
            include: {
              options: { orderBy: { orderIndex: "asc" } },
            },
          },
        },
      },
    },
  });

  if (!quiz) {
    throw new AppError("Quiz not found", 404);
  }

  await verifyCourseAccess(quiz.courseId, requester, db);

  const previewMode = Boolean(isPreview);
  if (previewMode && requester.role !== "DOCTOR" && requester.role !== "ADMIN") {
    throw new AppError("Only doctors or admins can preview quizzes", 403);
  }

  const now = new Date();
  if (!previewMode) {
    if (quiz.status !== "PUBLISHED") {
      throw new AppError("This quiz is not currently published", 400);
    }
    if (now < new Date(quiz.startDate) || now > new Date(quiz.endDate)) {
      throw new AppError("This quiz is outside its availability window", 400);
    }
  }

  if (quiz.quizQuestions.length === 0) {
    throw new AppError("This quiz does not have any questions yet", 400);
  }

  const attemptId = await db.$transaction(async (tx) => {
    const existingAttempts = await tx.quizAttempt.findMany({
      where: {
        quizId: parsedQuizId,
        studentId: requester.id,
        ...(previewMode ? {} : { isPreview: false }),
      },
      orderBy: { attemptNumber: "asc" },
      include: {
        quiz: true,
        attemptQuestions: {
          orderBy: { orderIndex: "asc" },
          include: {
            question: { include: { options: { orderBy: { orderIndex: "asc" } } } },
          },
        },
        answers: true,
      },
    });

    if (!previewMode) {
      const inProgress = existingAttempts.find((a) => a.status === "IN_PROGRESS");
      if (inProgress) {
        if (now <= new Date(inProgress.expiresAt)) {
          return inProgress.id;
        }
        await finalizeAndGradeAttempt(inProgress, tx, { isExpired: true });
      }

      const refreshedAttempts = await tx.quizAttempt.findMany({
        where: {
          quizId: parsedQuizId,
          studentId: requester.id,
          isPreview: false,
        },
        select: { status: true, attemptNumber: true },
      });

      const completedCount = refreshedAttempts.filter(
        (a) => a.status !== "IN_PROGRESS"
      ).length;

      if (quiz.maxAttempts > 0 && completedCount >= quiz.maxAttempts) {
        throw new AppError(
          `Maximum allowed attempts (${quiz.maxAttempts}) reached for this quiz`,
          409
        );
      }
    }

    // Resolve fixed & random bank questions without duplicate questionIds
    const chosenQuestionIds = new Set();
    const resolvedItems = [];

    for (const slot of quiz.quizQuestions) {
      if (!slot.isRandom && slot.question) {
        if (!chosenQuestionIds.has(slot.question.id)) {
          chosenQuestionIds.add(slot.question.id);
          resolvedItems.push({
            question: slot.question,
            marks: slot.marks,
          });
        }
      }
    }

    for (const slot of quiz.quizQuestions) {
      if (slot.isRandom && slot.randomCategoryId) {
        const pool = await tx.question.findMany({
          where: {
            courseId: quiz.courseId,
            categoryId: slot.randomCategoryId,
            id: { notIn: Array.from(chosenQuestionIds) },
          },
          include: { options: { orderBy: { orderIndex: "asc" } } },
        });

        const needed = Math.max(1, Number(slot.randomCount) || 1);
        if (pool.length < needed) {
          throw new AppError(
            "Not enough unique questions in the random category pool to start this quiz",
            400
          );
        }

        const picked = shuffleArray(pool).slice(0, needed);
        for (const q of picked) {
          chosenQuestionIds.add(q.id);
          resolvedItems.push({
            question: q,
            marks: slot.marks,
          });
        }
      }
    }

    if (resolvedItems.length === 0) {
      throw new AppError("No questions resolved for this quiz", 400);
    }

    const orderedQuestions = quiz.shuffleQuestions
      ? shuffleArray(resolvedItems)
      : resolvedItems;

    const maxScore =
      Math.round(
        orderedQuestions.reduce((sum, item) => sum + Number(item.marks || 0), 0) *
          100
      ) / 100;

    const durationMs = quiz.durationMinutes * 60 * 1000;
    const rawDeadline = now.getTime() + durationMs;
    const cappedDeadline = previewMode
      ? rawDeadline
      : Math.min(rawDeadline, new Date(quiz.endDate).getTime());

    const maxAttemptRow = await tx.quizAttempt.findFirst({
      where: { quizId: parsedQuizId, studentId: requester.id },
      orderBy: { attemptNumber: "desc" },
      select: { attemptNumber: true },
    });
    const nextAttemptNumber = (maxAttemptRow?.attemptNumber || 0) + 1;

    const attempt = await tx.quizAttempt.create({
      data: {
        quizId: parsedQuizId,
        studentId: requester.id,
        attemptNumber: nextAttemptNumber,
        startedAt: now,
        expiresAt: new Date(cappedDeadline),
        maxScore,
        status: "IN_PROGRESS",
        isPreview: previewMode,
      },
    });

    await tx.attemptQuestion.createMany({
      data: orderedQuestions.map((item, idx) => ({
        attemptId: attempt.id,
        questionId: item.question.id,
        orderIndex: idx,
        marks: item.marks,
        optionOrder: buildOptionOrder(item.question, quiz.shuffleOptions) ?? undefined,
      })),
    });

    return attempt.id;
  });

  const fullAttempt = await loadAttemptWithQuestions(attemptId, db);
  return formatAttemptTakingResponse(fullAttempt, now);
}

export async function getAttemptState({ attemptId, requester }, db = prisma) {
  let attempt = await verifyAttemptOwnerOrStaff(
    attemptId,
    requester,
    { allowStaff: true },
    db
  );

  const now = new Date();
  if (attempt.status === "IN_PROGRESS" && now > new Date(attempt.expiresAt)) {
    await db.$transaction(async (tx) => {
      const fresh = await loadAttemptWithQuestions(attempt.id, tx);
      if (fresh && fresh.status === "IN_PROGRESS") {
        await finalizeAndGradeAttempt(fresh, tx, { isExpired: true });
      }
    });
    attempt = await loadAttemptWithQuestions(attempt.id, db);
  }

  if (attempt.status !== "IN_PROGRESS") {
    const canShowScore =
      requester.role === "DOCTOR" ||
      requester.role === "ADMIN" ||
      attempt.isPreview ||
      isReviewVisible(attempt.quiz.showScoreWhen, attempt.quiz, attempt, now);

    return {
      attemptId: attempt.id,
      quizId: attempt.quizId,
      courseId: attempt.quiz.courseId,
      status: attempt.status,
      expired: attempt.status === "EXPIRED",
      submittedAt: attempt.submittedAt,
      score: canShowScore ? attempt.score : null,
      maxScore: attempt.maxScore,
      percentage: canShowScore ? attempt.percentage : null,
      canViewReview: canShowScore,
    };
  }

  return formatAttemptTakingResponse(attempt, now);
}

export async function autosaveAttempt(
  { attemptId, payload, requester },
  db = prisma
) {
  const attempt = await verifyAttemptOwnerOrStaff(attemptId, requester, {}, db);

  if (attempt.status !== "IN_PROGRESS") {
    throw new AppError("This quiz attempt has already been submitted", 409);
  }

  const now = new Date();
  // Allow 5s grace for network latency, otherwise auto-expire and finalize
  if (now.getTime() > new Date(attempt.expiresAt).getTime() + 5000) {
    await db.$transaction(async (tx) => {
      const fresh = await loadAttemptWithQuestions(attempt.id, tx);
      if (fresh && fresh.status === "IN_PROGRESS") {
        await finalizeAndGradeAttempt(fresh, tx, { isExpired: true });
      }
    });
    throw new AppError(
      "Quiz timer has expired; your attempt was automatically submitted",
      409
    );
  }

  const validQuestionIds = new Set(
    attempt.attemptQuestions.map((aq) => aq.questionId)
  );
  const incomingAnswers = Array.isArray(payload?.answers)
    ? payload.answers
    : payload?.answer
      ? [payload.answer]
      : [];
  const incomingFlags = Array.isArray(payload?.flags)
    ? payload.flags
    : payload?.flag
      ? [payload.flag]
      : [];

  await db.$transaction(async (tx) => {
    for (const ans of incomingAnswers) {
      const qId = Number(ans?.questionId);
      if (!validQuestionIds.has(qId)) continue;

      const selectedOptionId =
        ans.selectedOptionId !== undefined && ans.selectedOptionId !== null
          ? Number(ans.selectedOptionId)
          : null;
      const answerText =
        ans.answerText !== undefined && ans.answerText !== null
          ? String(ans.answerText)
          : null;

      let answerJson = null;
      if (ans.answerJson && typeof ans.answerJson === "object") {
        answerJson = ans.answerJson;
      } else if (Array.isArray(ans.selectedOptionIds)) {
        answerJson = { selectedOptionIds: ans.selectedOptionIds.map(Number) };
      } else if (ans.matches && typeof ans.matches === "object") {
        answerJson = { matches: ans.matches };
      } else if (Array.isArray(ans.blanks)) {
        answerJson = { blanks: ans.blanks };
      }

      await tx.studentAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId: attempt.id,
            questionId: qId,
          },
        },
        create: {
          attemptId: attempt.id,
          questionId: qId,
          selectedOptionId,
          answerText,
          answerJson: answerJson ?? undefined,
          awardedMarks: 0,
          isCorrect: null,
        },
        update: {
          selectedOptionId,
          answerText,
          answerJson,
        },
      });
    }

    for (const flg of incomingFlags) {
      const qId = Number(flg?.questionId);
      if (!validQuestionIds.has(qId)) continue;
      await tx.attemptQuestion.updateMany({
        where: { attemptId: attempt.id, questionId: qId },
        data: { isFlagged: Boolean(flg.isFlagged) },
      });
    }

    if (payload?.currentQuestionIndex !== undefined) {
      const idx = Math.max(0, Number(payload.currentQuestionIndex) || 0);
      await tx.quizAttempt.update({
        where: { id: attempt.id },
        data: { currentQuestionIndex: idx },
      });
    }
  });

  return {
    saved: true,
    savedAt: now.toISOString(),
    remainingSeconds: Math.max(
      0,
      Math.floor((new Date(attempt.expiresAt).getTime() - now.getTime()) / 1000)
    ),
  };
}

export async function submitAttempt(
  { attemptId, payload, requester },
  db = prisma
) {
  const attempt = await verifyAttemptOwnerOrStaff(attemptId, requester, {}, db);

  if (attempt.status !== "IN_PROGRESS") {
    throw new AppError("This quiz attempt has already been submitted", 409);
  }

  const now = new Date();
  const isExpired = now.getTime() > new Date(attempt.expiresAt).getTime() + 5000;
  const incomingAnswers = Array.isArray(payload?.answers) ? payload.answers : null;

  const { updatedAttempt, grading } = await db.$transaction(async (tx) => {
    const fresh = await loadAttemptWithQuestions(attempt.id, tx);
    if (!fresh || fresh.status !== "IN_PROGRESS") {
      throw new AppError("This quiz attempt has already been submitted", 409);
    }
    return finalizeAndGradeAttempt(fresh, tx, {
      incomingAnswers,
      isExpired,
    });
  });

  const canShowScore =
    attempt.isPreview ||
    requester.role === "DOCTOR" ||
    requester.role === "ADMIN" ||
    isReviewVisible(attempt.quiz.showScoreWhen, attempt.quiz, updatedAttempt, now);

  return {
    attemptId: updatedAttempt.id,
    quizId: updatedAttempt.quizId,
    status: updatedAttempt.status,
    isPreview: updatedAttempt.isPreview,
    submittedAt: updatedAttempt.submittedAt,
    timeTakenSeconds: updatedAttempt.timeTakenSeconds,
    maxScore: updatedAttempt.maxScore,
    totalQuestions: grading.totalQuestions,
    hasManualQuestions: grading.hasManualQuestions,
    score: canShowScore ? updatedAttempt.score : null,
    percentage: canShowScore ? updatedAttempt.percentage : null,
    correctCount: canShowScore ? grading.correctCount : null,
    canShowScore,
    passed:
      canShowScore && attempt.quiz.passingGrade !== null
        ? Number(updatedAttempt.score) >= Number(attempt.quiz.passingGrade)
        : null,
  };
}

export async function getAttemptReview({ attemptId, requester }, db = prisma) {
  let attempt = await verifyAttemptOwnerOrStaff(
    attemptId,
    requester,
    { allowStaff: true },
    db
  );

  const now = new Date();
  if (attempt.status === "IN_PROGRESS") {
    if (now > new Date(attempt.expiresAt)) {
      await db.$transaction(async (tx) => {
        const fresh = await loadAttemptWithQuestions(attempt.id, tx);
        if (fresh && fresh.status === "IN_PROGRESS") {
          await finalizeAndGradeAttempt(fresh, tx, { isExpired: true });
        }
      });
      attempt = await loadAttemptWithQuestions(attempt.id, db);
    } else {
      throw new AppError("Cannot review an attempt before it is submitted", 400);
    }
  }

  const isStaff =
    requester.role === "DOCTOR" ||
    requester.role === "ADMIN" ||
    attempt.isPreview;

  const canShowScore =
    isStaff ||
    isReviewVisible(attempt.quiz.showScoreWhen, attempt.quiz, attempt, now);
  const canShowAnswers =
    isStaff ||
    isReviewVisible(
      attempt.quiz.showCorrectAnswersWhen,
      attempt.quiz,
      attempt,
      now
    );
  const canShowFeedback =
    isStaff ||
    isReviewVisible(attempt.quiz.showFeedbackWhen, attempt.quiz, attempt, now);

  const answerByQ = new Map(attempt.answers.map((a) => [a.questionId, a]));

  const questions = attempt.attemptQuestions.map((aq) => {
    const q = aq.question;
    const qType = normalizeQuestionType(q.questionType);
    const ans = answerByQ.get(q.id) || null;

    const options = (q.options || []).map((opt) => ({
      id: opt.id,
      optionText: opt.optionText,
      ...(canShowAnswers ? { isCorrect: opt.isCorrect, matchText: opt.matchText } : {}),
      ...(canShowFeedback && opt.feedback ? { feedback: opt.feedback } : {}),
    }));

    let correctSummary = null;
    if (canShowAnswers) {
      if (qType === "NUMERICAL") {
        correctSummary = {
          correctValue: q.config?.correctValue,
          tolerance: q.config?.tolerance ?? 0,
          unit: q.config?.unit ?? null,
        };
      } else if (qType === "FILL_BLANK") {
        correctSummary = {
          blanks: q.config?.blanks || [],
        };
      } else if (qType === "SHORT_ANSWER") {
        correctSummary = {
          acceptedAnswers: options.filter((o) => o.isCorrect).map((o) => o.optionText),
        };
      }
    }

    return {
      questionId: q.id,
      title: q.title,
      questionText: q.questionText,
      questionType: qType,
      marks: aq.marks,
      orderIndex: aq.orderIndex,
      attachmentUrl: q.attachmentUrl,
      attachmentName: q.attachmentName,
      options,
      studentAnswer: ans
        ? {
            selectedOptionId: ans.selectedOptionId,
            answerText: ans.answerText,
            answerJson: ans.answerJson,
            ...(canShowScore
              ? {
                  awardedMarks: ans.awardedMarks,
                  isCorrect: ans.isCorrect,
                }
              : {}),
            ...(canShowFeedback && ans.graderFeedback
              ? { graderFeedback: ans.graderFeedback }
              : {}),
          }
        : null,
      ...(canShowFeedback && q.generalFeedback
        ? { generalFeedback: q.generalFeedback }
        : {}),
      ...(correctSummary ? { correctSummary } : {}),
    };
  });

  const studentInfo = await db.user.findUnique({
    where: { id: attempt.studentId },
    select: { id: true, fullName: true, email: true, studentNumber: true },
  });

  return {
    attemptId: attempt.id,
    quizId: attempt.quizId,
    courseId: attempt.quiz.courseId,
    quizTitle: attempt.quiz.title,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    isPreview: attempt.isPreview,
    isReleased: attempt.isReleased,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    timeTakenSeconds: attempt.timeTakenSeconds,
    maxScore: attempt.maxScore,
    passingGrade: attempt.quiz.passingGrade,
    student: studentInfo,
    visibility: {
      canShowScore,
      canShowAnswers,
      canShowFeedback,
    },
    score: canShowScore ? attempt.score : null,
    percentage: canShowScore ? attempt.percentage : null,
    passed:
      canShowScore && attempt.quiz.passingGrade !== null
        ? Number(attempt.score) >= Number(attempt.quiz.passingGrade)
        : null,
    questions,
  };
}

export default {
  startAttempt,
  getAttemptState,
  autosaveAttempt,
  submitAttempt,
  getAttemptReview,
  finalizeAndGradeAttempt,
};
