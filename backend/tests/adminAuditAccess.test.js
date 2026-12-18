
import "dotenv/config";

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import esmock from "esmock";

const JWT_SECRET =
  process.env.JWT_SECRET || "university_super_secret_jwt_key_2026";

const users = new Map([
  [
    1,
    {
      id: 1,
      fullName: "Test Admin",
      email: "admin@example.com",
      role: "ADMIN",
      isActive: true,
    },
  ],
  [
    2,
    {
      id: 2,
      fullName: "Test Student",
      email: "student@example.com",
      role: "STUDENT",
      isActive: true,
    },
  ],
  [
    3,
    {
      id: 3,
      fullName: "Test Doctor",
      email: "doctor@example.com",
      role: "DOCTOR",
      isActive: true,
    },
  ],
]);

const prismaMock = {
  user: {
    async findUnique({ where }) {
      return users.get(where.id) || null;
    },
  },

  auditLog: {
    async findMany() {
      return [];
    },

    async count() {
      return 0;
    },
  },
};

// Load the actual authentication middleware with a mocked database.
const authMiddleware = await esmock(
  "../src/middleware/auth.middleware.js",
  {
    "../src/config/prisma.js": {
      default: prismaMock,
    },
  }
);

// Load the actual audit controller with a mocked database.
const auditLogController = await esmock(
  "../src/controllers/auditLog.controller.js",
  {
    "../src/config/prisma.js": {
      default: prismaMock,
    },
  }
);

// Load the actual Admin routes.
const adminRoutes = await esmock(
  "../src/routes/admin.routes.js",
  {
    "../src/middleware/auth.middleware.js": authMiddleware,

    "../src/controllers/auditLog.controller.js": auditLogController,
  }
);

function createToken(userId) {
  return jwt.sign(
    { id: userId },
    JWT_SECRET,
    { expiresIn: "5m" }
  );
}

async function startTestServer() {
  const app = express();

  app.use("/api/admin", adminRoutes);

  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(0, "127.0.0.1", () => {
      resolve(instance);
    });

    instance.once("error", reject);
  });

  const address = server.address();

  if (!address || typeof address === "string") {
    throw new Error("Could not determine test server address.");
  }

  return {
    server,
    url: `http://127.0.0.1:${address.port}/api/admin/audit-logs`,
  };
}

async function closeTestServer(server) {
  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });

    server.closeAllConnections?.();
  });
}

describe("Admin audit log access control", () => {
  it("allows Admins and rejects Students, Doctors, and unauthenticated users", async () => {
    const { server, url } = await startTestServer();

    try {
      // Unauthenticated request should return 401.
      const unauthenticatedResponse = await fetch(url);

      assert.equal(unauthenticatedResponse.status, 401);

      // Student request should return 403.
      const studentResponse = await fetch(url, {
        headers: {
          Authorization: `Bearer ${createToken(2)}`,
        },
      });

      assert.equal(studentResponse.status, 403);

      // Doctor request should return 403.
      const doctorResponse = await fetch(url, {
        headers: {
          Authorization: `Bearer ${createToken(3)}`,
        },
      });

      assert.equal(doctorResponse.status, 403);

      // Admin request should return 200.
      const adminResponse = await fetch(url, {
        headers: {
          Authorization: `Bearer ${createToken(1)}`,
        },
      });

      assert.equal(adminResponse.status, 200);

      const body = await adminResponse.json();

      assert.equal(body.success, true);
      assert.deepEqual(body.data, []);
      assert.equal(body.pagination.total, 0);
    } finally {
      await closeTestServer(server);
    }
  });
});
