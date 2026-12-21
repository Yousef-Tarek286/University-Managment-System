// =================================================================
// services/gpa.service.js — GPA Calculation, Policies & Gradebook
// =================================================================

import prisma from "../config/prisma.js";
import AppError from "../utils/AppError.js";
import { logAuditEvent } from "./auditLogService.js";
import { aggregateStudentGrades } from "./enrollment.service.js";

const DEFAULT_GRADING_SCALE = [
  { letter: "A", minScore: 93, maxScore: 100, points: 4.0 },
  { letter: "A-", minScore: 90, maxScore: 92.99, points: 3.7 },
  { letter: "B+", minScore: 87, maxScore: 89.99, points: 3.3 },
  { letter: "B", minScore: 83, maxScore: 86.99, points: 3.0 },
  { letter: "B-", minScore: 80, maxScore: 82.99, points: 2.7 },
  { letter: "C+", minScore: 77, maxScore: 79.99, points: 2.3 },
  { letter: "C", minScore: 73, maxScore: 76.99, points: 2.0 },
  { letter: "C-", minScore: 70, maxScore: 72.99, points: 1.7 },
  { letter: "D+", minScore: 67, maxScore: 69.99, points: 1.3 },
  { letter: "D", minScore: 63, maxScore: 66.99, points: 1.0 },
  { letter: "D-", minScore: 60, maxScore: 62.99, points: 0.7 },
  { letter: "F", minScore: 0, maxScore: 59.99, points: 0.0 },
];

const DEFAULT_STANDING_THRESHOLDS = [
  { label: "Excellent", minGpa: 3.5, tone: "success" },
  { label: "Very Good", minGpa: 3.0, tone: "info" },
  { label: "Good", minGpa: 2.0, tone: "warning" },
  { label: "Academic Warning", minGpa: 0.0, tone: "danger" },
];

const DEFAULT_INCLUDED_STATUSES = ["ENROLLED", "COMPLETED"];

const VALID_REPEAT_POLICIES = [
  "REPLACE_LATEST",
  "REPLACE_HIGHEST",
  "COUNT_BOTH",
];

const VALID_ENROLLMENT_STATUSES = [
  "ENROLLED",
  "COMPLETED",
  "DROPPED",
  "WAITLISTED",
];

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function normalizeBaseCourseCode(courseCode = "") {
  return String(courseCode)
    .trim()
    .toUpperCase()
    .replace(/-(SEC|LAB|TUT)[A-Za-z0-9-]*$/i, "");
}

function isGpaEligibleSessionType(sessionType) {
  const normalized = String(sessionType || "Lecture").toLowerCase();
  // Lecture (and default/standalone courses) carry credit hours; Labs & Tutorials share the lecture's course credit.
  return normalized !== "lab" && normalized !== "tutorial";
}

function normalizeGradingScale(scale) {
  if (!Array.isArray(scale) || scale.length === 0) {
    return DEFAULT_GRADING_SCALE;
  }
  return [...scale]
    .map((band) => ({
      letter: String(band.letter || "").trim().toUpperCase(),
      minScore: Number(band.minScore),
      maxScore: Number(band.maxScore),
      points: Number(band.points),
    }))
    .sort((a, b) => b.minScore - a.minScore);
}

function normalizeStandingThresholds(thresholds) {
  if (!Array.isArray(thresholds) || thresholds.length === 0) {
    return DEFAULT_STANDING_THRESHOLDS;
  }
  return [...thresholds]
    .map((t) => ({
      label: String(t.label || "").trim(),
      minGpa: Number(t.minGpa),
      tone: ["success", "info", "warning", "danger"].includes(t.tone)
        ? t.tone
        : "info",
    }))
    .sort((a, b) => b.minGpa - a.minGpa);
}

function resolveGradeFromScale(numericalGrade, gradingScale = DEFAULT_GRADING_SCALE) {
  const score = Number(numericalGrade);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new AppError("Numerical grade must be between 0 and 100", 400);
  }
  const scale = normalizeGradingScale(gradingScale);
  // Match descending by minScore (also handles decimal scores cleanly)
  for (const band of scale) {
    if (score >= band.minScore && score <= band.maxScore + 0.0001) {
      return { letterGrade: band.letter, gradePoints: round2(band.points) };
    }
  }
  // Boundary fallback: pick the highest band whose minScore <= score
  for (const band of scale) {
    if (score >= band.minScore) {
      return { letterGrade: band.letter, gradePoints: round2(band.points) };
    }
  }
  const lowest = scale[scale.length - 1];
  return { letterGrade: lowest.letter, gradePoints: round2(lowest.points) };
}

