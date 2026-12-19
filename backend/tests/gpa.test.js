import { describe, it } from "node:test";
import assert from "node:assert/strict";
import esmock from "esmock";

import {
  DEFAULT_GRADING_SCALE,
  DEFAULT_STANDING_THRESHOLDS,
  calculateGpaSummary,
  getDefaultPolicy,
  resolveAcademicStanding,
  resolveGradeFromScale,
  validatePolicyPayload,
} from "../src/services/gpa.service.js";

function makeEnrollment({
  id,
  courseId,
  courseCode,
  courseName,
  creditHours = 3,
  sessionType = "Lecture",
  semesterId = 1,
  semesterName = "Fall 2025",
  semesterStart = "2025-09-01",
  isActive = false,
  status = "COMPLETED",
  numericalGrade = null,
  isGradePublished = false,
}) {
  return {
    id,
    status,
    enrollmentDate: new Date(semesterStart),
    finalNumericalGrade: numericalGrade,
    isGradePublished,
    gradePublishedAt: isGradePublished ? new Date(semesterStart) : null,
    course: {
      id: courseId,
      courseCode,
      courseName,
      creditHours,
      sessionType,
      semester: {
        id: semesterId,
        name: semesterName,
        startDate: new Date(semesterStart),
        endDate: new Date(semesterStart),
        isActive,
      },
    },
  };
}

describe("GPA Grading Scale & Standing Resolution", () => {
  it("maps the full default 12-band 4.0 grading scale accurately", () => {
    assert.deepEqual(resolveGradeFromScale(96), { letterGrade: "A", gradePoints: 4.0 });
    assert.deepEqual(resolveGradeFromScale(91), { letterGrade: "A-", gradePoints: 3.7 });
    assert.deepEqual(resolveGradeFromScale(88), { letterGrade: "B+", gradePoints: 3.3 });
    assert.deepEqual(resolveGradeFromScale(85), { letterGrade: "B", gradePoints: 3.0 });
    assert.deepEqual(resolveGradeFromScale(81), { letterGrade: "B-", gradePoints: 2.7 });
    assert.deepEqual(resolveGradeFromScale(78), { letterGrade: "C+", gradePoints: 2.3 });
    assert.deepEqual(resolveGradeFromScale(75), { letterGrade: "C", gradePoints: 2.0 });
    assert.deepEqual(resolveGradeFromScale(71), { letterGrade: "C-", gradePoints: 1.7 });
    assert.deepEqual(resolveGradeFromScale(68), { letterGrade: "D+", gradePoints: 1.3 });
    assert.deepEqual(resolveGradeFromScale(64), { letterGrade: "D", gradePoints: 1.0 });
    assert.deepEqual(resolveGradeFromScale(61), { letterGrade: "D-", gradePoints: 0.7 });
    assert.deepEqual(resolveGradeFromScale(42), { letterGrade: "F", gradePoints: 0.0 });
  });

  it("rejects out-of-range grades (<0 or >100)", () => {
    assert.throws(() => resolveGradeFromScale(-5));
    assert.throws(() => resolveGradeFromScale(101));
  });

  it("determines academic standing accurately across thresholds", () => {
    assert.equal(resolveAcademicStanding(3.75, DEFAULT_STANDING_THRESHOLDS).label, "Excellent");
    assert.equal(resolveAcademicStanding(3.25, DEFAULT_STANDING_THRESHOLDS).label, "Very Good");
    assert.equal(resolveAcademicStanding(2.45, DEFAULT_STANDING_THRESHOLDS).label, "Good");
    assert.equal(resolveAcademicStanding(1.5, DEFAULT_STANDING_THRESHOLDS).label, "Academic Warning");
    assert.equal(resolveAcademicStanding(null, DEFAULT_STANDING_THRESHOLDS).label, "Not Yet Standing");
  });
});

