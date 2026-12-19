import "dotenv/config";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import express from "express";
import esmock from "esmock";

const JWT_SECRET =
  process.env.JWT_SECRET || "university_super_secret_jwt_key_2026";

function createUserMap() {
  return new Map([
    [
      1,
      {
        id: 1,
        fullName: "Active Student",
        email: "student@uni.edu",
        role: "STUDENT",
        isActive: true,
        avatarUrl: null,
        passwordHash: bcrypt.hashSync("OldPass123!", 4),
      },
    ],
    [
      2,
      {
        id: 2,
        fullName: "Inactive User",
        email: "inactive@uni.edu",
        role: "STUDENT",
        isActive: false,
        avatarUrl: null,
        passwordHash: bcrypt.hashSync("Pass12345!", 4),
      },
    ],
  ]);
}

function createMockPrisma(users) {
  return {
    user: {
      async findUnique({ where, select }) {
        const user = users.get(where.id);
        if (!user) return null;
        if (!select) return { ...user };
        const picked = {};
        for (const key of Object.keys(select)) {
          if (select[key]) picked[key] = user[key];
        }
        return picked;
      },
      async update({ where, data }) {
        const user = users.get(where.id);
        const updated = { ...user, ...data };
        users.set(where.id, updated);
        return updated;
      },
    },
  };
}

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

describe("Authentication & Authorization Middleware", () => {
  it("rejects missing Bearer token with 401", async () => {
    const prismaMock = createMockPrisma(createUserMap());
    const { authenticateToken } = await esmock(
      "../src/middleware/auth.middleware.js",
      { "../src/config/prisma.js": { default: prismaMock } }
    );

    const req = { headers: {} };
    const res = createMockRes();
    let called = false;
    await authenticateToken(req, res, () => {
      called = true;
    });

    assert.equal(called, false);
    assert.equal(res.statusCode, 401);
  });

  it("rejects invalid JWT token with 401", async () => {
    const prismaMock = createMockPrisma(createUserMap());
    const { authenticateToken } = await esmock(
      "../src/middleware/auth.middleware.js",
      { "../src/config/prisma.js": { default: prismaMock } }
    );

    const req = { headers: { authorization: "Bearer not-a-real-jwt" } };
    const res = createMockRes();
    let called = false;
    await authenticateToken(req, res, () => {
      called = true;
    });

    assert.equal(called, false);
    assert.equal(res.statusCode, 401);
  });

  it("rejects inactive user account with 403", async () => {
    const prismaMock = createMockPrisma(createUserMap());
    const { authenticateToken } = await esmock(
      "../src/middleware/auth.middleware.js",
      { "../src/config/prisma.js": { default: prismaMock } }
    );

    const token = jwt.sign({ id: 2 }, JWT_SECRET);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    let called = false;
    await authenticateToken(req, res, () => {
      called = true;
    });

    assert.equal(called, false);
    assert.equal(res.statusCode, 403);
  });

  it("attaches req.user and calls next() for valid active user", async () => {
    const prismaMock = createMockPrisma(createUserMap());
    const { authenticateToken } = await esmock(
      "../src/middleware/auth.middleware.js",
      { "../src/config/prisma.js": { default: prismaMock } }
    );

    const token = jwt.sign({ id: 1 }, JWT_SECRET);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    let called = false;
    await authenticateToken(req, res, () => {
      called = true;
    });

    assert.equal(called, true);
    assert.equal(req.user.id, 1);
    assert.equal(req.user.role, "STUDENT");
  });

  it("authorizeRole enforces allowed roles", async () => {
    const prismaMock = createMockPrisma(createUserMap());
    const { authorizeRole } = await esmock(
      "../src/middleware/auth.middleware.js",
      { "../src/config/prisma.js": { default: prismaMock } }
    );

    const adminOnly = authorizeRole("ADMIN");
    const resForbidden = createMockRes();
    let nextCalled = false;
    adminOnly({ user: { role: "STUDENT" } }, resForbidden, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(resForbidden.statusCode, 403);

    const resAllowed = createMockRes();
    adminOnly({ user: { role: "ADMIN" } }, resAllowed, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  });
});

describe("Auth Routes (/me & /change-password)", () => {
  async function setupApp(users) {
    const prismaMock = createMockPrisma(users);
    const authMiddleware = await esmock(
      "../src/middleware/auth.middleware.js",
      { "../src/config/prisma.js": { default: prismaMock } }
    );
    const authRoutes = await esmock("../src/routes/auth.routes.js", {
      "../src/config/prisma.js": { default: prismaMock },
      "../src/middleware/auth.middleware.js": authMiddleware,
      "../src/middleware/rateLimiter.js": {
        passwordChangeLimiter: (_req, _res, next) => next(),
      },
    });
    const app = express();
    app.use(express.json());
    app.use("/api/auth", authRoutes);
    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const port = server.address().port;
    return {
      server,
      baseUrl: `http://127.0.0.1:${port}/api/auth`,
      close: () =>
        new Promise((resolve) => {
          server.close(() => resolve());
          server.closeAllConnections?.();
        }),
    };
  }

  it("returns current user on GET /api/auth/me without passwordHash", async () => {
    const users = createUserMap();
    const { baseUrl, close } = await setupApp(users);
    try {
      const token = jwt.sign({ id: 1 }, JWT_SECRET);
      const res = await fetch(`${baseUrl}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.user.email, "student@uni.edu");
      assert.equal("passwordHash" in body.user, false);
    } finally {
      await close();
    }
  });

  it("validates and updates password on PUT /api/auth/change-password", async () => {
    const users = createUserMap();
    const { baseUrl, close } = await setupApp(users);
    try {
      const token = jwt.sign({ id: 1 }, JWT_SECRET);

      const shortRes = await fetch(`${baseUrl}/change-password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword: "OldPass123!", newPassword: "123" }),
      });
      assert.equal(shortRes.status, 400);

      const wrongRes = await fetch(`${baseUrl}/change-password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: "WrongPassword!",
          newPassword: "NewValidPassword1!",
        }),
      });
      assert.equal(wrongRes.status, 401);

      const okRes = await fetch(`${baseUrl}/change-password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: "OldPass123!",
          newPassword: "NewValidPassword1!",
        }),
      });
      assert.equal(okRes.status, 200);
      assert.equal(
        await bcrypt.compare("NewValidPassword1!", users.get(1).passwordHash),
        true
      );
    } finally {
      await close();
    }
  });
});