function resolveAcademicStanding(cgpa, thresholds = DEFAULT_STANDING_THRESHOLDS) {
  if (cgpa === null || cgpa === undefined || !Number.isFinite(Number(cgpa))) {
    return { label: "Not Yet Standing", tone: "neutral", minGpa: null };
  }
  const numericGpa = Number(cgpa);
  const sorted = normalizeStandingThresholds(thresholds);
  for (const band of sorted) {
    if (numericGpa >= band.minGpa) {
      return { label: band.label, tone: band.tone, minGpa: band.minGpa };
    }
  }
  const lowest = sorted[sorted.length - 1];
  return { label: lowest.label, tone: lowest.tone, minGpa: lowest.minGpa };
}

function getDefaultPolicy() {
  return {
    id: 1,
    gradingScale: DEFAULT_GRADING_SCALE,
    standingThresholds: DEFAULT_STANDING_THRESHOLDS,
    minPassingGrade: 60,
    repeatPolicy: "REPLACE_LATEST",
    includeFailedInGpa: true,
    includedStatuses: DEFAULT_INCLUDED_STATUSES,
    updatedAt: null,
    updatedById: null,
  };
}

/**
 * Pure GPA calculation engine (never averages semester GPAs).
 * Uses ONLY published grades and enforces policy rules strictly.
 */
