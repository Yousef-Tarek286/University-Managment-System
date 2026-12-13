// =================================================================
// services/enrollment.service.js — Student Registration, Waitlist & Grades
//
// Implements STU-03, STU-04, Business Rules 5.2, FIFO Waitlist & Grade Overview:
//   - Row-level locking (FOR UPDATE) inside a Prisma transaction
//     prevents concurrent registrations/promotions from exceeding capacity.
//   - Verifies course exists, is ACTIVE, registration is open,
//     student is not already enrolled, and seats are available.
// =================================================================

import prisma from "../config/prisma.js";
import AppError from "../utils/AppError.js";
import {
  computeAggregatedAttemptGrade,
  isReviewVisible,
} from "./quizGrading.service.js";

async function validateCourseSectionRules(tx, studentId, course) {
  const baseCode = course.courseCode.replace(
    /-(SEC|LAB|TUT)[A-Za-z0-9-]*$/i,
    ""
  );
  const studentCourseEnrollments = await tx.enrollment.findMany({
    where: {
      studentId,
      status: { in: ["ENROLLED", "WAITLISTED"] },
      course: {
        OR: [
          { courseCode: baseCode },
          { courseCode: { startsWith: `${baseCode}-` } },
        ],
      },
    },
    select: {
      status: true,
      course: {
        select: {
          id: true,
          courseCode: true,
          sessionType: true,
          sectionNumber: true,
        },
      },
    },
  });

  const targetType = course.sessionType || "Lecture";
  const existingLecture = studentCourseEnrollments.find(
    (e) => (e.course.sessionType || "Lecture") === "Lecture"
  );

  if (targetType === "Lecture" && existingLecture) {
    throw new AppError(
      `You are already ${existingLecture.status.toLowerCase()} in ${baseCode} Lecture #${
        existingLecture.course.sectionNumber || 1
      }. Drop it first to switch sections.`,
      409
    );
  }

  if (targetType === "Lab" || targetType === "Tutorial") {
    const enrolledLecture = studentCourseEnrollments.find(
      (e) =>
        e.status === "ENROLLED" &&
        (e.course.sessionType || "Lecture") === "Lecture"
    )?.course;

    if (!enrolledLecture) {
      throw new AppError(
        `You must enroll in a ${baseCode} Lecture section before enrolling in a ${targetType}.`,
        400
      );
    }

    const lecSec = enrolledLecture.sectionNumber || "1";
    const targetSec = course.sectionNumber || "1";
    if (lecSec !== targetSec) {
      throw new AppError(
        `You are enrolled in ${baseCode} Lecture #${lecSec}, so you can only choose ${targetType} #${lecSec}.`,
        400
      );
    }
  }
}

/**
 * Registers an authenticated, active student in a course.
 */
const registerForCourse = async ({ studentId, courseId }) => {
  const parsedCourseId = Number(courseId);
  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw new AppError("A valid courseId is required", 400);
  }

  return prisma.$transaction(async (tx) => {
    // 1. Lock the Course row so concurrent enrollment requests serialize cleanly
    const lockedCourses = await tx.$queryRaw`
      SELECT id, "courseName", "courseCode", capacity, status, "semesterId", "sessionType", "sectionNumber"
      FROM "Course"
      WHERE id = ${parsedCourseId}
      FOR UPDATE
    `;

    const course = lockedCourses[0];
    if (!course) {
      throw new AppError("Course not found", 404);
    }

    // 2. Archived courses cannot accept new registrations
    if (course.status !== "ACTIVE") {
      throw new AppError(
        "This course is archived and not open for registration",
        400
      );
    }

    // 3. Verify registration period is open for the course's semester
    if (!course.semesterId) {
      throw new AppError("This course is not assigned to an active semester", 400);
    }

    const semester = await tx.semester.findUnique({
      where: { id: course.semesterId },
      select: { id: true, name: true, registrationOpen: true },
    });

    if (!semester || !semester.registrationOpen) {
      throw new AppError("Course registration period is currently closed", 400);
    }

    // 4. Prevent duplicate enrollments
    const existing = await tx.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId,
          courseId: parsedCourseId,
        },
      },
    });

    if (existing) {
      if (existing.status === "ENROLLED") {
        throw new AppError("You are already enrolled in this course", 409);
      }
      if (existing.status === "COMPLETED") {
        throw new AppError("You have already completed this course", 400);
      }
    }

    // 4b. Enforce per-course Lecture uniqueness & matching Lab/Tutorial section
    await validateCourseSectionRules(tx, studentId, course);

    // 5. Enforce maximum capacity
    const currentEnrolledCount = await tx.enrollment.count({
      where: {
        courseId: parsedCourseId,
        status: "ENROLLED",
      },
    });

    if (currentEnrolledCount >= course.capacity) {
      throw new AppError("This course has reached maximum capacity", 409);
    }

    // 6. Create new enrollment or reactivate a previously DROPPED/WAITLISTED record
    const enrollment = existing
      ? await tx.enrollment.update({
          where: { id: existing.id },
          data: {
            status: "ENROLLED",
            enrollmentDate: new Date(),
          },
          include: {
            course: {
              select: {
                id: true,
                courseCode: true,
                courseName: true,
                capacity: true,
              },
            },
          },
        })
      : await tx.enrollment.create({
          data: {
            studentId,
            courseId: parsedCourseId,
            status: "ENROLLED",
          },
          include: {
            course: {
              select: {
                id: true,
                courseCode: true,
                courseName: true,
                capacity: true,
              },
            },
          },
        });

    const newEnrolledCount = currentEnrolledCount + 1;

    return {
      enrollmentId: enrollment.id,
      status: enrollment.status,
      enrollmentDate: enrollment.enrollmentDate,
      course: {
        ...enrollment.course,
        enrolledCount: newEnrolledCount,
        remainingSeats: Math.max(0, course.capacity - newEnrolledCount),
      },
    };
  });
};