describe("GPA Calculation Engine", () => {
  it("computes the exact worked example accurately (12 + 9.9 + 12 + 11.1 = 45.0 / 13 = 3.46)", () => {
    const enrollments = [
      makeEnrollment({ id: 1, courseId: 1, courseCode: "CS102", courseName: "Programming II", creditHours: 3, numericalGrade: 95, isGradePublished: true }),
      makeEnrollment({ id: 2, courseId: 2, courseCode: "CS205", courseName: "Database Systems", creditHours: 3, numericalGrade: 88, isGradePublished: true }),
      makeEnrollment({ id: 3, courseId: 3, courseCode: "MTH101", courseName: "Mathematics", creditHours: 4, numericalGrade: 85, isGradePublished: true }),
      makeEnrollment({ id: 4, courseId: 4, courseCode: "SWE301", courseName: "Software Engineering", creditHours: 3, numericalGrade: 91, isGradePublished: true }),
    ];

    const report = calculateGpaSummary({ enrollments, policy: getDefaultPolicy() });
    assert.equal(report.totalQualityPoints, 45.0);
    assert.equal(report.totalGpaCredits, 13);
    assert.equal(report.totalCompletedCredits, 13);
    assert.equal(report.completedCoursesCount, 4);
    assert.equal(report.currentSemesterGpa, 3.46);
    assert.equal(report.cumulativeGpa, 3.46);
    assert.equal(report.academicStanding.label, "Very Good");
  });

  it("computes weighted CGPA across multiple semesters without averaging semester GPAs", () => {
    const enrollments = [
      // Semester 1: 1 course, 3 credits, A (4.0) -> sem GPA = 4.00
      makeEnrollment({ id: 1, courseId: 1, courseCode: "CS101", courseName: "Intro", creditHours: 3, semesterId: 1, semesterName: "Fall 2025", semesterStart: "2025-09-01", numericalGrade: 95, isGradePublished: true }),
      // Semester 2: 3 courses, 9 credits, C (2.0) -> sem GPA = 2.00
      makeEnrollment({ id: 2, courseId: 2, courseCode: "CS201", courseName: "DSA", creditHours: 3, semesterId: 2, semesterName: "Spring 2026", semesterStart: "2026-02-01", numericalGrade: 75, isGradePublished: true }),
      makeEnrollment({ id: 3, courseId: 3, courseCode: "CS202", courseName: "OS", creditHours: 3, semesterId: 2, semesterName: "Spring 2026", semesterStart: "2026-02-01", numericalGrade: 74, isGradePublished: true }),
      makeEnrollment({ id: 4, courseId: 4, courseCode: "CS203", courseName: "Networks", creditHours: 3, semesterId: 2, semesterName: "Spring 2026", semesterStart: "2026-02-01", numericalGrade: 73, isGradePublished: true }),
    ];

    const report = calculateGpaSummary({ enrollments, policy: getDefaultPolicy() });
    // True weighted CGPA: (3*4 + 9*2) / 12 = 30 / 12 = 2.50 (NOT (4+2)/2 = 3.00!)
    assert.equal(report.semesters[0].semesterGpa, 4.0);
    assert.equal(report.semesters[1].semesterGpa, 2.0);
    assert.equal(report.cumulativeGpa, 2.5);
  });

  it("excludes unpublished/draft grades and courses without final grades", () => {
    const enrollments = [
      makeEnrollment({ id: 1, courseId: 1, courseCode: "CS101", courseName: "Intro", creditHours: 3, numericalGrade: 94, isGradePublished: true }),
      makeEnrollment({ id: 2, courseId: 2, courseCode: "CS102", courseName: "Draft Course", creditHours: 3, numericalGrade: 50, isGradePublished: false }),
      makeEnrollment({ id: 3, courseId: 3, courseCode: "CS103", courseName: "No Grade Yet", creditHours: 4, numericalGrade: null, isGradePublished: false }),
    ];

    const report = calculateGpaSummary({ enrollments, policy: getDefaultPolicy() });
    assert.equal(report.cumulativeGpa, 4.0);
    assert.equal(report.totalCompletedCredits, 3);
    assert.equal(report.totalRegisteredCredits, 10);
    assert.equal(report.completedCoursesCount, 1);
  });

  it("handles failed courses according to includeFailedInGpa policy", () => {
    const enrollments = [
      makeEnrollment({ id: 1, courseId: 1, courseCode: "CS101", courseName: "Pass", creditHours: 3, numericalGrade: 95, isGradePublished: true }),
      makeEnrollment({ id: 2, courseId: 2, courseCode: "CS102", courseName: "Fail", creditHours: 3, numericalGrade: 45, isGradePublished: true }),
    ];

    const included = calculateGpaSummary({
      enrollments,
      policy: { ...getDefaultPolicy(), includeFailedInGpa: true },
    });
    assert.equal(included.cumulativeGpa, 2.0);
    assert.equal(included.totalCompletedCredits, 3);
    assert.equal(included.totalGpaCredits, 6);

    const excluded = calculateGpaSummary({
      enrollments,
      policy: { ...getDefaultPolicy(), includeFailedInGpa: false },
    });
    assert.equal(excluded.cumulativeGpa, 4.0);
    assert.equal(excluded.totalCompletedCredits, 3);
    assert.equal(excluded.totalGpaCredits, 3);
  });

  it("supports all 3 repeat policies (REPLACE_LATEST, REPLACE_HIGHEST, COUNT_BOTH)", () => {
    const enrollments = [
      // Attempt 1 (Fall 2025): CS101 = F (0.0)
      makeEnrollment({ id: 1, courseId: 1, courseCode: "CS101", courseName: "Intro", creditHours: 3, semesterId: 1, semesterName: "Fall 2025", semesterStart: "2025-09-01", numericalGrade: 50, isGradePublished: true }),
      // Attempt 2 (Spring 2026): CS101 = A (4.0)
      makeEnrollment({ id: 2, courseId: 2, courseCode: "CS101-SEC2", courseName: "Intro", creditHours: 3, semesterId: 2, semesterName: "Spring 2026", semesterStart: "2026-02-01", numericalGrade: 95, isGradePublished: true }),
    ];

    const replaceLatest = calculateGpaSummary({
      enrollments,
      policy: { ...getDefaultPolicy(), repeatPolicy: "REPLACE_LATEST" },
    });
    assert.equal(replaceLatest.cumulativeGpa, 4.0);
    assert.equal(replaceLatest.totalGpaCredits, 3);

    const countBoth = calculateGpaSummary({
      enrollments,
      policy: { ...getDefaultPolicy(), repeatPolicy: "COUNT_BOTH" },
    });
    assert.equal(countBoth.cumulativeGpa, 2.0);
    assert.equal(countBoth.totalGpaCredits, 6);

    // Reverse scenario: later attempt lower than earlier attempt
    const lowered = [
      makeEnrollment({ id: 1, courseId: 1, courseCode: "CS101", courseName: "Intro", creditHours: 3, semesterId: 1, semesterName: "Fall 2025", semesterStart: "2025-09-01", numericalGrade: 85, isGradePublished: true }),
      makeEnrollment({ id: 2, courseId: 2, courseCode: "CS101-SEC2", courseName: "Intro", creditHours: 3, semesterId: 2, semesterName: "Spring 2026", semesterStart: "2026-02-01", numericalGrade: 75, isGradePublished: true }),
    ];
    const replaceHighest = calculateGpaSummary({
      enrollments: lowered,
      policy: { ...getDefaultPolicy(), repeatPolicy: "REPLACE_HIGHEST" },
    });
    assert.equal(replaceHighest.cumulativeGpa, 3.0);

    const latestLower = calculateGpaSummary({
      enrollments: lowered,
      policy: { ...getDefaultPolicy(), repeatPolicy: "REPLACE_LATEST" },
    });
    assert.equal(latestLower.cumulativeGpa, 2.0);
  });

  it("handles empty semesters cleanly and ignores Lab/Tutorial duplicate credit hours", () => {
    const reportEmpty = calculateGpaSummary({ enrollments: [], policy: getDefaultPolicy() });
    assert.equal(reportEmpty.cumulativeGpa, null);
    assert.equal(reportEmpty.currentSemesterGpa, null);
    assert.equal(reportEmpty.semesters.length, 0);

    const withLab = [
      makeEnrollment({ id: 1, courseId: 1, courseCode: "CS101", courseName: "Intro", creditHours: 3, sessionType: "Lecture", numericalGrade: 95, isGradePublished: true }),
      makeEnrollment({ id: 2, courseId: 2, courseCode: "CS101-LAB1", courseName: "Intro Lab", creditHours: 3, sessionType: "Lab", numericalGrade: 60, isGradePublished: true }),
    ];
    const reportLab = calculateGpaSummary({ enrollments: withLab, policy: getDefaultPolicy() });
    assert.equal(reportLab.totalGpaCredits, 3);
    assert.equal(reportLab.cumulativeGpa, 4.0);
  });

  it("reflects changes to previously published grades and custom grading scales", () => {
    const customScale = [
      { letter: "A", minScore: 90, maxScore: 100, points: 4.0 },
      { letter: "B", minScore: 80, maxScore: 89.99, points: 3.0 },
      { letter: "F", minScore: 0, maxScore: 79.99, points: 0.0 },
    ];
    const enrollments = [
      makeEnrollment({ id: 1, courseId: 1, courseCode: "CS101", courseName: "Intro", creditHours: 3, numericalGrade: 91, isGradePublished: true }),
    ];

    const customReport = calculateGpaSummary({
      enrollments,
      policy: { ...getDefaultPolicy(), gradingScale: customScale },
    });
    assert.equal(customReport.cumulativeGpa, 4.0);
    assert.equal(customReport.semesters[0].courses[0].letterGrade, "A");

    // Grade later revised downward to 82 -> B (3.0)
    enrollments[0].finalNumericalGrade = 82;
    const updatedReport = calculateGpaSummary({
      enrollments,
      policy: { ...getDefaultPolicy(), gradingScale: customScale },
    });
    assert.equal(updatedReport.cumulativeGpa, 3.0);
    assert.equal(updatedReport.semesters[0].courses[0].letterGrade, "B");
  });

  it("validates policy payload constraints", () => {
    assert.throws(() =>
      validatePolicyPayload({
        gradingScale: [{ letter: "A", minScore: 95, maxScore: 80, points: 4.0 }],
      })
    );
    assert.throws(() =>
      validatePolicyPayload({
        gradingScale: DEFAULT_GRADING_SCALE,
        repeatPolicy: "INVALID_MODE",
      })
    );
    assert.throws(() =>
      validatePolicyPayload({
        gradingScale: DEFAULT_GRADING_SCALE,
        includedStatuses: [],
      })
    );
  });
});

