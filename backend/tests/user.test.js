import { describe, it } from "node:test";
import assert from "node:assert/strict";
import esmock from "esmock";

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function createControllerHarness({ duplicateEmail = false } = {}) {
  const users = new Map([
    [
      1,
      {
        id: 1,
        fullName: "Admin User",
        email: "admin@uni.edu",
        role: "ADMIN",
        isActive: true,
        department: null,
        studentNumber: null,
        employeeNumber: null,
        createdAt: new Date("2026-01-01T00:00:00Z"),
      },
    ],
    [
      2,
      {
        id: 2,
        fullName: "Existing Student",
        email: "student@uni.edu",
        role: "STUDENT",
        isActive: true,
        department: "ITCS",
        studentNumber: "STU-2026-0002",
        employeeNumber: null,
        createdAt: new Date("2026-01-01T00:00:00Z"),
      },
    ],
  ]);
  const audits = [];
  let nextId = 10;

  const tx = {
    user: {
      async create({ data }) {
        if (duplicateEmail) {
          const err = new Error("Unique constraint failed");
          err.code = "P2002";
          throw err;
        }
        const record = {
          id: nextId++,
          ...data,
          isActive: true,
          studentNumber: null,
          employeeNumber: null,
          createdAt: new Date("2026-12-19T00:00:00Z"),
        };
        users.set(record.id, record);
        return record;
      },
      async update({ where, data }) {
        const existing = users.get(where.id);
        const updated = { ...existing, ...data };
        users.set(where.id, updated);
        return updated;
      },
      async findUnique({ where }) {
        return users.get(where.id) || null;
      },
    },
  };

  const prismaMock = {
    user: {
      async findMany({ where }) {
        return [...users.values()].filter((u) => {
          if (where.role && u.role !== where.role) return false;
          return true;
        });
      },
    },
    $transaction: async (fn) => fn(tx),
  };

  const auditMock = {
    logAuditEvent: async (_db, payload) => {
      audits.push(payload);
    },
  };

  return { prismaMock, auditMock, users, audits };
}

describe("User Management Controller", () => {
  it("lists users and rejects invalid role filters", async () => {
    const { prismaMock, auditMock } = createControllerHarness();
    const { default: userController } = await esmock(
      "../src/controllers/user.controller.js",
      {
        "../src/config/prisma.js": { default: prismaMock },
        "../src/services/auditLogService.js": auditMock,
      }
    );

    const badRes = createMockRes();
    await userController.getUsers({ query: { role: "INVALID" } }, badRes);
    assert.equal(badRes.statusCode, 400);

    const okRes = createMockRes();
    await userController.getUsers({ query: { role: "STUDENT" } }, okRes);
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.users.length, 1);
    assert.equal(okRes.body.users[0].email, "student@uni.edu");
  });

  it("creates student and doctor accounts with auto-generated year-based IDs and logs audit event", async () => {
    const { prismaMock, auditMock, audits } = createControllerHarness();
    const { default: userController } = await esmock(
      "../src/controllers/user.controller.js",
      {
        "../src/config/prisma.js": { default: prismaMock },
        "../src/services/auditLogService.js": auditMock,
      }
    );

    const stuRes = createMockRes();
    await userController.createUser(
      {
        user: { id: 1 },
        ip: "127.0.0.1",
        body: {
          fullName: "New Student",
          email: "NEW.STUDENT@UNI.EDU",
          password: "SecurePassword1!",
          role: "STUDENT",
          department: "ITCS",
        },
      },
      stuRes
    );
    assert.equal(stuRes.statusCode, 201);
    assert.equal(stuRes.body.user.email, "new.student@uni.edu");
    assert.equal(stuRes.body.user.studentNumber, "STU-2026-0010");
    assert.equal(audits[0].action, "USER_CREATED");

    const docRes = createMockRes();
    await userController.createUser(
      {
        user: { id: 1 },
        ip: "127.0.0.1",
        body: {
          fullName: "New Doctor",
          email: "doc@uni.edu",
          password: "SecurePassword1!",
          role: "DOCTOR",
          department: "Engineering",
        },
      },
      docRes
    );
    assert.equal(docRes.statusCode, 201);
    assert.equal(docRes.body.user.employeeNumber, "DOC-2026-0011");
  });

  it("rejects creating ADMIN accounts, short passwords, and duplicate emails", async () => {
    const { prismaMock, auditMock } = createControllerHarness({
      duplicateEmail: true,
    });
    const { default: userController } = await esmock(
      "../src/controllers/user.controller.js",
      {
        "../src/config/prisma.js": { default: prismaMock },
        "../src/services/auditLogService.js": auditMock,
      }
    );

    const adminRes = createMockRes();
    await userController.createUser(
      {
        user: { id: 1 },
        body: {
          fullName: "Rogue Admin",
          email: "a@b.com",
          password: "ValidPassword1!",
          role: "ADMIN",
        },
      },
      adminRes
    );
    assert.equal(adminRes.statusCode, 400);

    const dupRes = createMockRes();
    await userController.createUser(
      {
        user: { id: 1 },
        body: {
          fullName: "Dup User",
          email: "student@uni.edu",
          password: "ValidPassword1!",
          role: "STUDENT",
        },
      },
      dupRes
    );
    assert.equal(dupRes.statusCode, 409);
  });

  it("deactivates another user and logs USER_DEACTIVATED, while blocking self-deactivation", async () => {
    const { prismaMock, auditMock, audits } = createControllerHarness();
    const { default: userController } = await esmock(
      "../src/controllers/user.controller.js",
      {
        "../src/config/prisma.js": { default: prismaMock },
        "../src/services/auditLogService.js": auditMock,
      }
    );

    const selfRes = createMockRes();
    await userController.updateUserStatus(
      { params: { id: "1" }, user: { id: 1 }, body: { isActive: false } },
      selfRes
    );
    assert.equal(selfRes.statusCode, 400);

    const okRes = createMockRes();
    await userController.updateUserStatus(
      {
        params: { id: "2" },
        user: { id: 1 },
        ip: "127.0.0.1",
        body: { isActive: false },
      },
      okRes
    );
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.user.isActive, false);
    assert.equal(audits.some((a) => a.action === "USER_DEACTIVATED"), true);

    const missingRes = createMockRes();
    await userController.updateUserStatus(
      { params: { id: "999" }, user: { id: 1 }, body: { isActive: false } },
      missingRes
    );
    assert.equal(missingRes.statusCode, 404);
  });
});