function calculateGpaSummary({ enrollments = [], policy = getDefaultPolicy() }) {
  const gradingScale = normalizeGradingScale(policy.gradingScale);
  const standingThresholds = normalizeStandingThresholds(policy.standingThresholds);
  const minPassingGrade = Number.isFinite(Number(policy.minPassingGrade))
    ? Number(policy.minPassingGrade)
    : 60;
  const repeatPolicy = VALID_REPEAT_POLICIES.includes(policy.repeatPolicy)
    ? policy.repeatPolicy
    : "REPLACE_LATEST";
  const includeFailedInGpa = policy.includeFailedInGpa !== false;
  const includedStatuses = Array.isArray(policy.includedStatuses) && policy.includedStatuses.length > 0
    ? policy.includedStatuses
    : DEFAULT_INCLUDED_STATUSES;

  // Group all credit-bearing enrollments into semesters
  const semesterMap = new Map();
  let totalRegisteredCredits = 0;

  const eligibleAttempts = [];

  for (const enrollment of enrollments) {
    const course = enrollment.course;
    if (!course) continue;
    if (!isGpaEligibleSessionType(course.sessionType)) continue;
    if (!includedStatuses.includes(enrollment.status)) continue;

    const creditHours = Number.isInteger(course.creditHours) && course.creditHours > 0
      ? course.creditHours
      : 3;

    const sem = course.semester;
    const semKey = sem ? `sem-${sem.id}` : "sem-unassigned";
    const semStartMs = sem?.startDate ? new Date(sem.startDate).getTime() : 0;

    if (!semesterMap.has(semKey)) {
      semesterMap.set(semKey, {
        semesterId: sem?.id ?? null,
        semesterName: sem?.name ?? "Unassigned Semester",
        startDate: sem?.startDate ?? null,
        endDate: sem?.endDate ?? null,
        isActive: Boolean(sem?.isActive),
        _sortTime: semStartMs,
        courses: [],
      });
    }

    totalRegisteredCredits += creditHours;

    const hasPublishedGrade =
      enrollment.isGradePublished === true &&
      enrollment.finalNumericalGrade !== null &&
      enrollment.finalNumericalGrade !== undefined &&
      Number.isFinite(Number(enrollment.finalNumericalGrade));

    let letterGrade = null;
    let gradePoints = null;
    let numericalGrade = null;
    let isFailed = false;

    if (hasPublishedGrade) {
      numericalGrade = round2(enrollment.finalNumericalGrade);
      // Always derive grade points & letter from active grading scale so policy changes take effect cleanly
      const resolved = resolveGradeFromScale(numericalGrade, gradingScale);
      letterGrade = resolved.letterGrade;
      gradePoints = resolved.gradePoints;
      isFailed = numericalGrade < minPassingGrade;
    }

    const baseCourseCode = normalizeBaseCourseCode(course.courseCode);
    const attemptDateMs =
      semStartMs ||
      (enrollment.gradePublishedAt ? new Date(enrollment.gradePublishedAt).getTime() : 0) ||
      (enrollment.enrollmentDate ? new Date(enrollment.enrollmentDate).getTime() : 0);

    const record = {
      enrollmentId: enrollment.id,
      courseId: course.id,
      courseCode: course.courseCode,
      baseCourseCode,
      courseName: course.courseName,
      semesterId: sem?.id ?? null,
      semesterName: sem?.name ?? "Unassigned Semester",
      creditHours,
      status: enrollment.status,
      isGradePublished: hasPublishedGrade,
      numericalGrade,
      letterGrade,
      gradePoints,
      qualityPoints: hasPublishedGrade ? round2(gradePoints * creditHours) : null,
      isFailed,
      includedInCgpa: false,
      repeatStatus: null,
      excludedReason: null,
      gradePublishedAt: hasPublishedGrade ? enrollment.gradePublishedAt : null,
      _sortTime: attemptDateMs,
      _enrollmentId: enrollment.id,
      _semKey: semKey,
    };

    semesterMap.get(semKey).courses.push(record);

    if (hasPublishedGrade) {
      eligibleAttempts.push(record);
    } else {
      record.excludedReason = "Awaiting published final grade";
    }
  }

  // Determine which published attempts count toward CGPA under the active repeatPolicy
  const groupedByBaseCode = new Map();
  for (const rec of eligibleAttempts) {
    if (!groupedByBaseCode.has(rec.baseCourseCode)) {
      groupedByBaseCode.set(rec.baseCourseCode, []);
    }
    groupedByBaseCode.get(rec.baseCourseCode).push(rec);
  }

  for (const [, attempts] of groupedByBaseCode.entries()) {
    // Sort chronologically (tie-break by enrollmentId ascending)
    attempts.sort((a, b) => a._sortTime - b._sortTime || a._enrollmentId - b._enrollmentId);

    if (attempts.length === 1 || repeatPolicy === "COUNT_BOTH") {
      for (const att of attempts) {
        if (attempts.length > 1) att.repeatStatus = "REPEATED_COUNTED";
        if (att.isFailed && !includeFailedInGpa) {
          att.includedInCgpa = false;
          att.excludedReason = "Failed course excluded by policy";
        } else {
          att.includedInCgpa = true;
        }
      }
      continue;
    }

    let winner = attempts[attempts.length - 1];
    if (repeatPolicy === "REPLACE_HIGHEST") {
      winner = attempts.reduce((best, curr) => {
        if (curr.numericalGrade > best.numericalGrade) return curr;
        if (curr.numericalGrade === best.numericalGrade && curr._sortTime >= best._sortTime) {
          return curr;
        }
        return best;
      }, attempts[0]);
    }

    for (const att of attempts) {
      if (att === winner) {
        att.repeatStatus = "REPEAT_ACTIVE";
        if (att.isFailed && !includeFailedInGpa) {
          att.includedInCgpa = false;
          att.excludedReason = "Failed course excluded by policy";
        } else {
          att.includedInCgpa = true;
        }
      } else {
        att.repeatStatus = "REPLACED";
        att.includedInCgpa = false;
        att.excludedReason =
          repeatPolicy === "REPLACE_HIGHEST"
            ? "Replaced by higher attempt"
            : "Replaced by latest attempt";
      }
    }
  }

  // Sort semesters chronologically to compute accurate Semester GPA & Running CGPA
  const orderedSemesters = [...semesterMap.values()].sort(
    (a, b) => a._sortTime - b._sortTime || (a.semesterId ?? 0) - (b.semesterId ?? 0)
  );

  // Track cumulative attempts chronologically for accurate Running CGPA snapshots
  const cumulativeByBaseCode = new Map();
  const cumulativeAll = [];

  const semesterSummaries = orderedSemesters.map((sem) => {
    let semQualityPoints = 0;
    let semCredits = 0;

    for (const c of sem.courses) {
      if (c.isGradePublished) {
        const excludedDueToFail = c.isFailed && !includeFailedInGpa;
        if (!excludedDueToFail) {
          semCredits += c.creditHours;
          semQualityPoints += c.gradePoints * c.creditHours;
        }

        // Add into running CGPA pool
        if (!cumulativeByBaseCode.has(c.baseCourseCode)) {
          cumulativeByBaseCode.set(c.baseCourseCode, []);
        }
        cumulativeByBaseCode.get(c.baseCourseCode).push(c);
        cumulativeAll.push(c);
      }
    }

    // Calculate running CGPA up to and including this semester (never averaging semester GPAs!)
    let runningQualityPoints = 0;
    let runningCredits = 0;

    const activePool =
      repeatPolicy === "COUNT_BOTH"
        ? cumulativeAll
        : [...cumulativeByBaseCode.values()].map((list) => {
            if (repeatPolicy === "REPLACE_HIGHEST") {
              return list.reduce((best, curr) =>
                curr.numericalGrade >= best.numericalGrade ? curr : best
              );
            }
            return list[list.length - 1];
          });

    for (const rec of activePool) {
      if (rec.isFailed && !includeFailedInGpa) continue;
      runningCredits += rec.creditHours;
      runningQualityPoints += rec.gradePoints * rec.creditHours;
    }

    const semesterGpa = semCredits > 0 ? round2(semQualityPoints / semCredits) : null;
    const runningCgpa =
      runningCredits > 0 ? round2(runningQualityPoints / runningCredits) : null;

    return {
      semesterId: sem.semesterId,
      semesterName: sem.semesterName,
      startDate: sem.startDate,
      endDate: sem.endDate,
      isActive: sem.isActive,
      totalCreditHours: semCredits,
      totalRegisteredCreditHours: sem.courses.reduce((s, c) => s + c.creditHours, 0),
      totalQualityPoints: round2(semQualityPoints),
      semesterGpa,
      cumulativeGpa: runningCgpa,
      courses: sem.courses
        .map(({ _sortTime, _enrollmentId, _semKey, ...publicFields }) => publicFields)
        .sort((a, b) => a.courseCode.localeCompare(b.courseCode)),
    };
  });

  // Final CGPA across ALL eligible active attempts
  let totalQualityPoints = 0;
  let totalGpaCredits = 0;
  let totalCompletedCredits = 0;
  let completedCoursesCount = 0;

  for (const rec of eligibleAttempts) {
    if (!rec.includedInCgpa) continue;
    totalGpaCredits += rec.creditHours;
    totalQualityPoints += rec.gradePoints * rec.creditHours;
    if (!rec.isFailed) {
      totalCompletedCredits += rec.creditHours;
      completedCoursesCount += 1;
    }
  }

  const cumulativeGpa =
    totalGpaCredits > 0 ? round2(totalQualityPoints / totalGpaCredits) : null;

  // Pick current semester GPA: active semester with graded courses, else most recent graded semester
  const activeWithGpa = semesterSummaries.find(
    (s) => s.isActive && s.semesterGpa !== null
  );
  const latestWithGpa = [...semesterSummaries]
    .reverse()
    .find((s) => s.semesterGpa !== null);
  const currentSemester =
    activeWithGpa || latestWithGpa || semesterSummaries[semesterSummaries.length - 1] || null;

  const standing = resolveAcademicStanding(cumulativeGpa, standingThresholds);

  return {
    currentSemesterId: currentSemester?.semesterId ?? null,
    currentSemesterName: currentSemester?.semesterName ?? null,
    currentSemesterGpa: currentSemester?.semesterGpa ?? null,
    cumulativeGpa,
    totalQualityPoints: round2(totalQualityPoints),
    totalGpaCredits,
    totalCompletedCredits,
    totalRegisteredCredits,
    completedCoursesCount,
    academicStanding: standing,
    semesters: semesterSummaries,
    policy: {
      gradingScale,
      standingThresholds,
      minPassingGrade,
      repeatPolicy,
      includeFailedInGpa,
      includedStatuses,
    },
  };
}

