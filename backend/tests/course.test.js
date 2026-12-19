import { describe, it } from "node:test";
import assert from "node:assert/strict";
import esmock from "esmock";

describe("Course, Semester & Room Service", () => {
  function createCoursePrisma({
    courses = [],
    rooms = [],
    enrollments = [],
    existingCourseByCode = null,
    doctor = { id: 5, role: "DOCTOR", isActive: true },
    semester = {
      id: 1,
      startDate: new Date("2026-09-01"),
      endDate: new Date("2026-12-20"),
    },
  } = {}) {
    const audits = [];
    const prismaMock = {
      course: {
        async findMany() {
          return courses;
        },
        async findUnique({ where }) {
          if (where.courseCode) return existingCourseByCode;
          return courses.find((c) => c.id === where.id) || null;
        },
        async create({ data }) {
          return {
            id: 100,
            ...data,
            status: "ACTIVE",
            doctor: doctor ? { id: doctor.id, fullName: "Dr. Test", email: "d@u.edu", avatarUrl: null } : null,
            semester: semester ? { id: semester.id, name: "Fall 2026", isActive: true, registrationOpen: true } : null,
            _count: { enrollments: 0 },
          };
        },
        async update({ where, data }) {
          return { id: where.id, courseName: "Test Course", courseCode: "CS101", ...data };
        },
      },
      enrollment: {
        async groupBy() {
          return [];
        },
        async findUnique({ where }) {
          return (
            enrollments.find(
              (e) =>
                e.studentId === where.studentId_courseId.studentId &&
                e.courseId === where.studentId_courseId.courseId
            ) || null
          );
        },
      },
      semester: {
        async findUnique({ where }) {
          return semester && semester.id === where.id ? semester : null;
        },
      },
      user: {
        async findUnique({ where }) {
          return doctor && doctor.id === where.id ? doctor : null;
        },
      },
      room: {
        async count() {
          return rooms.length;
        },
        async createMany({ data }) {
          rooms.push(...data);
        },
        async findMany() {
          return rooms;
        },
      },
      $transaction: async (fn) => fn(prismaMock),
    };
    const auditMock = {
      logAuditEvent: async (_db, payload) => {
        audits.push(payload);
      },
    };
    return { prismaMock, auditMock, audits };
  }

  it("computes remainingSeats and waitlistCount in getAvailableCourses", async () => {
    const { prismaMock, auditMock } = createCoursePrisma({
      courses: [
        {
          id: 1,
          courseName: "Algorithms",
          courseCode: "CS201",
          description: null,
          capacity: 30,
          status: "ACTIVE",
          sessionType: "Lecture",
          sectionNumber: "1",
          _count: { enrollments: 22 },
          doctor: null,
          semester: null,
        },
      ],
    });
    const { default: courseService } = await esmock(
      "../src/services/course.service.js",
      {
        "../src/config/prisma.js": { default: prismaMock },
        "../src/services/auditLogService.js": auditMock,
      }
    );

    const list = await courseService.getAvailableCourses();
    assert.equal(list.length, 1);
    assert.equal(list[0].remainingSeats, 8);
    assert.equal(list[0].waitlistCount, 0);
  });

  it("forbids unenrolled students and unassigned doctors from getCourseById", async () => {
    const { prismaMock, auditMock } = createCoursePrisma({
      courses: [
        {
          id: 1,
          courseName: "Databases",
          courseCode: "CS301",
          capacity: 25,
          status: "ACTIVE",
          doctor: { id: 5, fullName: "Dr. A", email: "a@u.edu", avatarUrl: null },
          semester: null,
          _count: { enrollments: 10 },
        },
      ],
      enrollments: [],
    });
    const { default: courseService } = await esmock(
      "../src/services/course.service.js",
      {
        "../src/config/prisma.js": { default: prismaMock },
        "../src/services/auditLogService.js": auditMock,
      }
    );

    await assert.rejects(
      () => courseService.getCourseById(1, { id: 99, role: "STUDENT" }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () => courseService.getCourseById(1, { id: 42, role: "DOCTOR" }),
      (err) => err.statusCode === 403
    );
  });

  it("validates required fields, positive capacity, and duplicate courseCode in createCourse", async () => {
    const { prismaMock, auditMock } = createCoursePrisma({
      existingCourseByCode: { id: 7 },
    });
    const { default: courseService } = await esmock(
      "../src/services/course.service.js",
      {
        "../src/config/prisma.js": { default: prismaMock },
        "../src/services/auditLogService.js": auditMock,
      }
    );

    await assert.rejects(
      () => courseService.createCourse({ courseName: "", courseCode: "CS101" }),
      (err) => err.statusCode === 400
    );
    await assert.rejects(
      () =>
        courseService.createCourse({
          courseName: "Test",
          courseCode: "CS101",
          capacity: 0,
        }),
      (err) => err.statusCode === 400
    );
    await assert.rejects(
      () =>
        courseService.createCourse({
          courseName: "Duplicate",
          courseCode: "cs101",
          capacity: 30,
        }),
      (err) => err.statusCode === 409
    );
  });

  it("seeds preset rooms automatically when Room table is empty", async () => {
    const { prismaMock, auditMock } = createCoursePrisma({ rooms: [] });
    const { default: courseService } = await esmock(
      "../src/services/course.service.js",
      {
        "../src/config/prisma.js": { default: prismaMock },
        "../src/services/auditLogService.js": auditMock,
      }
    );

    const rooms = await courseService.getRooms();
    assert.equal(rooms.length >= 10, true);
    assert.equal(rooms.some((r) => r.name === "Hall A"), true);
    assert.equal(rooms.some((r) => r.type === "Lab"), true);
  });
});
