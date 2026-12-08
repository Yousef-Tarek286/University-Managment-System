import prisma from "../config/prisma.js";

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

  const courses = await prisma.course.findMany({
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
  });

  return courses.map((course) => ({
    id: course.id,
    courseName: course.courseName,
    courseCode: course.courseCode,
    description: course.description,
    capacity: course.capacity,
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
  if (semesterId !== undefined && semesterId !== null && semesterId !== "") {
    parsedSemesterId = Number(semesterId);
    if (!Number.isInteger(parsedSemesterId) || parsedSemesterId <= 0) {
      const error = new Error("Invalid semesterId");
      error.statusCode = 400;
      throw error;
    }

    const semester = await prisma.semester.findUnique({
      where: { id: parsedSemesterId },
      select: { id: true },
    });
    if (!semester) {
      const error = new Error("Semester not found");
      error.statusCode = 404;
      throw error;
    }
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

  if (room && daysOfWeek && startTime && endTime) {
    const normalizedRoom = room.trim().toLowerCase();
    const newDays = daysOfWeek.split(",").map((d) => d.trim().toLowerCase());
    const activeCoursesInRoom = await prisma.course.findMany({
      where: {
        status: "ACTIVE",
        room: { not: null },
      },
      select: {
        courseCode: true,
        room: true,
        daysOfWeek: true,
        startTime: true,
        endTime: true,
      },
    });

    const conflict = activeCoursesInRoom.find((c) => {
      if (!c.room || c.room.trim().toLowerCase() !== normalizedRoom) return false;
      if (!c.daysOfWeek || !c.startTime || !c.endTime) return false;
      const existingDays = c.daysOfWeek.split(",").map((d) => d.trim().toLowerCase());
      const dayOverlap = newDays.some((d) => existingDays.includes(d));
      if (!dayOverlap) return false;
      return startTime < c.endTime && endTime > c.startTime;
    });

    if (conflict) {
      const error = new Error(
        `Room conflict: ${room.trim()} is already booked for ${conflict.courseCode} (${conflict.daysOfWeek} ${conflict.startTime}-${conflict.endTime})`
      );
      error.statusCode = 409;
      throw error;
    }
  }

  const created = await prisma.course.create({
    data: {
      courseName: courseName.trim(),
      courseCode: normalizedCode,
      description: description?.trim() || null,
      capacity: parsedCapacity,
      semesterId: parsedSemesterId,
      doctorId: parsedDoctorId,
      sessionType: sessionType || "Lecture",
      sectionNumber: sectionNumber?.trim() || null,
      daysOfWeek: daysOfWeek?.trim() || null,
      startTime: startTime?.trim() || null,
      endTime: endTime?.trim() || null,
      sessionsPerWeek: Number(sessionsPerWeek) || 1,
      room: room?.trim() || null,
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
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

const archiveCourse = async (courseId) => {
  const existing = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, status: true },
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

  return prisma.course.update({
    where: { id: courseId },
    data: { status: "ARCHIVED" },
  });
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

export default {
  getAvailableCourses,
  getSemesters,
  getCourseById,
  createCourse,
  archiveCourse,
  getDoctors,
};