/**
 * Retrieves all ENROLLED courses for the authenticated student.
 */
const getMyCourses = async (studentId) => {
  const enrollments = await prisma.enrollment.findMany({
    where: {
      studentId,
      status: "ENROLLED",
    },
    include: {
      course: {
        include: {
          doctor: {
            select: {
              id: true,
              fullName: true,
              email: true,
              avatarUrl: true,
            },
          },
          semester: {
            select: {
              id: true,
              name: true,
              isActive: true,
              registrationOpen: true,
            },
          },
          _count: {
            select: {
              enrollments: {
                where: { status: "ENROLLED" },
              },
            },
          },
        },
      },
    },
    orderBy: { enrollmentDate: "desc" },
  });

  return enrollments.map(({ id: enrollmentId, enrollmentDate, course }) => ({
    enrollmentId,
    enrollmentDate,
    id: course.id,
    courseName: course.courseName,
    courseCode: course.courseCode,
    description: course.description,
    capacity: course.capacity,
    enrolledCount: course._count.enrollments,
    remainingSeats: Math.max(0, course.capacity - course._count.enrollments),
    status: course.status,
    sessionType: course.sessionType,
    sectionNumber: course.sectionNumber,
    daysOfWeek: course.daysOfWeek,
    startTime: course.startTime,
    endTime: course.endTime,
    sessionsPerWeek: course.sessionsPerWeek,
    room: course.room,
    startDate: course.startDate,
    endDate: course.endDate,
    doctor: course.doctor,
    semester: course.semester,
  }));
};

/**
 * Allows a student to drop an active enrollment while registration is open.
 * Locks the course row and auto-promotes the oldest WAITLISTED student (FIFO) if a seat opens.
 */
