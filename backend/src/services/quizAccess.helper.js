import prisma from "../config/prisma.js";
import AppError from "../utils/AppError.js";

/**
 * Verifies that the requester is allowed to access a course
 * (ADMIN, assigned DOCTOR, or ENROLLED STUDENT).
 */
export async function verifyCourseAccess(courseId, requester, db = prisma) {
  const parsedCourseId = Number(courseId);
  if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
    throw new AppError("Invalid course ID", 400);
  }

  const course = await db.course.findUnique({
    where: { id: parsedCourseId },
    select: { id: true, doctorId: true, courseCode: true, courseName: true },
  });

  if (!course) {
    throw new AppError("Course not found", 404);
  }

  if (requester.role === "ADMIN") {
    return course;
  }

  if (requester.role === "DOCTOR") {
    if (course.doctorId !== requester.id) {
      throw new AppError("You are not assigned to this course", 403);
    }
    return course;
  }

  if (requester.role === "STUDENT") {
    const enrollment = await db.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: requester.id,
          courseId: parsedCourseId,
        },
      },
      select: { status: true },
    });

    if (!enrollment || enrollment.status !== "ENROLLED") {
      throw new AppError(
        "You must be enrolled in this course to access quizzes",
        403
      );
    }
    return course;
  }

  throw new AppError("Unauthorized", 403);
}

/**
 * Verifies that the requester is ADMIN or the DOCTOR assigned to the course.
 */
export async function assertStaffCourseAccess(courseId, requester, db = prisma) {
  if (requester.role !== "ADMIN" && requester.role !== "DOCTOR") {
    throw new AppError("Only doctors or admins can manage course quizzes", 403);
  }
  return verifyCourseAccess(courseId, requester, db);
}
