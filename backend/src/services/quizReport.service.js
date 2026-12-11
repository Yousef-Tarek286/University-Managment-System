import prisma from "../config/prisma.js";
import AppError from "../utils/AppError.js";
import { assertStaffCourseAccess, verifyCourseAccess } from "./quizAccess.helper.js";
import {
  computeAggregatedAttemptGrade,
  gradeAttemptQuestions,
} from "./quizGrading.service.js";

function csvEscape(val) {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function getQuizAttemptsReport(
  { quizId, studentQuery, status, page = 1, limit = 25, requester },
  db = prisma
) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    select: {
      id: true,
      title: true,
      courseId: true,
      totalMarks: true,
      passingGrade: true,
      gradingMethod: true,
    },
  });
  if (!quiz) throw new AppError("Quiz not found", 404);

  await assertStaffCourseAccess(quiz.courseId, requester, db);

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
  const skip = (safePage - 1) * safeLimit;

  const where = {
    quizId: parsedQuizId,
    isPreview: false,
  };

  if (status && status !== "ALL") {
    where.status = String(status).trim().toUpperCase();
  }

  if (typeof studentQuery === "string" && studentQuery.trim()) {
    const q = studentQuery.trim();
    where.student = {
      OR: [
        { fullName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { studentNumber: { contains: q, mode: "insensitive" } },
      ],
    };
  }

  const [total, attempts] = await Promise.all([
    db.quizAttempt.count({ where }),
    db.quizAttempt.findMany({
      where,
      skip,
      take: safeLimit,
      orderBy: [{ submittedAt: "desc" }, { startedAt: "desc" }],
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            email: true,
            studentNumber: true,
          },
        },
        _count: {
          select: {
            answers: true,
            attemptQuestions: true,
          },
        },
      },
    }),
  ]);

  return {
    quiz,
    items: attempts.map((a) => ({
      id: a.id,
      attemptNumber: a.attemptNumber,
      student: a.student,
      status: a.status,
      score: a.score,
      maxScore: a.maxScore,
      percentage: a.percentage,
      isReleased: a.isReleased,
      startedAt: a.startedAt,
      submittedAt: a.submittedAt,
      timeTakenSeconds: a.timeTakenSeconds,
      answeredCount: a._count.answers,
      totalQuestions: a._count.attemptQuestions,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function gradeAttemptManually(
  { attemptId, grades, release = true, requester },
  db = prisma
) {
  const parsedAttemptId = Number(attemptId);
  if (!Number.isInteger(parsedAttemptId) || parsedAttemptId <= 0) {
    throw new AppError("Invalid attempt ID", 400);
  }
  if (!Array.isArray(grades) || grades.length === 0) {
    throw new AppError("grades must be a non-empty array", 400);
  }

  const attempt = await db.quizAttempt.findUnique({
    where: { id: parsedAttemptId },
    include: {
      quiz: true,
      attemptQuestions: { include: { question: true } },
      answers: true,
    },
  });
  if (!attempt) throw new AppError("Quiz attempt not found", 404);

  await assertStaffCourseAccess(attempt.quiz.courseId, requester, db);

  if (attempt.status === "IN_PROGRESS") {
    throw new AppError("Cannot grade an in-progress attempt", 400);
  }

  const aqByQId = new Map(attempt.attemptQuestions.map((aq) => [aq.questionId, aq]));
  const now = new Date();

  await db.$transaction(async (tx) => {
    for (const item of grades) {
      const qId = Number(item.questionId);
      const aq = aqByQId.get(qId);
      if (!aq) {
        throw new AppError(`Question ${qId} is not part of this attempt`, 400);
      }

      const awardedMarks = Number(item.awardedMarks);
      if (!Number.isFinite(awardedMarks) || awardedMarks < 0 || awardedMarks > aq.marks) {
        throw new AppError(
          `Awarded marks for question ${qId} must be between 0 and ${aq.marks}`,
          400
        );
      }

      const feedback =
        typeof item.graderFeedback === "string" && item.graderFeedback.trim()
          ? item.graderFeedback.trim()
          : null;

      await tx.studentAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId: parsedAttemptId,
            questionId: qId,
          },
        },
        create: {
          attemptId: parsedAttemptId,
          questionId: qId,
          awardedMarks,
          isCorrect: awardedMarks >= aq.marks,
          graderFeedback: feedback,
          gradedById: requester.id,
          gradedAt: now,
        },
        update: {
          awardedMarks,
          isCorrect: awardedMarks >= aq.marks,
          graderFeedback: feedback,
          gradedById: requester.id,
          gradedAt: now,
        },
      });
    }

    const updatedAnswers = await tx.studentAnswer.findMany({
      where: { attemptId: parsedAttemptId },
    });

    const answerByQId = new Map(updatedAnswers.map((a) => [a.questionId, a]));

    let totalScore = 0;
    let hasPendingEssay = false;

    for (const aq of attempt.attemptQuestions) {
      const ans = answerByQId.get(aq.questionId);
      totalScore += Number(ans?.awardedMarks ?? 0);
      if (aq.question.questionType === "ESSAY" && !ans?.gradedAt) {
        hasPendingEssay = true;
      }
    }

    totalScore = Math.round(totalScore * 100) / 100;
    const maxScore = attempt.maxScore || 0;
    const percentage =
      maxScore > 0 ? Math.round((totalScore / maxScore) * 1000) / 10 : 0;

    await tx.quizAttempt.update({
      where: { id: parsedAttemptId },
      data: {
        score: totalScore,
        percentage,
        status: hasPendingEssay ? "PENDING_GRADING" : "GRADED",
        isReleased: release ? true : attempt.isReleased,
      },
    });
  });

  return db.quizAttempt.findUnique({
    where: { id: parsedAttemptId },
    include: {
      student: { select: { id: true, fullName: true, email: true } },
      answers: true,
    },
  });
}