const dropCourse = async ({ enrollmentId, studentId }, db = prisma) => {
  const parsedEnrollmentId = Number(enrollmentId);
  if (!Number.isInteger(parsedEnrollmentId) || parsedEnrollmentId <= 0) {
    throw new AppError("A valid enrollment ID is required", 400);
  }

  return db.$transaction(async (tx) => {
    const enrollment = await tx.enrollment.findUnique({
      where: { id: parsedEnrollmentId },
      include: {
        course: {
          include: {
            semester: {
              select: { registrationOpen: true },
            },
          },
        },
      },
    });

    if (!enrollment) {
      throw new AppError("Enrollment record not found", 404);
    }

    if (enrollment.studentId !== studentId) {
      throw new AppError("You are not authorized to drop this enrollment", 403);
    }

    if (enrollment.status !== "ENROLLED") {
      throw new AppError("Only active enrollments can be dropped", 400);
    }

    if (!enrollment.course?.semester?.registrationOpen) {
      throw new AppError(
        "Cannot drop a course when the registration period is closed",
        400
      );
    }

    // Lock the course row to prevent concurrent drop/enroll capacity races
    if (typeof tx.$queryRaw === "function") {
      await tx.$queryRaw`
        SELECT id FROM "Course" WHERE id = ${enrollment.courseId} FOR UPDATE
      `;
    }

    const updated = await tx.enrollment.update({
      where: { id: parsedEnrollmentId },
      data: { status: "DROPPED" },
      select: {
        id: true,
        courseId: true,
        status: true,
      },
    });

    // Auto-promote oldest waitlisted student if capacity permits
    const enrolledCount = await tx.enrollment.count({
      where: { courseId: enrollment.courseId, status: "ENROLLED" },
    });

    let promotedStudentId = null;
    if (enrolledCount < enrollment.course.capacity) {
      const nextWaitlisted = await tx.enrollment.findFirst({
        where: { courseId: enrollment.courseId, status: "WAITLISTED" },
        orderBy: { enrollmentDate: "asc" },
        select: { id: true, studentId: true },
      });

      if (nextWaitlisted) {
        await tx.enrollment.update({
          where: { id: nextWaitlisted.id },
          data: { status: "ENROLLED", enrollmentDate: new Date() },
        });
        await tx.notification.create({
          data: {
            userId: nextWaitlisted.studentId,
            title: "Waitlist Promoted",
            message: `A seat opened in ${enrollment.course.courseCode} (${enrollment.course.courseName}) and you have been enrolled.`,
            type: "WAITLIST_PROMOTED",
            relatedEntityId: enrollment.courseId,
          },
        });
        promotedStudentId = nextWaitlisted.studentId;
      }
    }

    return {
      ...updated,
      promotedStudentId,
    };
  });
};

/**
 * Adds a student to the FIFO waitlist when a course has reached maximum capacity.
 */
const joinWaitlist = async ({ studentId, courseId }, db = prisma) => {
  const parsedCourseId = Number(courseId);
  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw new AppError("A valid courseId is required", 400);
  }

  return db.$transaction(async (tx) => {
    if (typeof tx.$queryRaw === "function") {
      await tx.$queryRaw`
        SELECT id FROM "Course" WHERE id = ${parsedCourseId} FOR UPDATE
      `;
    }

    const course = await tx.course.findUnique({
      where: { id: parsedCourseId },
      include: {
        semester: { select: { registrationOpen: true } },
      },
    });

    if (!course) {
      throw new AppError("Course not found", 404);
    }

    if (course.status !== "ACTIVE") {
      throw new AppError("This course is archived and not open for waitlist", 400);
    }

    if (!course.semester || !course.semester.registrationOpen) {
      throw new AppError("Course registration period is currently closed", 400);
    }

    const existing = await tx.enrollment.findUnique({
      where: {
        studentId_courseId: { studentId, courseId: parsedCourseId },
      },
    });

    if (existing?.status === "ENROLLED") {
      throw new AppError("You are already enrolled in this course", 409);
    }
    if (existing?.status === "WAITLISTED") {
      throw new AppError("You are already on the waitlist for this course", 409);
    }
    if (existing?.status === "COMPLETED") {
      throw new AppError("You have already completed this course", 400);
    }

    const currentEnrolledCount = await tx.enrollment.count({
      where: { courseId: parsedCourseId, status: "ENROLLED" },
    });

    if (currentEnrolledCount < course.capacity) {
      throw new AppError(
        "Seats are still available — please enroll directly instead of joining the waitlist",
        400
      );
    }

    await validateCourseSectionRules(tx, studentId, course);

    const record = existing
      ? await tx.enrollment.update({
          where: { id: existing.id },
          data: { status: "WAITLISTED", enrollmentDate: new Date() },
        })
      : await tx.enrollment.create({
          data: {
            studentId,
            courseId: parsedCourseId,
            status: "WAITLISTED",
          },
        });

    const position = await tx.enrollment.count({
      where: {
        courseId: parsedCourseId,
        status: "WAITLISTED",
        enrollmentDate: { lte: record.enrollmentDate },
      },
    });

    return {
      enrollmentId: record.id,
      courseId: parsedCourseId,
      courseCode: course.courseCode,
      status: "WAITLISTED",
      position,
    };
  });
};

/**
 * Allows a student to leave an active waitlist spot cleanly.
 */
