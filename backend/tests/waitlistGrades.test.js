import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  aggregateStudentGrades,
  dropCourse,
  joinWaitlist,
  leaveWaitlist,
} from "../src/services/enrollment.service.js";
import AppError from "../src/utils/AppError.js";

describe("Waitlist Capacity & Edge Cases", () => {
  it("rejects joining waitlist when seats are still available (400)", async () => {
    const fakeDb = {
      $transaction: async (fn) =>
        fn({
          course: {
            findUnique: async () => ({
              id: 1,
              courseCode: "CS101",
              capacity: 30,
              status: "ACTIVE",
              semester: { registrationOpen: true },
            }),
          },
          enrollment: {
            findUnique: async () => null,
            count: async () => 20, // 10 seats still left
          },
        }),
    };

    await assert.rejects(
      () => joinWaitlist({ studentId: 3, courseId: 1 }, fakeDb),
      (err) => err instanceof AppError && err.statusCode === 400
    );
  });

  it("rejects duplicate waitlist join (409)", async () => {
    const fakeDb = {
      $transaction: async (fn) =>
        fn({
          course: {
            findUnique: async () => ({
              id: 1,
              courseCode: "CS101",
              capacity: 30,
              status: "ACTIVE",
              semester: { registrationOpen: true },
            }),
          },
          enrollment: {
            findUnique: async () => ({ id: 88, status: "WAITLISTED" }),
          },
        }),
    };

    await assert.rejects(
      () => joinWaitlist({ studentId: 3, courseId: 1 }, fakeDb),
      (err) => err instanceof AppError && err.statusCode === 409
    );
  });

  it("adds student to waitlist with FIFO position when course is full", async () => {
    const createdDate = new Date("2026-12-09T01:00:00Z");
    const fakeDb = {
      $transaction: async (fn) =>
        fn({
          course: {
            findUnique: async () => ({
              id: 1,
              courseCode: "CS101",
              capacity: 30,
              status: "ACTIVE",
              sessionType: "Lecture",
              sectionNumber: "1",
              semester: { registrationOpen: true },
            }),
          },
          enrollment: {
            findUnique: async () => null,
            findMany: async () => [],
            count: async (args) => {
              if (args?.where?.status === "ENROLLED") return 30; // Full!
              return 2; // 2nd in FIFO waitlist
            },
            create: async () => ({
              id: 105,
              studentId: 3,
              courseId: 1,
              status: "WAITLISTED",
              enrollmentDate: createdDate,
            }),
          },
        }),
    };

    const result = await joinWaitlist({ studentId: 3, courseId: 1 }, fakeDb);
    assert.equal(result.status, "WAITLISTED");
    assert.equal(result.position, 2);
    assert.equal(result.courseCode, "CS101");
  });

  it("auto-promotes oldest waitlisted student and creates notification on drop", async () => {
    let notifiedUserId = null;
    let promotedId = null;

    const fakeDb = {
      $transaction: async (fn) =>
        fn({
          enrollment: {
            findUnique: async () => ({
              id: 50,
              studentId: 3,
              courseId: 1,
              status: "ENROLLED",
              course: {
                id: 1,
                courseCode: "CS101",
                courseName: "Intro to CS",
                capacity: 30,
                semester: { registrationOpen: true },
              },
            }),
            update: async ({ where, data }) => {
              if (where.id === 51 && data.status === "ENROLLED") {
                promotedId = where.id;
              }
              return { id: where.id, courseId: 1, status: data.status };
            },
            count: async () => 29, // seat opened after drop
            findFirst: async () => ({ id: 51, studentId: 9 }),
          },
          notification: {
            create: async ({ data }) => {
              notifiedUserId = data.userId;
              return { id: 1, ...data };
            },
          },
        }),
    };

    const result = await dropCourse({ enrollmentId: 50, studentId: 3 }, fakeDb);
    assert.equal(result.status, "DROPPED");
    assert.equal(promotedId, 51);
    assert.equal(notifiedUserId, 9);
    assert.equal(result.promotedStudentId, 9);
  });

  it("allows a waitlisted student to leave the waitlist cleanly", async () => {
    let updatedStatus = null;
    const fakeDb = {
      enrollment: {
        findUnique: async () => ({
          id: 77,
          status: "WAITLISTED",
          course: { courseCode: "CS101" },
        }),
        update: async ({ data }) => {
          updatedStatus = data.status;
          return { id: 77, status: data.status };
        },
      },
    };

    const res = await leaveWaitlist({ studentId: 3, courseId: 1 }, fakeDb);
    assert.equal(res.status, "DROPPED");
    assert.equal(updatedStatus, "DROPPED");
  });

  it("throws 404 when leaving a waitlist the student is not on", async () => {
    const fakeDb = {
      enrollment: {
        findUnique: async () => null,
      },
    };

    await assert.rejects(
      () => leaveWaitlist({ studentId: 3, courseId: 1 }, fakeDb),
      (err) => err instanceof AppError && err.statusCode === 404
    );
  });
});

