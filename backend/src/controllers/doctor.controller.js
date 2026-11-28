// =================================================================
// controllers/doctor.controller.js — HTTP Handlers for Doctor Routes
// =================================================================

import doctorService from "../services/doctor.service.js";

/**
 * GET /api/doctor/courses
 */
const getMyCourses = async (req, res) => {
  try {
    const courses = await doctorService.getDoctorCourses(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Assigned courses retrieved successfully",
      data: courses,
    });
  } catch (error) {
    console.error("Error fetching doctor courses:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve assigned courses",
    });
  }
};

/**
 * GET /api/courses/:id/students
 */
const getCourseStudents = async (req, res) => {
  try {
    const courseId = Number(req.params.id);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID",
      });
    }

    const roster = await doctorService.getCourseStudents({
      courseId,
      requesterId: req.user.id,
      requesterRole: req.user.role,
    });

    return res.status(200).json({
      success: true,
      message: "Class roster retrieved successfully",
      data: roster,
    });
  } catch (error) {
    console.error("Error fetching class roster:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to retrieve class roster",
    });
  }
};

export default {
  getMyCourses,
  getCourseStudents,
};
