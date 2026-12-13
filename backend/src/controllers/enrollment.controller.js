// =================================================================
// controllers/enrollment.controller.js — HTTP Handlers for Enrollment
// =================================================================

import * as enrollmentService from "../services/enrollment.service.js";

/**
 * POST /api/enrollments
 * Body: { courseId }
 */
const register = async (req, res, next) => {
  try {
    const result = await enrollmentService.registerForCourse({
      studentId: req.user.id, // Always trust verified JWT user, never req.body
      courseId: req.body?.courseId,
    });

    return res.status(201).json({
      success: true,
      message: `Successfully enrolled in ${result.course.courseCode}`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/enrollments/my-courses
 */
const getMyCourses = async (req, res, next) => {
  try {
    const courses = await enrollmentService.getMyCourses(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Enrolled courses retrieved successfully",
      data: courses,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/enrollments/:id
 */
const dropCourse = async (req, res, next) => {
  try {
    const result = await enrollmentService.dropCourse({
      enrollmentId: req.params.id,
      studentId: req.user.id,
    });

    return res.status(200).json({
      success: true,
      message: "Course dropped successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/courses/:id/waitlist
 */
const joinWaitlist = async (req, res, next) => {
  try {
    const result = await enrollmentService.joinWaitlist({
      studentId: req.user.id,
      courseId: req.params.id,
    });

    return res.status(201).json({
      success: true,
      message: `Added to waitlist (#${result.position}) for ${result.courseCode}`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/courses/:id/waitlist
 */
const leaveWaitlist = async (req, res, next) => {
  try {
    const result = await enrollmentService.leaveWaitlist({
      studentId: req.user.id,
      courseId: req.params.id,
    });

    return res.status(200).json({
      success: true,
      message: `Removed from waitlist for ${result.courseCode}`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/enrollments/waitlist
 */
const getMyWaitlist = async (req, res, next) => {
  try {
    const waitlist = await enrollmentService.getMyWaitlist(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Waitlist retrieved successfully",
      data: waitlist,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/enrollments/grades
 */
const getMyGrades = async (req, res, next) => {
  try {
    const grades = await enrollmentService.getMyGrades(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Grades retrieved successfully",
      data: grades,
    });
  } catch (error) {
    next(error);
  }
};

export {
  register,
  getMyCourses,
  dropCourse,
  joinWaitlist,
  leaveWaitlist,
  getMyWaitlist,
  getMyGrades,
};