function validatePolicyPayload(payload) {
  const errors = [];

  const gradingScale = payload.gradingScale ?? DEFAULT_GRADING_SCALE;
  if (!Array.isArray(gradingScale) || gradingScale.length === 0) {
    errors.push("gradingScale must be a non-empty array.");
  } else {
    for (const band of gradingScale) {
      if (!band.letter || typeof band.letter !== "string") {
        errors.push("Each grading scale band must include a letter grade.");
        break;
      }
      const min = Number(band.minScore);
      const max = Number(band.maxScore);
      const pts = Number(band.points);
      if (
        !Number.isFinite(min) ||
        !Number.isFinite(max) ||
        min < 0 ||
        max > 100 ||
        min > max
      ) {
        errors.push(`Invalid score range for grade ${band.letter}.`);
        break;
      }
      if (!Number.isFinite(pts) || pts < 0 || pts > 4) {
        errors.push(`Grade points for ${band.letter} must be between 0.0 and 4.0.`);
        break;
      }
    }
  }

  const standingThresholds = payload.standingThresholds ?? DEFAULT_STANDING_THRESHOLDS;
  if (!Array.isArray(standingThresholds) || standingThresholds.length === 0) {
    errors.push("standingThresholds must be a non-empty array.");
  } else {
    for (const t of standingThresholds) {
      if (!t.label || typeof t.label !== "string") {
        errors.push("Each standing threshold must include a label.");
        break;
      }
      const minGpa = Number(t.minGpa);
      if (!Number.isFinite(minGpa) || minGpa < 0 || minGpa > 4) {
        errors.push(`Invalid GPA threshold for ${t.label}.`);
        break;
      }
    }
  }

  const minPassingGrade = Number(payload.minPassingGrade ?? 60);
  if (!Number.isFinite(minPassingGrade) || minPassingGrade < 0 || minPassingGrade > 100) {
    errors.push("minPassingGrade must be between 0 and 100.");
  }

  const repeatPolicy = payload.repeatPolicy ?? "REPLACE_LATEST";
  if (!VALID_REPEAT_POLICIES.includes(repeatPolicy)) {
    errors.push(`repeatPolicy must be one of: ${VALID_REPEAT_POLICIES.join(", ")}.`);
  }

  const includeFailedInGpa =
    payload.includeFailedInGpa !== undefined ? Boolean(payload.includeFailedInGpa) : true;

  const includedStatuses = Array.isArray(payload.includedStatuses)
    ? payload.includedStatuses.filter((s) => VALID_ENROLLMENT_STATUSES.includes(s))
    : DEFAULT_INCLUDED_STATUSES;
  if (includedStatuses.length === 0) {
    errors.push("At least one enrollment status must be included in GPA calculations.");
  }

  if (errors.length > 0) {
    throw new AppError(errors[0], 400);
  }

  return {
    gradingScale: normalizeGradingScale(gradingScale),
    standingThresholds: normalizeStandingThresholds(standingThresholds),
    minPassingGrade,
    repeatPolicy,
    includeFailedInGpa,
    includedStatuses: [...new Set(includedStatuses)],
  };
}

