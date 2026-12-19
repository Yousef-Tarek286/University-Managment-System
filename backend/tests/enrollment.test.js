import { describe, it } from "node:test";
import assert from "node:assert/strict";
import esmock from "esmock";

describe("Enrollment & Section Matching Rules", () => {
  function createEnrollmentPrisma({
    courseRow,
    existingEnrollments = [],
    semester = { id: 1, name: "Fall 2026", isActive: true, registrationOpen: true },
    enrolledCount = 0,
    specificEnrollment = null,
  }) {
    const tx = {
      $queryRaw: async () => (courseRow ? [courseRow] : []),
      semester: {
        async findUnique() {
          return semester;
        },
      },
      enrollment: {
        async findMany() {
          return existingEnrollments;
        },
        async findUnique() {
          return specificEnrollment;
        },
        async count() {
          return enrolledCount;
        },
        async create({ data }) {
          return { id: 50, ...data, course: courseRow };
        },
      },
    };
    return {
      $transaction: async (fn) => fn(tx),
    };
  }

  it("rejects invalid courseId with 400", async () => {
    const prismaMock = createEnrollmentPrisma({ courseRow: null });
    const { registerForCourse } = await esmock(
      "../src/services/enrollment.service.js",
      { "../src/config/prisma.js": { default: prismaMock } }
    );

    await assert.rejects(
      () => registerForCourse({ studentId: 1, courseId: "abc" }),
      (err) => err.statusCode === 400
    );
  });

  it("rejects enrolling in an archived course", async () => {
    const prismaMock = createEnrollmentPrisma({
      courseRow: {
        id: 1,
        courseName: "Old Course",
        courseCode: "OLD-101",
        capacity: 30,
        status: "ARCHIVED",
        semesterId: 1,
        sessionType: "Lecture",
        sectionNumber: "1",
      },
    });
    const { registerForCourse } = await esmock(
      "../src/services/enrollment.service.js",
      { "../src/config/prisma.js": { default: prismaMock } }
    );

    await assert.rejects(
      () => registerForCourse({ studentId: 1, courseId: 1 }),
      (err) => err.statusCode === 400
    );
  });

  it("rejects enrolling in a second Lecture section of the same course", async () => {
    const prismaMock = createEnrollmentPrisma({
      courseRow: {
        id: 2,
        courseName: "CS101 Lecture 2",
        courseCode: "CS101-SEC2",
        capacity: 30,
        status: "ACTIVE",
        semesterId: 1,
        sessionType: "Lecture",
        sectionNumber: "2",
      },
      existingEnrollments: [
        {
          status: "ENROLLED",
          course: {
            id: 1,
            courseCode: "CS101",
            sessionType: "Lecture",
            sectionNumber: "1",
          },
        },
      ],
    });
    const { registerForCourse } = await esmock(
      "../src/services/enrollment.service.js",
      { "../src/config/prisma.js": { default: prismaMock } }
    );

    await assert.rejects(
      () => registerForCourse({ studentId: 1, courseId: 2 }),
      (err) => err.statusCode === 409
    );
  });

  it("blocks enrolling in Lab #2 when student is enrolled in Lecture #1", async () => {
    const prismaMock = createEnrollmentPrisma({
      courseRow: {
        id: 4,
        courseName: "CS101 Lab 2",
        courseCode: "CS101-LAB2",
        capacity: 20,
        status: "ACTIVE",
        semesterId: 1,
        sessionType: "Lab",
        sectionNumber: "2",
      },
      existingEnrollments: [
        {
          status: "ENROLLED",
          course: {
            id: 1,
            courseCode: "CS101",
            sessionType: "Lecture",
            sectionNumber: "1",
          },
        },
      ],
    });
    const { registerForCourse } = await esmock(
      "../src/services/enrollment.service.js",
      { "../src/config/prisma.js": { default: prismaMock } }
    );

    await assert.rejects(
      () => registerForCourse({ studentId: 1, courseId: 4 }),
      (err) => err.statusCode === 400
    );
  });
});