describe("Grade Aggregation", () => {
  it("computes per-course quiz totals, letter grades, and overall average", () => {
    const enrollments = [
      { course: { id: 1, courseCode: "CS101", courseName: "Intro to CS" } },
      { course: { id: 2, courseCode: "CS201", courseName: "Data Structures" } },
      { course: { id: 3, courseCode: "MATH101", courseName: "Calculus I" } },
    ];
    const quizzes = [
      { id: 10, courseId: 1, totalMarks: 10 },
      { id: 11, courseId: 1, totalMarks: 10 },
      { id: 12, courseId: 2, totalMarks: 20 },
    ];
    const attempts = [
      { quizId: 10, score: 9 },
      { quizId: 11, score: 9 },
      { quizId: 12, score: 16 },
    ];

    const summary = aggregateStudentGrades(enrollments, quizzes, attempts);

    assert.equal(summary.gradedCoursesCount, 2);
    assert.equal(summary.overallAverage, 85);

    const cs101 = summary.courses.find((c) => c.courseCode === "CS101");
    assert.equal(cs101.earnedMarks, 18);
    assert.equal(cs101.possibleMarks, 20);
    assert.equal(cs101.percentage, 90);
    assert.equal(cs101.letterGrade, "A");

    const cs201 = summary.courses.find((c) => c.courseCode === "CS201");
    assert.equal(cs201.percentage, 80);
    assert.equal(cs201.letterGrade, "B");

    const math = summary.courses.find((c) => c.courseCode === "MATH101");
    assert.equal(math.percentage, null);
    assert.equal(math.letterGrade, "N/A");
  });

  it("aggregates multiple attempts by gradingMethod, hides unreleased scores, and includes assignments", () => {
    const enrollments = [
      { course: { id: 1, courseCode: "CS101", courseName: "Intro to CS" } },
    ];
    const futureClose = new Date(Date.now() + 60_000);
    const quizzes = [
      {
        id: 10,
        courseId: 1,
        title: "Midterm Quiz",
        totalMarks: 20,
        gradingMethod: "HIGHEST",
        showScoreWhen: "IMMEDIATE",
        status: "PUBLISHED",
        endDate: futureClose,
      },
      {
        id: 11,
        courseId: 1,
        title: "Hidden Quiz",
        totalMarks: 20,
        gradingMethod: "HIGHEST",
        showScoreWhen: "AFTER_CLOSE",
        status: "PUBLISHED",
        endDate: futureClose,
      },
    ];
    const attempts = [
      { quizId: 10, attemptNumber: 1, status: "GRADED", isPreview: false, score: 12 },
      { quizId: 10, attemptNumber: 2, status: "GRADED", isPreview: false, score: 16 },
      { quizId: 10, attemptNumber: 3, status: "GRADED", isPreview: true, score: 20 },
      { quizId: 11, attemptNumber: 1, status: "GRADED", isPreview: false, score: 18 },
    ];
    const assignments = [
      { id: 100, courseId: 1, title: "Lab Report 1", maxScore: 30 },
    ];
    const submissions = [
      { assignmentId: 100, score: 24 },
    ];

    const summary = aggregateStudentGrades(
      enrollments,
      quizzes,
      attempts,
      assignments,
      submissions
    );

    const cs101 = summary.courses[0];
    assert.equal(cs101.quizzesAttempted, 1);
    assert.equal(cs101.assignmentsGraded, 1);
    // 16 (highest non-preview of quiz 10) + 24 (assignment 100) = 40 / 50 = 80%
    assert.equal(cs101.earnedMarks, 40);
    assert.equal(cs101.possibleMarks, 50);
    assert.equal(cs101.percentage, 80);
    assert.equal(cs101.letterGrade, "B");
    assert.equal(cs101.assessments.length, 2);
  });
});
