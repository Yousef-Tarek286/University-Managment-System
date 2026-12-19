import prisma from "../config/prisma.js";
import { logAuditEvent } from "./auditLogService.js";
const PRESET_ROOMS = [
  { name: "Hall A", building: "Main Building", type: "Lecture", capacity: 120 },
  { name: "Hall B", building: "Main Building", type: "Lecture", capacity: 100 },
  { name: "Hall C", building: "Engineering Wing", type: "Lecture", capacity: 80 },
  { name: "Room 101", building: "Academic Block 1", type: "Tutorial", capacity: 35 },
  { name: "Room 102", building: "Academic Block 1", type: "Tutorial", capacity: 35 },
  { name: "Room 204", building: "Academic Block 2", type: "Tutorial", capacity: 30 },
  { name: "Room 205", building: "Academic Block 2", type: "Tutorial", capacity: 30 },
  { name: "Lab 1", building: "ITCS Wing", type: "Lab", capacity: 30 },
  { name: "Lab 2", building: "ITCS Wing", type: "Lab", capacity: 30 },
  { name: "Lab 3", building: "Engineering Wing", type: "Lab", capacity: 25 },
];

function parseScheduleSlots(daysOfWeek, fallbackStart, fallbackEnd, fallbackRoom) {
  if (!daysOfWeek) return [];
  return daysOfWeek
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(
        /^([A-Za-z]+)\s*\((\d{2}:\d{2})-(\d{2}:\d{2})(?:\s*\|\s*(.+?))?\)$/
      );
      if (match) {
        return {
          day: match[1].toLowerCase(),
          startTime: match[2],
          endTime: match[3],
          room: (match[4] || fallbackRoom || "").trim().toLowerCase(),
        };
      }
      return {
        day: part.toLowerCase(),
        startTime: fallbackStart || "",
        endTime: fallbackEnd || "",
        room: (fallbackRoom || "").trim().toLowerCase(),
      };
    });
}

/**
 * Retrieves all ACTIVE courses, with optional search and semester filters.
 */
const getAvailableCourses = async ({ search, semesterId, includeArchived } = {}) => {
  const where = {};

  if (!includeArchived) {
    where.status = "ACTIVE";
  }

  if (semesterId) {
    where.semesterId = Number(semesterId);
  }

  if (search && search.trim() !== "") {
    const term = search.trim();

    where.OR = [
      { courseName: { contains: term, mode: "insensitive" } },
      { courseCode: { contains: term, mode: "insensitive" } },
    ];
  }

  const [courses, waitlistCounts] = await Promise.all([
    prisma.course.findMany({
      where,
      include: {
        doctor: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
        semester: {
          select: {
            id: true,
            name: true,
            isActive: true,
            registrationOpen: true,
          },
        },
        _count: {
          select: {
            enrollments: {
              where: { status: "ENROLLED" },
            },
          },
        },
      },
      orderBy: { courseCode: "asc" },
    }),
    prisma.enrollment.groupBy({
      by: ["courseId"],
      where: { status: "WAITLISTED" },
      _count: { _all: true },
    }),
  ]);

  const waitlistByCourse = new Map(
    waitlistCounts.map((row) => [row.courseId, row._count._all])
  );

  return courses.map((course) => ({
    id: course.id,
    courseName: course.courseName,
    courseCode: course.courseCode,
    description: course.description,
    capacity: course.capacity,
    creditHours: course.creditHours ?? 3,
    enrolledCount: course._count.enrollments,
    waitlistCount: waitlistByCourse.get(course.id) ?? 0,
    remainingSeats: Math.max(
      0,
      course.capacity - course._count.enrollments
    ),
    status: course.status,
    sessionType: course.sessionType,
    sectionNumber: course.sectionNumber,
    daysOfWeek: course.daysOfWeek,
    startTime: course.startTime,
    endTime: course.endTime,
    sessionsPerWeek: course.sessionsPerWeek,
    room: course.room,
    startDate: course.startDate,
    endDate: course.endDate,
    doctor: course.doctor,
    semester: course.semester,
  }));
};

/**
 * Retrieves all semesters for the frontend filter dropdown.
 */
const getSemesters = async () => {
  return prisma.semester.findMany({
    orderBy: { startDate: "desc" },
    select: {
      id: true,
      name: true,
      isActive: true,
      registrationOpen: true,
    },
  });
};