async function getOrCreateGpaPolicy(db = prisma) {
  if (!db.gpaPolicy) {
    return getDefaultPolicy();
  }
  const existing = await db.gpaPolicy.findUnique({ where: { id: 1 } });
  if (existing) {
    return {
      ...existing,
      gradingScale: normalizeGradingScale(existing.gradingScale),
      standingThresholds: normalizeStandingThresholds(existing.standingThresholds),
      includedStatuses: Array.isArray(existing.includedStatuses)
        ? existing.includedStatuses
        : DEFAULT_INCLUDED_STATUSES,
    };
  }
  return db.gpaPolicy.create({
    data: {
      id: 1,
      gradingScale: DEFAULT_GRADING_SCALE,
      standingThresholds: DEFAULT_STANDING_THRESHOLDS,
      minPassingGrade: 60,
      repeatPolicy: "REPLACE_LATEST",
      includeFailedInGpa: true,
      includedStatuses: DEFAULT_INCLUDED_STATUSES,
    },
  });
}

async function updateGpaPolicy(db = prisma, payload, adminUser, ipAddress = null) {
  const validated = validatePolicyPayload(payload);

  const updated = await db.$transaction(async (tx) => {
    const policy = await tx.gpaPolicy.upsert({
      where: { id: 1 },
      update: { ...validated, updatedById: adminUser.id },
      create: { id: 1, ...validated, updatedById: adminUser.id },
    });

    await logAuditEvent(tx, {
      userId: adminUser.id,
      action: "GPA_POLICY_UPDATED",
      entityType: "GpaPolicy",
      entityId: 1,
      details: {
        minPassingGrade: validated.minPassingGrade,
        repeatPolicy: validated.repeatPolicy,
        includeFailedInGpa: validated.includeFailedInGpa,
        includedStatuses: validated.includedStatuses,
        gradingScaleCount: validated.gradingScale.length,
      },
      ipAddress,
    });

    return policy;
  });

  return updated;
}