export async function releaseQuizResults(
  { quizId, attemptId, isReleased = true, requester },
  db = prisma
) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    select: { id: true, courseId: true },
  });
  if (!quiz) throw new AppError("Quiz not found", 404);

  await assertStaffCourseAccess(quiz.courseId, requester, db);

  const where = { quizId: parsedQuizId, isPreview: false };
  if (attemptId) where.id = Number(attemptId);

  const result = await db.quizAttempt.updateMany({
    where,
    data: { isReleased: Boolean(isReleased) },
  });

  return { updatedCount: result.count, isReleased: Boolean(isReleased) };
}

export async function regradeQuizAttempts({ quizId, requester }, db = prisma) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    include: { quizQuestions: true },
  });
  if (!quiz) throw new AppError("Quiz not found", 404);

  await assertStaffCourseAccess(quiz.courseId, requester, db);

  const quizMarksByQId = new Map(
    quiz.quizQuestions
      .filter((qq) => qq.questionId)
      .map((qq) => [qq.questionId, qq.marks])
  );

  const attempts = await db.quizAttempt.findMany({
    where: {
      quizId: parsedQuizId,
      isPreview: false,
      status: { not: "IN_PROGRESS" },
    },
    include: {
      attemptQuestions: {
        include: {
          question: { include: { options: { orderBy: { orderIndex: "asc" } } } },
        },
      },
      answers: true,
    },
  });

  let regradedCount = 0;

  await db.$transaction(async (tx) => {
    for (const attempt of attempts) {
      // Sync updated per-quiz marks if fixed question marks changed
      const syncedAttemptQuestions = [];
      for (const aq of attempt.attemptQuestions) {
        const updatedMarks = quizMarksByQId.has(aq.questionId)
          ? quizMarksByQId.get(aq.questionId)
          : aq.marks;
        if (updatedMarks !== aq.marks) {
          await tx.attemptQuestion.update({
            where: { id: aq.id },
            data: { marks: updatedMarks },
          });
        }
        syncedAttemptQuestions.push({ ...aq, marks: updatedMarks });
      }

      const grading = gradeAttemptQuestions(syncedAttemptQuestions, attempt.answers);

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
            isCorrect: item.isCorrect,
            awardedMarks: item.awardedMarks,
          },
        });
      }

      await tx.quizAttempt.update({
        where: { id: attempt.id },
        data: {
          score: grading.score,
          maxScore: grading.maxScore,
          percentage: grading.percentage,
          status: grading.hasManualQuestions ? "PENDING_GRADING" : "GRADED",
        },
      });
      regradedCount += 1;
    }
  });

  return { regradedCount };
}

