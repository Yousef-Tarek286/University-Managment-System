// =================================================================
// services/doctor.service.js — Doctor Courses & Class Roster (DOC-02, DOC-03)
// =================================================================

import prisma from "../config/prisma.js";

/**
 * Retrieves all courses assigned to the authenticated doctor.
 */
const getDoctorCourses = async (doctorId) => {
  const courses = await prisma.course.findMany({
    where: { doctorId },
    include: {
      doctor: {
        select: {
          id: true,
          fullName: true,
          email: true,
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
    remainingSeats: Math.max(0, course.capacity - course._count.enrollments),
    status: course.status,
    doctor: course.doctor,
    semester: course.semester,
  }));
};

/**
 * Retrieves the enrolled student roster for a specific course.
 * Enforces that a DOCTOR can only view rosters for courses assigned to them.
 */
const getCourseStudents = async ({ courseId, requesterId, requesterRole }) => {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      courseCode: true,
      courseName: true,
      doctorId: true,
    },
  });

  if (!course) {
    const error = new Error("Course not found");
    error.statusCode = 404;
    throw error;
  }

  if (requesterRole === "DOCTOR" && course.doctorId !== requesterId) {
    const error = new Error("You are not assigned to this course");
    error.statusCode = 403;
    throw error;
  }

  const enrollments = await prisma.enrollment.findMany({
    where: {
      courseId,
      status: "ENROLLED",
    },
    include: {
      student: {
        select: {
          id: true,
          fullName: true,
          email: true,
          studentNumber: true,
          department: true,
        },
      },
    },
    orderBy: {
      student: {
        fullName: "asc",
      },
    },
  });

  return {
    course: {
      id: course.id,
      courseCode: course.courseCode,
      courseName: course.courseName,
    },
    students: enrollments.map((e) => ({
      enrollmentId: e.id,
      enrollmentDate: e.enrollmentDate,
      ...e.student,
    })),
  };
};

export default {
  getDoctorCourses,
  getCourseStudents,
};