async function getStudentGpaReport(db = prisma, studentId) {
  const [policy, enrollments] = await Promise.all([
    getOrCreateGpaPolicy(db),
    db.enrollment.findMany({
      where: { studentId },
      include: {
        course: {
          include: {
            semester: {
              select: {
                id: true,
                name: true,
                startDate: true,
                endDate: true,
                isActive: true,
              },
            },
          },
        },
      },
      orderBy: { enrollmentDate: "asc" },
    }),
  ]);

  return calculateGpaSummary({ enrollments, policy });
}

async function assertCanManageCourseGrades(db, courseId, requester) {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      courseCode: true,
      courseName: true,
      creditHours: true,
      doctorId: true,
      sessionType: true,
      semester: { select: { id: true, name: true } },
    },
  });
  if (!course) {
    throw new AppError("Course not found", 404);
  }
  if (requester.role === "DOCTOR" && course.doctorId !== requester.id) {
    throw new AppError("You are not authorized to manage grades for this course", 403);
  }
  if (requester.role !== "DOCTOR" && requester.role !== "ADMIN") {
    throw new AppError("Forbidden", 403);
  }
  return course;
}

async function getCourseGradebook(db = prisma, courseId, requester) {
  const parsedCourseId = Number(courseId);
  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw new AppError("Invalid course ID", 400);
  }
  const course = await assertCanManageCourseGrades(db, parsedCourseId, requester);
  const policy = await getOrCreateGpaPolicy(db);

  const enrollments = await db.enrollment.findMany({
    where: {
      courseId: parsedCourseId,
      status: { in: ["ENROLLED", "COMPLETED"] },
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
    orderBy: { student: { fullName: "asc" } },
  });

  // Compute suggested averages from published quizzes & graded assignments
  const [quizzes, assignments] = await Promise.all([
    db.quiz.findMany({
      where: { courseId: parsedCourseId, status: { in: ["PUBLISHED", "CLOSED"] } },
      select: {
        id: true,
        courseId: true,
        title: true,
        totalMarks: true,
        maxGrade: true,
        endDate: true,
        gradingMethod: true,
        showScoreWhen: true,
      },
    }),
    db.assignment.findMany({
      where: { courseId: parsedCourseId },
      select: { id: true, courseId: true, title: true, maxScore: true },
    }),
  ]);

  const studentIds = enrollments.map((e) => e.studentId);
  const [attempts, submissions] = studentIds.length
    ? await Promise.all([
        db.quizAttempt.findMany({
          where: {
            studentId: { in: studentIds },
            quizId: { in: quizzes.map((q) => q.id) },
            isPreview: false,
            status: { in: ["SUBMITTED", "GRADED", "EXPIRED"] },
          },
          select: {
            studentId: true,
            quizId: true,
            score: true,
            maxScore: true,
            attemptNumber: true,
            submittedAt: true,
            isReleased: true,
            status: true,
          },
        }),
        db.submission.findMany({
          where: {
            studentId: { in: studentIds },
            assignmentId: { in: assignments.map((a) => a.id) },
          },
          select: { studentId: true, assignmentId: true, score: true },
        }),
      ])
    : [[], []];

  const rows = enrollments.map((enrollment) => {
    const studentAttempts = attempts.filter((a) => a.studentId === enrollment.studentId);
    const studentSubmissions = submissions.filter((s) => s.studentId === enrollment.studentId);
    const aggregated = aggregateStudentGrades(
      [{ course: { id: course.id, courseCode: course.courseCode, courseName: course.courseName } }],
      quizzes,
      studentAttempts,
      assignments,
      studentSubmissions
    );
    const courseAgg = aggregated.courses[0];

    return {
      enrollmentId: enrollment.id,
      studentId: enrollment.studentId,
      fullName: enrollment.student.fullName,
      email: enrollment.student.email,
      studentNumber: enrollment.student.studentNumber,
      enrollmentStatus: enrollment.status,
      suggestedPercentage: courseAgg?.percentage ?? null,
      earnedMarks: courseAgg?.earnedMarks ?? 0,
      possibleMarks: courseAgg?.possibleMarks ?? 0,
      finalNumericalGrade: enrollment.finalNumericalGrade,
      finalLetterGrade: enrollment.finalLetterGrade,
      finalGradePoints: enrollment.finalGradePoints,
      isGradePublished: enrollment.isGradePublished,
      gradePublishedAt: enrollment.gradePublishedAt,
      gradeNotes: enrollment.gradeNotes,
    };
  });

  return {
    course,
    policy: {
      gradingScale: policy.gradingScale,
      minPassingGrade: policy.minPassingGrade,
    },
    students: rows,
  };
}