export async function getQuizAnalytics({ quizId, requester }, db = prisma) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    select: {
      id: true,
      title: true,
      courseId: true,
      totalMarks: true,
      passingGrade: true,
      gradingMethod: true,
    },
  });
  if (!quiz) throw new AppError("Quiz not found", 404);

  await assertStaffCourseAccess(quiz.courseId, requester, db);

  const attempts = await db.quizAttempt.findMany({
    where: { quizId: parsedQuizId, isPreview: false },
    include: {
      student: { select: { id: true, fullName: true } },
      attemptQuestions: {
        include: {
          question: { select: { id: true, questionText: true, questionType: true } },
        },
      },
      answers: true,
    },
  });

  const completed = attempts.filter((a) => a.status !== "IN_PROGRESS");
  const graded = completed.filter((a) => a.score !== null);

  const scores = graded.map((a) => Number(a.score));
  const percentages = graded.map((a) => Number(a.percentage || 0));
  const durations = completed
    .map((a) => a.timeTakenSeconds)
    .filter((s) => typeof s === "number");

  const avgScore =
    scores.length > 0
      ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
      : 0;
  const avgPercentage =
    percentages.length > 0
      ? Math.round((percentages.reduce((a, b) => a + b, 0) / percentages.length) * 10) /
        10
      : 0;
  const highestScore = scores.length > 0 ? Math.max(...scores) : 0;
  const lowestScore = scores.length > 0 ? Math.min(...scores) : 0;
  const avgTimeSeconds =
    durations.length > 0
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
      : 0;

  const passedCount =
    quiz.passingGrade !== null
      ? graded.filter((a) => Number(a.score) >= Number(quiz.passingGrade)).length
      : null;

  // Question-level breakdown
  const qStatsMap = new Map();
  for (const attempt of completed) {
    const answerMap = new Map(attempt.answers.map((ans) => [ans.questionId, ans]));
    for (const aq of attempt.attemptQuestions) {
      if (!qStatsMap.has(aq.questionId)) {
        qStatsMap.set(aq.questionId, {
          questionId: aq.questionId,
          questionText: aq.question.questionText,
          questionType: aq.question.questionType,
          maxMarks: aq.marks,
          appearances: 0,
          answeredCount: 0,
          unansweredCount: 0,
          correctCount: 0,
          totalAwardedMarks: 0,
        });
      }
      const stat = qStatsMap.get(aq.questionId);
      stat.appearances += 1;

      const ans = answerMap.get(aq.questionId);
      const hasContent =
        ans &&
        (ans.selectedOptionId !== null ||
          (ans.answerText !== null && ans.answerText !== "") ||
          ans.answerJson !== null);

      if (hasContent) {
        stat.answeredCount += 1;
      } else {
        stat.unansweredCount += 1;
      }

      if (ans?.isCorrect === true) stat.correctCount += 1;
      stat.totalAwardedMarks += Number(ans?.awardedMarks ?? 0);
    }
  }

  const questionAnalytics = Array.from(qStatsMap.values()).map((stat) => ({
    ...stat,
    averageMarks:
      stat.appearances > 0
        ? Math.round((stat.totalAwardedMarks / stat.appearances) * 100) / 100
        : 0,
    correctRate:
      stat.appearances > 0
        ? Math.round((stat.correctCount / stat.appearances) * 1000) / 10
        : 0,
    unansweredRate:
      stat.appearances > 0
        ? Math.round((stat.unansweredCount / stat.appearances) * 1000) / 10
        : 0,
  }));

  // Per-student aggregated grades per quiz.gradingMethod
  const byStudent = new Map();
  for (const a of attempts) {
    if (!byStudent.has(a.studentId)) {
      byStudent.set(a.studentId, { student: a.student, attempts: [] });
    }
    byStudent.get(a.studentId).attempts.push(a);
  }
  const studentSummary = Array.from(byStudent.values()).map((entry) => ({
    student: entry.student,
    attemptCount: entry.attempts.length,
    finalScore: computeAggregatedAttemptGrade(entry.attempts, quiz.gradingMethod),
  }));

  return {
    quiz,
    summary: {
      totalAttempts: attempts.length,
      completedAttempts: completed.length,
      inProgressAttempts: attempts.filter((a) => a.status === "IN_PROGRESS").length,
      pendingGradingAttempts: attempts.filter((a) => a.status === "PENDING_GRADING")
        .length,
      uniqueStudents: byStudent.size,
      avgScore,
      avgPercentage,
      highestScore,
      lowestScore,
      avgTimeSeconds,
      passedCount,
    },
    questionAnalytics,
    studentSummary,
  };
}

