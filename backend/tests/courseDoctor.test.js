import { describe, it } from "node:test";
import assert from "node:assert/strict";
import courseService from "../src/services/course.service.js";

describe("Admin Course Doctor Assignment", () => {
  it("assigns a valid active doctor to an existing course", async () => {
    let savedDoctorId = undefined;
    const fakeDb = {
      course: {
        findUnique: async () => ({ id: 10 }),
        update: async ({ data }) => {
          savedDoctorId = data.doctorId;
          return {
            id: 10,
            courseCode: "CS101",
            courseName: "Intro to CS",
            description: null,
            capacity: 30,
            status: "ACTIVE",
            sessionType: "Lecture",
            sectionNumber: "1",
            daysOfWeek: null,
            startTime: null,
            endTime: null,
            sessionsPerWeek: 1,
            room: null,
            startDate: null,
            endDate: null,
            doctor: { id: 5, fullName: "Dr. Ali", email: "ali@uni.edu", avatarUrl: null },
            semester: null,
            _count: { enrollments: 4 },
          };
        },
      },
      user: {
        findUnique: async () => ({ id: 5, role: "DOCTOR", isActive: true }),
      },
    };

    const result = await courseService.assignCourseDoctor(10, 5, fakeDb);
    assert.equal(savedDoctorId, 5);
    assert.equal(result.doctor.fullName, "Dr. Ali");
    assert.equal(result.enrolledCount, 4);
  });

  it("clears the assigned doctor when doctorId is null or empty", async () => {
    let savedDoctorId = 99;
    const fakeDb = {
      course: {
        findUnique: async () => ({ id: 10 }),
        update: async ({ data }) => {
          savedDoctorId = data.doctorId;
          return {
            id: 10,
            courseCode: "CS101",
            courseName: "Intro to CS",
            description: null,
            capacity: 30,
            status: "ACTIVE",
            sessionType: "Lecture",
            sectionNumber: "1",
            daysOfWeek: null,
            startTime: null,
            endTime: null,
            sessionsPerWeek: 1,
            room: null,
            startDate: null,
            endDate: null,
            doctor: null,
            semester: null,
            _count: { enrollments: 0 },
          };
        },
      },
    };

    const result = await courseService.assignCourseDoctor(10, null, fakeDb);
    assert.equal(savedDoctorId, null);
    assert.equal(result.doctor, null);
  });

  it("rejects assigning a non-doctor or inactive user (400)", async () => {
    const fakeDb = {
      course: { findUnique: async () => ({ id: 10 }) },
      user: { findUnique: async () => ({ id: 7, role: "STUDENT", isActive: true }) },
    };

    await assert.rejects(
      () => courseService.assignCourseDoctor(10, 7, fakeDb),
      (err) => err.statusCode === 400
    );
  });

  it("throws 404 when course does not exist", async () => {
    const fakeDb = {
      course: { findUnique: async () => null },
    };

    await assert.rejects(
      () => courseService.assignCourseDoctor(999, 5, fakeDb),
      (err) => err.statusCode === 404
    );
  });
});