const leaveWaitlist = async ({ studentId, courseId }, db = prisma) => {
  const parsedCourseId = Number(courseId);
  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw new AppError("A valid courseId is required", 400);
  }

  const existing = await db.enrollment.findUnique({
    where: {
      studentId_courseId: { studentId, courseId: parsedCourseId },
    },
    include: {
      course: { select: { courseCode: true } },
    },
  });

  if (!existing || existing.status !== "WAITLISTED") {
    throw new AppError("You are not on the waitlist for this course", 404);
  }

  await db.enrollment.update({
    where: { id: existing.id },
    data: { status: "DROPPED" },
  });

  return {
    enrollmentId: existing.id,
    courseId: parsedCourseId,
    courseCode: existing.course.courseCode,
    status: "DROPPED",
  };
};

const getMyWaitlist = async (studentId) => {
  const waitlisted = await prisma.enrollment.findMany({
    where: { studentId, status: "WAITLISTED" },
    include: {
      course: {
        select: {
          id: true,
          courseCode: true,
          courseName: true,
          sessionType: true,
          sectionNumber: true,
          capacity: true,
          _count: {
            select: {
              enrollments: { where: { status: "WAITLISTED" } },
            },
          },
        },
      },
    },
    orderBy: { enrollmentDate: "asc" },
  });

  const results = [];
  for (const item of waitlisted) {
    const position = await prisma.enrollment.count({
      where: {
        courseId: item.courseId,
        status: "WAITLISTED",
        enrollmentDate: { lte: item.enrollmentDate },
      },
    });
    results.push({
      enrollmentId: item.id,
      courseId: item.courseId,
      courseCode: item.course.courseCode,
      courseName: item.course.courseName,
      sessionType: item.course.sessionType,
      sectionNumber: item.course.sectionNumber,
      position,
      totalWaiting: item.course._count?.enrollments ?? position,
    });
  }
  return results;
};

function percentageToLetter(pct) {
  if (pct === null || pct === undefined) return "N/A";
  if (pct >= 90) return "A";
  if (pct >= 85) return "B+";
  if (pct >= 80) return "B";
  if (pct >= 75) return "C+";
  if (pct >= 70) return "C";
  if (pct >= 60) return "D";
  return "F";
}

/**
 * Pure helper aggregating quiz scores (respecting quiz GradingMethod & ReviewVisibility)
 * and assignment scores per enrolled course, plus overall student average.
 */