describe("GPA Gradebook Authorization, Notifications & Audit Logging", () => {
  it("forbids an unassigned doctor or student from modifying grades (403)", async () => {
    const prismaMock = {
      course: {
        async findUnique() {
          return { id: 1, courseCode: "CS101", courseName: "Intro", doctorId: 2, creditHours: 3, sessionType: "Lecture" };
        },
      },
    };
    const { saveCourseGrade } = await esmock("../src/services/gpa.service.js", {
      "../src/config/prisma.js": { default: prismaMock },
    });

    await assert.rejects(
      () =>
        saveCourseGrade(prismaMock, {
          courseId: 1,
          studentId: 10,
          numericalGrade: 90,
          publish: true,
          actor: { id: 99, role: "DOCTOR" },
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        saveCourseGrade(prismaMock, {
          courseId: 1,
          studentId: 10,
          numericalGrade: 100,
          publish: true,
          actor: { id: 10, role: "STUDENT" },
        }),
      (err) => err.statusCode === 403
    );
  });

  it("publishes a grade, writes an AuditLog entry, and notifies the student", async () => {
    const audits = [];
    const notifications = [];
    let updatedData = null;

    const tx = {
      enrollment: {
        async findUnique() {
          return {
            id: 77,
            studentId: 10,
            courseId: 1,
            finalNumericalGrade: 80,
            isGradePublished: false,
            gradePublishedAt: null,
            gradeNotes: null,
            student: { id: 10, fullName: "Student One", email: "s@u.edu" },
          };
        },
        async update({ data }) {
          updatedData = data;
          return { id: 77, ...data };
        },
      },
      auditLog: {
        async create({ data }) {
          audits.push(data);
          return data;
        },
      },
      notification: {
        async create({ data }) {
          notifications.push(data);
          return data;
        },
      },
    };

    const prismaMock = {
      course: {
        async findUnique() {
          return { id: 1, courseCode: "CS101", courseName: "Intro", doctorId: 2, creditHours: 3, sessionType: "Lecture" };
        },
      },
      gpaPolicy: {
        async findUnique() {
          return getDefaultPolicy();
        },
      },
      $transaction: async (fn) => fn(tx),
    };

    const { saveCourseGrade } = await esmock("../src/services/gpa.service.js", {
      "../src/config/prisma.js": { default: prismaMock },
    });

    const result = await saveCourseGrade(prismaMock, {
      courseId: 1,
      studentId: 10,
      numericalGrade: 93,
      publish: true,
      notes: "Great final project",
      actor: { id: 2, role: "DOCTOR" },
      ipAddress: "127.0.0.1",
    });

    assert.equal(result.finalLetterGrade, "A");
    assert.equal(result.finalGradePoints, 4.0);
    assert.equal(updatedData.isGradePublished, true);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "GRADE_PUBLISHED");
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].userId, 10);
  });
});
