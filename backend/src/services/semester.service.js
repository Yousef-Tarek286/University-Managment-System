// =================================================================
// services/semester.service.js — Semester Management Logic (ADM-06, ADM-07)
// =================================================================

import prisma from "../config/prisma.js";

const getAllSemesters = async () => {
  return prisma.semester.findMany({
    orderBy: { startDate: "desc" },
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
      isActive: true,
      registrationOpen: true,
      createdAt: true,
      _count: {
        select: {
          courses: true,
        },
      },
    },
  });
};

const createSemester = async ({
  name,
  startDate,
  endDate,
  isActive = false,
  registrationOpen = false,
}) => {
  if (!name || typeof name !== "string" || name.trim() === "") {
    const error = new Error("Semester name is required");
    error.statusCode = 400;
    throw error;
  }

  const parsedStart = new Date(startDate);
  const parsedEnd = new Date(endDate);

  if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime())) {
    const error = new Error("Valid startDate and endDate are required");
    error.statusCode = 400;
    throw error;
  }

  if (parsedEnd <= parsedStart) {
    const error = new Error("endDate must be after startDate");
    error.statusCode = 400;
    throw error;
  }

  return prisma.semester.create({
    data: {
      name: name.trim(),
      startDate: parsedStart,
      endDate: parsedEnd,
      isActive: Boolean(isActive),
      registrationOpen: Boolean(registrationOpen),
    },
  });
};

const toggleSemesterRegistration = async (semesterId, registrationOpen) => {
  const existing = await prisma.semester.findUnique({
    where: { id: semesterId },
  });

  if (!existing) {
    const error = new Error("Semester not found");
    error.statusCode = 404;
    throw error;
  }

  const nextStatus =
    typeof registrationOpen === "boolean"
      ? registrationOpen
      : !existing.registrationOpen;

  return prisma.semester.update({
    where: { id: semesterId },
    data: { registrationOpen: nextStatus },
  });
};

export default {
  getAllSemesters,
  createSemester,
  toggleSemesterRegistration,
};