function aggregateStudentGrades(
  enrollments,
  quizzes = [],
  attempts = [],
  assignments = [],
  submissions = [],
  now = new Date()
) {
  // Group attempts by quizId (normalize missing attemptNumber/status for compact unit tests)
  const attemptsByQuizId = new Map();
  for (const att of attempts) {
    if (att.isPreview) continue;
    const list = attemptsByQuizId.get(att.quizId) || [];
    list.push({
      ...att,
      attemptNumber: att.attemptNumber ?? list.length + 1,
      status: att.status ?? "GRADED",
      isPreview: Boolean(att.isPreview),
      isReleased: att.isReleased ?? true,
    });
    attemptsByQuizId.set(att.quizId, list);
  }

  // Group highest/latest graded submission by assignmentId
  const submissionByAssignmentId = new Map();
  for (const sub of submissions) {
    if (sub.score === null || sub.score === undefined) continue;
    const prev = submissionByAssignmentId.get(sub.assignmentId);
    if (!prev || Number(sub.score) > Number(prev.score)) {
      submissionByAssignmentId.set(sub.assignmentId, sub);
    }
  }

  const courseSummaries = enrollments.map((enrollment) => {
    const course = enrollment.course;
    const courseQuizzes = quizzes.filter((q) => q.courseId === course.id);
    const courseAssignments = assignments.filter(
      (a) => a.courseId === course.id
    );

    let earnedMarks = 0;
    let possibleMarks = 0;
    let quizzesAttempted = 0;
    let assignmentsGraded = 0;
    const assessments = [];

    for (const quiz of courseQuizzes) {
      const qAttempts = attemptsByQuizId.get(quiz.id) || [];
      const visibleAttempts = quiz.showScoreWhen
        ? qAttempts.filter((a) =>
            isReviewVisible(quiz.showScoreWhen, quiz, a, now)
          )
        : qAttempts;

      const finalScore = computeAggregatedAttemptGrade(
        visibleAttempts,
        quiz.gradingMethod || "HIGHEST"
      );

      if (finalScore !== null) {
        const qTotal = Number(quiz.totalMarks || 0);
        earnedMarks += finalScore;
        possibleMarks += qTotal;
        quizzesAttempted += 1;
        assessments.push({
          type: "QUIZ",
          id: quiz.id,
          title: quiz.title || `Quiz #${quiz.id}`,
          gradingMethod: quiz.gradingMethod || "HIGHEST",
          earned: Math.round(finalScore * 100) / 100,
          possible: qTotal,
          percentage:
            qTotal > 0 ? Math.round((finalScore / qTotal) * 1000) / 10 : null,
        });
      }
    }

    for (const assignment of courseAssignments) {
      const sub = submissionByAssignmentId.get(assignment.id);
      if (sub && sub.score !== null && sub.score !== undefined) {
        const aEarned = Number(sub.score);
        const aMax = Number(assignment.maxScore || 0);
        earnedMarks += aEarned;
        possibleMarks += aMax;
        assignmentsGraded += 1;
        assessments.push({
          type: "ASSIGNMENT",
          id: assignment.id,
          title: assignment.title || `Assignment #${assignment.id}`,
          earned: Math.round(aEarned * 100) / 100,
          possible: aMax,
          percentage:
            aMax > 0 ? Math.round((aEarned / aMax) * 1000) / 10 : null,
        });
      }
    }

    const percentage =
      possibleMarks > 0
        ? Math.round((earnedMarks / possibleMarks) * 1000) / 10
        : null;

    return {
      courseId: course.id,
      courseCode: course.courseCode,
      courseName: course.courseName,
      quizzesAttempted,
      totalQuizzes: courseQuizzes.length,
      assignmentsGraded,
      totalAssignments: courseAssignments.length,
      earnedMarks: Math.round(earnedMarks * 10) / 10,
      possibleMarks: Math.round(possibleMarks * 10) / 10,
      percentage,
      letterGrade: percentageToLetter(percentage),
      assessments,
    };
  });

  const gradedCourses = courseSummaries.filter((c) => c.percentage !== null);
  const overallAverage =
    gradedCourses.length > 0
      ? Math.round(
          (gradedCourses.reduce((sum, c) => sum + c.percentage, 0) /
            gradedCourses.length) *
            10
        ) / 10
      : null;

  return {
    overallAverage,
    gradedCoursesCount: gradedCourses.length,
    courses: courseSummaries,
  };
}

const getMyGrades = async (studentId) => {
  const enrollments = await prisma.enrollment.findMany({
    where: {
      studentId,
      status: { in: ["ENROLLED", "COMPLETED"] },
    },
    include: {
      course: {
        select: { id: true, courseCode: true, courseName: true },
      },
    },
    orderBy: { enrollmentDate: "desc" },
  });

  if (enrollments.length === 0) {
    return { overallAverage: null, gradedCoursesCount: 0, courses: [] };
  }

  const courseIds = enrollments.map((e) => e.course.id);

  const [quizzes, attempts, assignments, submissions] = await Promise.all([
    prisma.quiz.findMany({
      where: {
        courseId: { in: courseIds },
        status: { in: ["PUBLISHED", "CLOSED"] },
      },
      select: {
        id: true,
        title: true,
        courseId: true,
        totalMarks: true,
        gradingMethod: true,
        showScoreWhen: true,
        endDate: true,
        status: true,
      },
    }),
    prisma.quizAttempt.findMany({
      where: {
        studentId,
        isPreview: false,
        status: { in: ["GRADED", "SUBMITTED", "PENDING_GRADING", "EXPIRED"] },
        quiz: { courseId: { in: courseIds } },
      },
      orderBy: { attemptNumber: "asc" },
      select: {
        quizId: true,
        attemptNumber: true,
        status: true,
        score: true,
        isReleased: true,
        isPreview: true,
      },
    }),
    prisma.assignment.findMany({
      where: { courseId: { in: courseIds } },
      select: { id: true, courseId: true, title: true, maxScore: true },
    }),
    prisma.submission.findMany({
      where: {
        studentId,
        score: { not: null },
        assignment: { courseId: { in: courseIds } },
      },
      select: { assignmentId: true, score: true },
    }),
  ]);

  return aggregateStudentGrades(
    enrollments,
    quizzes,
    attempts,
    assignments,
    submissions
  );
};

export {
  registerForCourse,
  getMyCourses,
  dropCourse,
  joinWaitlist,
  leaveWaitlist,
  getMyWaitlist,
  getMyGrades,
  aggregateStudentGrades,
};
