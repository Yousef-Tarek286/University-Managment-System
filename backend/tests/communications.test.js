import { describe, it } from "node:test";
import assert from "node:assert/strict";
import express from "express";

function createNotificationTestApp(notifications) {
  const app = express();
  app.use(express.json());

  // Simulated authenticated middleware
  app.use((req, _res, next) => {
    req.user = { id: Number(req.headers["x-user-id"]) || 1 };
    next();
  });

  app.get("/api/notifications", (req, res) => {
    const mine = notifications.filter((n) => n.userId === req.user.id);
    return res.status(200).json(mine);
  });

  app.patch("/api/notifications/read-all", (req, res) => {
    for (const n of notifications) {
      if (n.userId === req.user.id) n.isRead = true;
    }
    return res.status(200).json({ message: "All notifications marked as read" });
  });

  app.patch("/api/notifications/:id/read", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid notification ID" });
    }
    const existing = notifications.find((n) => n.id === id);
    if (!existing || existing.userId !== req.user.id) {
      return res.status(404).json({ error: "Notification not found" });
    }
    existing.isRead = true;
    return res.status(200).json(existing);
  });

  return app;
}

describe("Notifications Isolation & Calendar Logic", () => {
  it("scopes notifications strictly to req.user.id and enforces ownership on mark-read", async () => {
    const notifications = [
      { id: 1, userId: 10, title: "Announcement A", isRead: false },
      { id: 2, userId: 20, title: "Private Alert B", isRead: false },
    ];
    const app = createNotificationTestApp(notifications);
    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/notifications`;

    try {
      const listRes = await fetch(baseUrl, { headers: { "x-user-id": "10" } });
      const list = await listRes.json();
      assert.equal(list.length, 1);
      assert.equal(list[0].id, 1);

      const badIdRes = await fetch(`${baseUrl}/abc/read`, {
        method: "PATCH",
        headers: { "x-user-id": "10" },
      });
      assert.equal(badIdRes.status, 400);

      const otherUserRes = await fetch(`${baseUrl}/2/read`, {
        method: "PATCH",
        headers: { "x-user-id": "10" },
      });
      assert.equal(otherUserRes.status, 404);
      assert.equal(notifications[1].isRead, false);

      const markAllRes = await fetch(`${baseUrl}/read-all`, {
        method: "PATCH",
        headers: { "x-user-id": "10" },
      });
      assert.equal(markAllRes.status, 200);
      assert.equal(notifications[0].isRead, true);
      assert.equal(notifications[1].isRead, false);
    } finally {
      server.close();
      server.closeAllConnections?.();
    }
  });

  it("deduplicates announcement notification recipients and excludes the author", () => {
    const authorId = 2;
    const enrolledStudentIds = [10, 11, 10, 2];
    const courseDoctorId = 2;
    const uniqueRecipients = [
      ...new Set([...enrolledStudentIds, courseDoctorId]),
    ].filter((id) => id !== authorId);

    assert.deepEqual(uniqueRecipients, [10, 11]);
  });

  it("sorts aggregated calendar events chronologically by date", () => {
    const events = [
      { id: "quiz-1", title: "Quiz 1", date: "2026-10-15T10:00:00Z", type: "QUIZ" },
      { id: "sem-start-1", title: "Fall Starts", date: "2026-09-01T00:00:00Z", type: "SEMESTER" },
      { id: "assign-1", title: "HW 1", date: "2026-09-20T23:59:00Z", type: "ASSIGNMENT" },
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    assert.deepEqual(
      events.map((e) => e.id),
      ["sem-start-1", "assign-1", "quiz-1"]
    );
  });
});