async function saveCourseGrade(
  db = prisma,
  { courseId, studentId, numericalGrade, publish = false, notes = null, actor, ipAddress = null }
) {
  const parsedCourseId = Number(courseId);
  const parsedStudentId = Number(studentId);
  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw new AppError("Invalid course ID", 400);
  }
  if (!Number.isInteger(parsedStudentId) || parsedStudentId <= 0) {
    throw new AppError("Invalid student ID", 400);
  }

  const course = await assertCanManageCourseGrades(db, parsedCourseId, actor);
  const policy = await getOrCreateGpaPolicy(db);

  const score = round2(Number(numericalGrade));
  const { letterGrade, gradePoints } = resolveGradeFromScale(score, policy.gradingScale);

  const updated = await db.$transaction(async (tx) => {
    const existing = await tx.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: parsedStudentId,
          courseId: parsedCourseId,
        },
      },
      include: {
        student: { select: { id: true, fullName: true, email: true } },
      },
    });
    if (!existing) {
      throw new AppError("Student is not enrolled in this course", 404);
    }

    const wasPublished = existing.isGradePublished;
    const willPublish = Boolean(publish);
    const shouldMarkPublished = willPublish || wasPublished;

    const record = await tx.enrollment.update({
      where: { id: existing.id },
      data: {
        finalNumericalGrade: score,
        finalLetterGrade: letterGrade,
        finalGradePoints: gradePoints,
        isGradePublished: shouldMarkPublished,
        gradePublishedAt: willPublish ? new Date() : existing.gradePublishedAt,
        gradePublishedById: actor.id,
        gradeNotes: notes !== undefined && notes !== null ? String(notes).trim() || null : existing.gradeNotes,
      },
    });

    await logAuditEvent(tx, {
      userId: actor.id,
      action: willPublish ? "GRADE_PUBLISHED" : "GRADE_UPDATED",
      entityType: "Enrollment",
      entityId: existing.id,
      details: {
        courseId: parsedCourseId,
        courseCode: course.courseCode,
        studentId: parsedStudentId,
        studentName: existing.student.fullName,
        previousGrade: existing.finalNumericalGrade,
        newGrade: score,
        letterGrade,
        gradePoints,
        published: shouldMarkPublished,
        notes: record.gradeNotes,
      },
      ipAddress,
    });

    if (willPublish && tx.notification) {
      await tx.notification.create({
        data: {
          userId: parsedStudentId,
          title: `Final Grade Published: ${course.courseCode}`,
          message: `Your final grade for ${course.courseName} has been published: ${score}% (${letterGrade}, ${gradePoints.toFixed(1)} pts).`,
          type: "GRADE",
          relatedEntityId: parsedCourseId,
        },
      });
    }

    return record;
  });

  return updated;
}