export async function exportQuizResultsCsv({ quizId, requester }, db = prisma) {
  const parsedQuizId = Number(quizId);
  if (!Number.isInteger(parsedQuizId) || parsedQuizId <= 0) {
    throw new AppError("Invalid quiz ID", 400);
  }

  const quiz = await db.quiz.findUnique({
    where: { id: parsedQuizId },
    select: { id: true, title: true, courseId: true },
  });
  if (!quiz) throw new AppError("Quiz not found", 404);

  await assertStaffCourseAccess(quiz.courseId, requester, db);

  const attempts = await db.quizAttempt.findMany({
    where: { quizId: parsedQuizId, isPreview: false },
    orderBy: [{ student: { fullName: "asc" } }, { attemptNumber: "asc" }],
    include: {
      student: {
        select: { fullName: true, email: true, studentNumber: true },
      },
    },
  });

  const headers = [
    "Attempt ID",
    "Student Name",
    "Student Number",
    "Email",
    "Attempt #",
    "Status",
    "Score",
    "Max Score",
    "Percentage",
    "Time Taken (sec)",
    "Started At",
    "Submitted At",
  ];

  const rows = attempts.map((a) =>
    [
      a.id,
      a.student.fullName,
      a.student.studentNumber || "",
      a.student.email,
      a.attemptNumber,
      a.status,
      a.score ?? "",
      a.maxScore,
      a.percentage !== null ? `${a.percentage}%` : "",
      a.timeTakenSeconds ?? "",
      a.startedAt.toISOString(),
      a.submittedAt ? a.submittedAt.toISOString() : "",
    ]
      .map(csvEscape)
      .join(",")
  );

  const safeTitle = quiz.title.replace(/[^a-zA-Z0-9_-]/g, "_");
  return {
    filename: `${safeTitle}_results.csv`,
    csv: [headers.join(","), ...rows].join("\n"),
  };
}

export async function getCourseQuizGrades({ courseId, requester }, db = prisma) {
  const course = await verifyCourseAccess(courseId, requester, db);

  const quizzes = await db.quiz.findMany({
    where: { courseId: course.id, status: { in: ["PUBLISHED", "CLOSED"] } },
    orderBy: { startDate: "asc" },
    select: {
      id: true,
      title: true,
      totalMarks: true,
      passingGrade: true,
      gradingMethod: true,
      showScoreWhen: true,
      endDate: true,
      status: true,
    },
  });

  const quizIds = quizzes.map((q) => q.id);

  if (requester.role === "STUDENT") {
    const attempts = await db.quizAttempt.findMany({
      where: {
        quizId: { in: quizIds },
        studentId: requester.id,
        isPreview: false,
      },
      orderBy: { attemptNumber: "asc" },
    });

    const items = quizzes.map((q) => {
      const qAttempts = attempts.filter((a) => a.quizId === q.id);
      const visibleAttempts = qAttempts.filter(
        (a) =>
          q.showScoreWhen === "IMMEDIATE" ||
          q.showScoreWhen === "AFTER_SUBMIT" ||
          a.isReleased ||
          (q.showScoreWhen === "AFTER_CLOSE" &&
            (q.status === "CLOSED" || new Date() >= new Date(q.endDate)))
      );
      const finalScore = computeAggregatedAttemptGrade(
        visibleAttempts,
        q.gradingMethod
      );
      const percentage =
        finalScore !== null && q.totalMarks > 0
          ? Math.round((finalScore / q.totalMarks) * 1000) / 10
          : null;
      return {
        quizId: q.id,
        quizTitle: q.title,
        totalMarks: q.totalMarks,
        passingGrade: q.passingGrade,
        gradingMethod: q.gradingMethod,
        attemptsTaken: qAttempts.filter((a) => a.status !== "IN_PROGRESS").length,
        finalScore,
        percentage,
      };
    });

    return { courseId: course.id, items };
  }

  // Staff: return course quiz gradebook across all enrolled students
  const enrollments = await db.enrollment.findMany({
    where: { courseId: course.id, status: "ENROLLED" },
    include: {
      student: {
        select: { id: true, fullName: true, email: true, studentNumber: true },
      },
    },
    orderBy: { student: { fullName: "asc" } },
  });

  const attempts = await db.quizAttempt.findMany({
    where: { quizId: { in: quizIds }, isPreview: false },
    orderBy: { attemptNumber: "asc" },
  });

  const rows = enrollments.map((enr) => {
    const studentAttempts = attempts.filter((a) => a.studentId === enr.studentId);
    const quizScores = {};
    let earnedTotal = 0;
    let possibleTotal = 0;

    for (const q of quizzes) {
      const qa = studentAttempts.filter((a) => a.quizId === q.id);
      const finalScore = computeAggregatedAttemptGrade(qa, q.gradingMethod);
      quizScores[q.id] = finalScore;
      if (finalScore !== null) {
        earnedTotal += finalScore;
        possibleTotal += q.totalMarks;
      }
    }

    return {
      student: enr.student,
      quizScores,
      earnedTotal: Math.round(earnedTotal * 100) / 100,
      possibleTotal: Math.round(possibleTotal * 100) / 100,
      averagePercentage:
        possibleTotal > 0
          ? Math.round((earnedTotal / possibleTotal) * 1000) / 10
          : null,
    };
  });

  return { courseId: course.id, quizzes, rows };
}

export default {
  getQuizAttemptsReport,
  gradeAttemptManually,
  releaseQuizResults,
  regradeQuizAttempts,
  getQuizAnalytics,
  exportQuizResultsCsv,
  getCourseQuizGrades,
};