const getCourseById = async (courseId, requester) => {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      doctor: {
        select: {
          id: true,
          fullName: true,
          email: true,
          avatarUrl: true,
        },
      },
      semester: {
        select: {
          id: true,
          name: true,
          isActive: true,
          registrationOpen: true,
        },
      },
      _count: {
        select: {
          enrollments: {
            where: { status: "ENROLLED" },
          },
        },
      },
    },
  });

  if (!course) {
    return null;
  }

  if (requester?.role === "STUDENT") {
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: requester.id,
          courseId,
        },
      },
      select: { status: true },
    });

    if (!enrollment || enrollment.status !== "ENROLLED") {
      const error = new Error(
        "You must be enrolled in this course to view its details"
      );
      error.statusCode = 403;
      throw error;
    }
  } else if (
    requester?.role === "DOCTOR" &&
    course.doctor?.id !== requester.id
  ) {
    const error = new Error("You are not assigned to this course");
    error.statusCode = 403;
    throw error;
  }

  return {
    id: course.id,
    courseName: course.courseName,
    courseCode: course.courseCode,
    description: course.description,
    capacity: course.capacity,
    creditHours: course.creditHours ?? 3,
    enrolledCount: course._count.enrollments,
    remainingSeats: Math.max(
      0,
      course.capacity - course._count.enrollments
    ),
    status: course.status,
    sessionType: course.sessionType,
    sectionNumber: course.sectionNumber,
    daysOfWeek: course.daysOfWeek,
    startTime: course.startTime,
    endTime: course.endTime,
    sessionsPerWeek: course.sessionsPerWeek,
    room: course.room,
    startDate: course.startDate,
    endDate: course.endDate,
    doctor: course.doctor,
    semester: course.semester,
  };
};

const createCourse = async ({
  courseName,
  courseCode,
  description,
  capacity = 30,
  creditHours = 3,
  semesterId,
  doctorId,
  sessionType = "Lecture",
  sectionNumber,
  daysOfWeek,
  startTime,
  endTime,
  sessionsPerWeek = 1,
  room,
  startDate,
  endDate,
}) => {
  if (!courseName || typeof courseName !== "string" || courseName.trim() === "") {
    const error = new Error("Course name is required");
    error.statusCode = 400;
    throw error;
  }

  if (!courseCode || typeof courseCode !== "string" || courseCode.trim() === "") {
    const error = new Error("Course code is required");
    error.statusCode = 400;
    throw error;
  }

  const parsedCapacity = Number(capacity);
  if (!Number.isInteger(parsedCapacity) || parsedCapacity <= 0) {
    const error = new Error("Capacity must be a positive integer");
    error.statusCode = 400;
    throw error;
  }

  const parsedCreditHours = Number(creditHours);
  if (!Number.isInteger(parsedCreditHours) || parsedCreditHours < 1 || parsedCreditHours > 12) {
    const error = new Error("Credit hours must be an integer between 1 and 12");
    error.statusCode = 400;
    throw error;
  }

  const normalizedCode = courseCode.trim().toUpperCase();
  const existingCode = await prisma.course.findUnique({
    where: { courseCode: normalizedCode },
    select: { id: true },
  });

  if (existingCode) {
    const error = new Error(`Course code ${normalizedCode} already exists`);
    error.statusCode = 409;
    throw error;
  }

  let parsedSemesterId = null;
  let semesterDates = { startDate: null, endDate: null };
  if (semesterId !== undefined && semesterId !== null && semesterId !== "") {
    parsedSemesterId = Number(semesterId);
    if (!Number.isInteger(parsedSemesterId) || parsedSemesterId <= 0) {
      const error = new Error("Invalid semesterId");
      error.statusCode = 400;
      throw error;
    }

    const semester = await prisma.semester.findUnique({
      where: { id: parsedSemesterId },
      select: { id: true, startDate: true, endDate: true },
    });
    if (!semester) {
      const error = new Error("Semester not found");
      error.statusCode = 404;
      throw error;
    }
    semesterDates = {
      startDate: semester.startDate,
      endDate: semester.endDate,
    };
  }

  let parsedDoctorId = null;
  if (doctorId !== undefined && doctorId !== null && doctorId !== "") {
    parsedDoctorId = Number(doctorId);
    if (!Number.isInteger(parsedDoctorId) || parsedDoctorId <= 0) {
      const error = new Error("Invalid doctorId");
      error.statusCode = 400;
      throw error;
    }

    const doctor = await prisma.user.findUnique({
      where: { id: parsedDoctorId },
      select: { id: true, role: true, isActive: true },
    });
    if (!doctor || !doctor.isActive || doctor.role !== "DOCTOR") {
      const error = new Error("Assigned doctor must be an active DOCTOR user");
      error.statusCode = 400;
      throw error;
    }
  }

  const newSlots = parseScheduleSlots(daysOfWeek, startTime, endTime, room).filter(
    (slot) => slot.room && slot.startTime && slot.endTime
  );

  const effectiveStartDate = semesterDates.startDate
    ? semesterDates.startDate
    : startDate
      ? new Date(startDate)
      : null;
  const effectiveEndDate = semesterDates.endDate
    ? semesterDates.endDate
    : endDate
      ? new Date(endDate)
      : null;

  const created = await prisma.course.create({
    data: {
      courseName: courseName.trim(),
      courseCode: normalizedCode,
      description: description?.trim() || null,
      capacity: parsedCapacity,
      creditHours: parsedCreditHours,
      semesterId: parsedSemesterId,
      doctorId: parsedDoctorId,
      sessionType: sessionType || "Lecture",
      sectionNumber: sectionNumber?.trim() || null,
      daysOfWeek: daysOfWeek?.trim() || null,
      startTime: startTime?.trim() || null,
      endTime: endTime?.trim() || null,
      sessionsPerWeek: Number(sessionsPerWeek) || newSlots.length || 1,
      room: room?.trim() || null,
      startDate: effectiveStartDate,
      endDate: effectiveEndDate,
    },
    include: {
      doctor: {
        select: {
          id: true,
          fullName: true,
          email: true,
          avatarUrl: true,
        },
      },
      semester: {
        select: {
          id: true,
          name: true,
          isActive: true,
          registrationOpen: true,
        },
      },
    },
  });

  return {
    id: created.id,
    courseName: created.courseName,
    courseCode: created.courseCode,
    description: created.description,
    capacity: created.capacity,
    creditHours: created.creditHours ?? 3,
    enrolledCount: 0,
    remainingSeats: created.capacity,
    status: created.status,
    sessionType: created.sessionType,
    sectionNumber: created.sectionNumber,
    daysOfWeek: created.daysOfWeek,
    startTime: created.startTime,
    endTime: created.endTime,
    sessionsPerWeek: created.sessionsPerWeek,
    room: created.room,
    startDate: created.startDate,
    endDate: created.endDate,
    doctor: created.doctor,
    semester: created.semester,
  };
};

