
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { logAuditEvent } from "../src/services/auditLogService.js";

function createMockDatabase() {
  const records = [];

  const db = {
    auditLog: {
      async create({ data }) {
        const record = {
          id: records.length + 1,
          ...data,
          createdAt: new Date("2026-12-16T12:00:00.000Z"),
        };

        records.push(record);

        return record;
      },
    },
  };

  return { db, records };
}

describe("Audit log service", () => {
  it("records a user creation event correctly", async () => {
    const { db, records } = createMockDatabase();

    const result = await logAuditEvent(db, {
      userId: 10,
      action: "USER_CREATED",
      entityType: "User",
      entityId: 25,
      details: {
        role: "STUDENT",
      },
      ipAddress: "127.0.0.1",
    });

    assert.equal(records.length, 1);

    assert.deepEqual(records[0], {
      id: 1,
      userId: 10,
      action: "USER_CREATED",
      entityType: "User",
      entityId: 25,
      details: {
        role: "STUDENT",
      },
      ipAddress: "127.0.0.1",
      createdAt: new Date("2026-12-16T12:00:00.000Z"),
    });

    assert.equal(result.action, "USER_CREATED");
    assert.equal(result.entityId, 25);
  });

  it("records a successful login event", async () => {
    const { db, records } = createMockDatabase();

    await logAuditEvent(db, {
      userId: 15,
      action: "LOGIN",
      entityType: "User",
      entityId: 15,
      details: {},
      ipAddress: "127.0.0.1",
    });

    assert.equal(records.length, 1);
    assert.equal(records[0].action, "LOGIN");
    assert.equal(records[0].userId, 15);
  });

  it("records failed login attempts without a known user", async () => {
    const { db, records } = createMockDatabase();

    await logAuditEvent(db, {
      userId: null,
      action: "LOGIN_FAILED",
      entityType: null,
      entityId: null,
      details: {
        reason: "INVALID_CREDENTIALS",
        attemptedEmail: "unknown@example.com",
      },
      ipAddress: "127.0.0.1",
    });

    assert.equal(records.length, 1);
    assert.equal(records[0].action, "LOGIN_FAILED");
    assert.equal(records[0].userId, null);
    assert.equal(records[0].details.attemptedEmail, "unknown@example.com");
  });

  it("records user deactivation events", async () => {
    const { db, records } = createMockDatabase();

    await logAuditEvent(db, {
      userId: 10,
      action: "USER_DEACTIVATED",
      entityType: "User",
      entityId: 25,
      details: {
        fullName: "Test Student",
        email: "student@example.com",
      },
      ipAddress: "127.0.0.1",
    });

    assert.equal(records[0].action, "USER_DEACTIVATED");
    assert.equal(records[0].entityId, 25);
  });

  it("records course archive events", async () => {
    const { db, records } = createMockDatabase();

    await logAuditEvent(db, {
      userId: 10,
      action: "COURSE_ARCHIVED",
      entityType: "Course",
      entityId: 50,
      details: {
        courseName: "Software Engineering",
        courseCode: "SWE301",
      },
      ipAddress: "127.0.0.1",
    });

    assert.equal(records[0].action, "COURSE_ARCHIVED");
    assert.equal(records[0].entityType, "Course");
    assert.equal(records[0].entityId, 50);
  });
});
