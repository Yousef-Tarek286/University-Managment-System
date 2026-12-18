
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import express from "express";

import {
  loginLimiter,
  passwordChangeLimiter,
} from "../src/middleware/rateLimiter.js";

async function startTestServer(path, limiter) {
  const app = express();

  app.post(path, limiter, (_req, res) => {
    return res.status(200).json({
      success: true,
    });
  });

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
    url: `http://127.0.0.1:${address.port}${path}`,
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

describe("Rate limiting middleware", () => {
  it("limits login requests after 10 attempts", async () => {
    const { server, url } = await startTestServer(
      "/login",
      loginLimiter
    );

    try {
      // The first 10 requests should succeed.
      for (let i = 0; i < 10; i++) {
        const response = await fetch(url, {
          method: "POST",
        });

        assert.equal(response.status, 200);
      }

      // The 11th request should be rejected.
      const limitedResponse = await fetch(url, {
        method: "POST",
      });

      assert.equal(limitedResponse.status, 429);

      const body = await limitedResponse.json();

      assert.equal(
        body.message,
        "Too many login attempts. Please try again later."
      );
    } finally {
      await closeTestServer(server);
    }
  });

  it("limits password change requests after 5 attempts", async () => {
    const { server, url } = await startTestServer(
      "/change-password",
      passwordChangeLimiter
    );

    try {
      // The first 5 requests should succeed.
      for (let i = 0; i < 5; i++) {
        const response = await fetch(url, {
          method: "POST",
        });

        assert.equal(response.status, 200);
      }

      // The 6th request should be rejected.
      const limitedResponse = await fetch(url, {
        method: "POST",
      });

      assert.equal(limitedResponse.status, 429);

      const body = await limitedResponse.json();

      assert.equal(
        body.message,
        "Too many password change attempts. Please try again later."
      );
    } finally {
      await closeTestServer(server);
    }
  });
});