const archiveCourse = async (courseId, adminId, ipAddress) => {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        status: true,
        courseName: true,
        courseCode: true,
      },
    });

    if (!existing) {
      const error = new Error("Course not found");
      error.statusCode = 404;
      throw error;
    }

    if (existing.status === "ARCHIVED") {
      const error = new Error("Course is already archived");
      error.statusCode = 400;
      throw error;
    }

    const updated = await tx.course.update({
      where: { id: courseId },
      data: { status: "ARCHIVED" },
    });

    await logAuditEvent(tx, {
      userId: adminId,
      action: "COURSE_ARCHIVED",
      entityType: "Course",
      entityId: courseId,
      details: {
        courseName: existing.courseName,
        courseCode: existing.courseCode,
      },
      ipAddress,
    });

    return updated;
  });
};

const assignCourseDoctor = async (courseId, doctorId, db = prisma) => {
  const existing = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true },
  });

  if (!existing) {
    const error = new Error("Course not found");
    error.statusCode = 404;
    throw error;
  }

  let parsedDoctorId = null;
  if (doctorId !== null && doctorId !== undefined && doctorId !== "") {
    parsedDoctorId = Number(doctorId);
    if (!Number.isInteger(parsedDoctorId) || parsedDoctorId <= 0) {
      const error = new Error("Invalid doctor ID");
      error.statusCode = 400;
      throw error;
    }

    const doctor = await db.user.findUnique({
      where: { id: parsedDoctorId },
      select: { id: true, role: true, isActive: true },
    });

    if (!doctor || doctor.role !== "DOCTOR") {
      const error = new Error("Selected user is not a valid doctor");
      error.statusCode = 400;
      throw error;
    }

    if (!doctor.isActive) {
      const error = new Error("Selected doctor account is inactive");
      error.statusCode = 400;
      throw error;
    }
  }

  const updated = await db.course.update({
    where: { id: courseId },
    data: { doctorId: parsedDoctorId },
    include: {
      doctor: {
        select: {
          id: true,
          fullName: true,
          email: true,
          avatarUrl: true,
        },
      },
      semester: {
        select: {
          id: true,
          name: true,
          isActive: true,
          registrationOpen: true,
        },
      },
      _count: {
        select: {
          enrollments: {
            where: { status: "ENROLLED" },
          },
        },
      },
    },
  });

  return {
    id: updated.id,
    courseName: updated.courseName,
    courseCode: updated.courseCode,
    description: updated.description,
    capacity: updated.capacity,
    enrolledCount: updated._count?.enrollments ?? 0,
    remainingSeats: Math.max(
      0,
      updated.capacity - (updated._count?.enrollments ?? 0)
    ),
    status: updated.status,
    sessionType: updated.sessionType,
    sectionNumber: updated.sectionNumber,
    daysOfWeek: updated.daysOfWeek,
    startTime: updated.startTime,
    endTime: updated.endTime,
    sessionsPerWeek: updated.sessionsPerWeek,
    room: updated.room,
    startDate: updated.startDate,
    endDate: updated.endDate,
    doctor: updated.doctor,
    semester: updated.semester,
  };
};

const getDoctors = async () => {
  return prisma.user.findMany({
    where: {
      role: "DOCTOR",
      isActive: true,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
    },
    orderBy: { fullName: "asc" },
  });
};

const getRooms = async () => {
  const count = await prisma.room.count();
  if (count === 0) {
    await prisma.room.createMany({
      data: PRESET_ROOMS,
      skipDuplicates: true,
    });
  }
  return prisma.room.findMany({
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });
};

export default {
  getAvailableCourses,
  getSemesters,
  getCourseById,
  createCourse,
  archiveCourse,
  assignCourseDoctor,
  getDoctors,
  getRooms,
};

