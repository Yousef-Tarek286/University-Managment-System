
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import esmock from "esmock";

const prisma = {
  course: { findUnique: async () => null },
  enrollment: { findUnique: async () => null },
  assignment: {
    create: async () => null,
    findUnique: async () => null,
    findMany: async () => [],
  },
  submission: {
    create: async () => null,
    findUnique: async () => null,
    findMany: async () => [],
  },
};

const azure = {
  uploadBlob: async () => {},
  getBlobDownloadSasUrl: async () => "https://example.test/download",
  deleteBlob: async () => {},
};

const service = await esmock("../src/services/assignment.service.js", {
  "../src/config/prisma.js": { default: prisma },
  "../src/config/azureStorage.js": azure,
});

const futureDate = () => new Date(Date.now() + 86400000);

describe("Assignment service", () => {
  beforeEach(() => {
    prisma.course.findUnique = async () => ({
      id: 1,
      doctorId: 10,
    });

    prisma.enrollment.findUnique = async () => ({
      status: "ENROLLED",
    });

    prisma.assignment.create = async ({ data }) => ({
      id: 100,
      ...data,
    });
  });

  describe("createAssignment", () => {
    it("creates an assignment for the doctor assigned to the course", async () => {
      const result = await service.createAssignment({
        courseId: 1,
        title: "Software Engineering Project",
        description: "Submit your project",
        dueDate: futureDate(),
        maxScore: 100,
        requester: { id: 10, role: "DOCTOR" },
      });

      assert.equal(result.id, 100);
      assert.equal(result.title, "Software Engineering Project");
      assert.equal(result.courseId, 1);
      assert.equal(result.maxScore, 100);
    });

    it("rejects an empty assignment title", async () => {
      await assert.rejects(
        service.createAssignment({
          courseId: 1,
          title: "   ",
          dueDate: futureDate(),
          maxScore: 100,
          requester: { id: 10, role: "DOCTOR" },
        }),
        { message: "Assignment title is required.", statusCode: 400 }
      );
    });

    it("rejects a deadline in the past", async () => {
      await assert.rejects(
        service.createAssignment({
          courseId: 1,
          title: "Test assignment",
          dueDate: new Date(Date.now() - 86400000),
          maxScore: 100,
          requester: { id: 10, role: "DOCTOR" },
        }),
        { message: "Due date must be in the future.", statusCode: 400 }
      );
    });

    it("rejects a zero maximum score", async () => {
      await assert.rejects(
        service.createAssignment({
          courseId: 1,
          title: "Test assignment",
          dueDate: futureDate(),
          maxScore: 0,
          requester: { id: 10, role: "DOCTOR" },
        }),
        { message: "Maximum score must be a positive number.", statusCode: 400 }
      );
    });

    it("rejects a doctor who does not own the course", async () => {
      await assert.rejects(
        service.createAssignment({
          courseId: 1,
          title: "Test assignment",
          dueDate: futureDate(),
          maxScore: 100,
          requester: { id: 99, role: "DOCTOR" },
        }),
        { message: "You are not assigned to this course.", statusCode: 403 }
      );
    });
  });

  describe("getCourseAssignments", () => {
    it("rejects a student who is not enrolled", async () => {
      prisma.enrollment.findUnique = async () => null;

      await assert.rejects(
        service.getCourseAssignments(1, {
          id: 20,
          role: "STUDENT",
        }),
        {
          message: "You must be enrolled in this course.",
          statusCode: 403,
        }
      );
    });

    it("returns assignments for an enrolled student with only their own submissions", async () => {
      prisma.assignment.findMany = async () => [
        {
          id: 100,
          title: "Test assignment",
          submissions: [
            {
              id: 500,
              submittedAt: new Date(),
              textContent: null,
              score: null,
              feedback: null,
              fileUrl: "assignments/100/submission.pdf",
            },
          ],
        },
      ];

      const result = await service.getCourseAssignments(1, {
        id: 20,
        role: "STUDENT",
      });

      assert.equal(result.length, 1);
      assert.equal(result[0].submissions.length, 1);
      assert.equal(result[0].submissions[0].hasFile, true);
      assert.equal("fileUrl" in result[0].submissions[0], false);
    });
  });

  describe("submitAssignment", () => {
    it("rejects a submission without text or a file", async () => {
      await assert.rejects(
        service.submitAssignment({
          assignmentId: 100,
          studentId: 20,
        }),
        {
          message: "You must provide text content or upload a file.",
          statusCode: 400,
        }
      );
    });

    it("rejects a submission after the deadline", async () => {
      prisma.assignment.findUnique = async () => ({
        id: 100,
        dueDate: new Date(Date.now() - 86400000),
        courseId: 1,
      });

      await assert.rejects(
        service.submitAssignment({
          assignmentId: 100,
          studentId: 20,
          textContent: "My answer",
        }),
        {
          message: "The assignment deadline has passed.",
          statusCode: 400,
        }
      );
    });

    it("rejects a student who is not enrolled", async () => {
      prisma.assignment.findUnique = async () => ({
        id: 100,
        dueDate: futureDate(),
        courseId: 1,
      });

      prisma.enrollment.findUnique = async () => null;

      await assert.rejects(
        service.submitAssignment({
          assignmentId: 100,
          studentId: 20,
          textContent: "My answer",
        }),
        {
          message: "You must be enrolled in this course to submit assignments.",
          statusCode: 403,
        }
      );
    });
  });
});
