
import prisma from "../config/prisma.js";

const VALID_ACTIONS = [
  "LOGIN",
  "LOGIN_FAILED",
  "USER_CREATED",
  "USER_DEACTIVATED",
  "COURSE_ARCHIVED",
  "ROLE_CHANGED",
];

// Parse a YYYY-MM-DD date and reject invalid calendar dates.
function parseDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return date;
}

const getAuditLogs = async (req, res) => {
  try {
    const {
      action,
      startDate,
      endDate,
      page = "1",
      limit = "20",
    } = req.query;

    // Validate action filter.
    if (action !== undefined && !VALID_ACTIONS.includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Invalid audit action.",
      });
    }

    // Validate pagination.
    if (
      typeof page !== "string" ||
      !/^[1-9]\d*$/.test(page) ||
      typeof limit !== "string" ||
      !/^[1-9]\d*$/.test(limit)
    ) {
      return res.status(400).json({
        success: false,
        message: "Page and limit must be positive integers.",
      });
    }

    const pageNumber = Number(page);
    const pageSize = Number(limit);

    if (
      !Number.isSafeInteger(pageNumber) ||
      !Number.isSafeInteger(pageSize) ||
      pageSize > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be a valid integer and limit cannot exceed 100.",
      });
    }

    // Validate date filters.
    const start = startDate === undefined ? null : parseDate(startDate);
    const end = endDate === undefined ? null : parseDate(endDate);

    if (
      (startDate !== undefined && !start) ||
      (endDate !== undefined && !end)
    ) {
      return res.status(400).json({
        success: false,
        message: "Dates must be valid and use YYYY-MM-DD format.",
      });
    }

    if (start && end && start > end) {
      return res.status(400).json({
        success: false,
        message: "Start date cannot be after end date.",
      });
    }

    // Build Prisma filters.
    const where = {};

    if (action) {
      where.action = action;
    }

    const createdAt = {};

    if (start) {
      createdAt.gte = start;
    }

    if (end) {
      // Include the entire end date.
      const nextDay = new Date(end);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      createdAt.lt = nextDay;
    }

    if (Object.keys(createdAt).length > 0) {
      where.createdAt = createdAt;
    }

    const skip = (pageNumber - 1) * pageSize;

    // Retrieve logs and total count.
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              role: true,
            },
          },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      data: logs,
      pagination: {
        page: pageNumber,
        limit: pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error("Get audit logs error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve audit logs.",
    });
  }
};

export default {
  getAuditLogs,
};
