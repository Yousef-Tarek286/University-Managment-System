
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import esmock from "esmock";

const service = {
  createAssignment: async () => ({
    id: 100,
    title: "Test assignment",
  }),
  getCourseAssignments: async () => [],
  submitAssignment: async () => ({ id: 500 }),
  getAssignmentSubmissions: async () => [],
  getSubmissionDownloadUrl: async () => ({
    downloadUrl: "https://example.test/download",
    fileName: "submission.pdf",
  }),
};

const controller = await esmock(
  "../src/controllers/assignment.controller.js",
  {
    "../src/services/assignment.service.js": {
      default: service,
    },
  }
);

function createResponse() {
  return {
    statusCode: 200,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(data) {
      this.body = data;
      return this;
    },
  };
}

describe("Assignment controller", () => {
  it("rejects an invalid course ID", async () => {
    const req = {
      params: { id: "abc" },
      body: {},
      user: { id: 10, role: "DOCTOR" },
    };

    const res = createResponse();

    await controller.createAssignment(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, "Invalid course ID.");
  });

  it("returns 201 when an assignment is created", async () => {
    const req = {
      params: { id: "1" },
      body: {
        title: "Test assignment",
        description: "Test description",
        dueDate: "2027-12-31",
        maxScore: 100,
      },
      user: { id: 10, role: "DOCTOR" },
    };

    const res = createResponse();

    await controller.createAssignment(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.id, 100);
  });

  it("rejects an invalid assignment ID when submitting", async () => {
    const req = {
      params: { id: "-1" },
      body: {},
      file: null,
      user: { id: 20, role: "STUDENT" },
    };

    const res = createResponse();

    await controller.submitAssignment(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, "Invalid assignment ID.");
  });

  it("returns assignments successfully", async () => {
    const req = {
      params: { id: "1" },
      user: { id: 20, role: "STUDENT" },
    };

    const res = createResponse();

    await controller.getCourseAssignments(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, []);
  });
});