async function publishAllCourseGrades(db = prisma, { courseId, actor, ipAddress = null }) {
  const parsedCourseId = Number(courseId);
  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw new AppError("Invalid course ID", 400);
  }
  const course = await assertCanManageCourseGrades(db, parsedCourseId, actor);
  const policy = await getOrCreateGpaPolicy(db);

  return db.$transaction(async (tx) => {
    const drafts = await tx.enrollment.findMany({
      where: {
        courseId: parsedCourseId,
        isGradePublished: false,
        finalNumericalGrade: { not: null },
      },
    });

    const publishedAt = new Date();
    for (const draft of drafts) {
      const { letterGrade, gradePoints } = resolveGradeFromScale(
        draft.finalNumericalGrade,
        policy.gradingScale
      );
      await tx.enrollment.update({
        where: { id: draft.id },
        data: {
          finalLetterGrade: letterGrade,
          finalGradePoints: gradePoints,
          isGradePublished: true,
          gradePublishedAt: publishedAt,
          gradePublishedById: actor.id,
        },
      });
      await logAuditEvent(tx, {
        userId: actor.id,
        action: "GRADE_PUBLISHED",
        entityType: "Enrollment",
        entityId: draft.id,
        details: {
          courseId: parsedCourseId,
          courseCode: course.courseCode,
          studentId: draft.studentId,
          newGrade: draft.finalNumericalGrade,
          letterGrade,
          gradePoints,
          batch: true,
        },
        ipAddress,
      });
      if (tx.notification) {
        await tx.notification.create({
          data: {
            userId: draft.studentId,
            title: `Final Grade Published: ${course.courseCode}`,
            message: `Your final grade for ${course.courseName} has been published: ${draft.finalNumericalGrade}% (${letterGrade}).`,
            type: "GRADE",
            relatedEntityId: parsedCourseId,
          },
        });
      }
    }

    return { publishedCount: drafts.length };
  });
}

async function recalculateAllPublishedGrades(db = prisma, { actor, ipAddress = null }) {
  const policy = await getOrCreateGpaPolicy(db);

  return db.$transaction(async (tx) => {
    const graded = await tx.enrollment.findMany({
      where: { finalNumericalGrade: { not: null } },
      select: { id: true, finalNumericalGrade: true, finalLetterGrade: true, finalGradePoints: true },
    });

    let updatedCount = 0;
    for (const row of graded) {
      const { letterGrade, gradePoints } = resolveGradeFromScale(
        row.finalNumericalGrade,
        policy.gradingScale
      );
      if (row.finalLetterGrade !== letterGrade || row.finalGradePoints !== gradePoints) {
        await tx.enrollment.update({
          where: { id: row.id },
          data: {
            finalLetterGrade: letterGrade,
            finalGradePoints: gradePoints,
          },
        });
        updatedCount += 1;
      }
    }

    await logAuditEvent(tx, {
      userId: actor.id,
      action: "GPA_POLICY_UPDATED",
      entityType: "GpaPolicy",
      entityId: 1,
      details: { action: "RECALCULATE_ALL", scanned: graded.length, updatedCount },
      ipAddress,
    });

    return { scanned: graded.length, updatedCount };
  });
}

async function getAdminStudentsPerformance(db = prisma, { search = "" } = {}) {
  const policy = await getOrCreateGpaPolicy(db);
  const where = { role: "STUDENT", isActive: true };
  if (search && search.trim()) {
    const term = search.trim();
    where.OR = [
      { fullName: { contains: term, mode: "insensitive" } },
      { email: { contains: term, mode: "insensitive" } },
      { studentNumber: { contains: term, mode: "insensitive" } },
    ];
  }

  const students = await db.user.findMany({
    where,
    select: {
      id: true,
      fullName: true,
      email: true,
      studentNumber: true,
      department: true,
      enrollments: {
        include: {
          course: {
            include: {
              semester: {
                select: {
                  id: true,
                  name: true,
                  startDate: true,
                  endDate: true,
                  isActive: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { fullName: "asc" },
  });

  return students.map((student) => {
    const report = calculateGpaSummary({ enrollments: student.enrollments, policy });
    return {
      studentId: student.id,
      fullName: student.fullName,
      email: student.email,
      studentNumber: student.studentNumber,
      department: student.department,
      cumulativeGpa: report.cumulativeGpa,
      currentSemesterGpa: report.currentSemesterGpa,
      totalCompletedCredits: report.totalCompletedCredits,
      totalRegisteredCredits: report.totalRegisteredCredits,
      completedCoursesCount: report.completedCoursesCount,
      academicStanding: report.academicStanding,
    };
  });
}

export {
  DEFAULT_GRADING_SCALE,
  DEFAULT_STANDING_THRESHOLDS,
  DEFAULT_INCLUDED_STATUSES,
  normalizeBaseCourseCode,
  resolveGradeFromScale,
  resolveAcademicStanding,
  getDefaultPolicy,
  calculateGpaSummary,
  validatePolicyPayload,
  getOrCreateGpaPolicy,
  updateGpaPolicy,
  getStudentGpaReport,
  getCourseGradebook,
  saveCourseGrade,
  publishAllCourseGrades,
  recalculateAllPublishedGrades,
  getAdminStudentsPerformance,
};
