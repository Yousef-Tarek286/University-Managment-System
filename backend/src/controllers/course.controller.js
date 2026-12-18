// =================================================================
// controllers/course.controller.js — HTTP Request Handlers
//
// Controllers read query/body parameters from req, call the service,
// and send a consistent JSON response back to the frontend.
// =================================================================

import courseService from "../services/course.service.js";

/**
 * GET /api/courses?search=...&semesterId=...
 */
const getCourses = async (req, res) => {
  try {
    const { search, semesterId, includeArchived } = req.query;

    const courses = await courseService.getAvailableCourses({
      search,
      semesterId,
      includeArchived: includeArchived === "true",
    });

    return res.status(200).json({
      success: true,
      message: "Courses retrieved successfully",
      data: courses,
    });
  } catch (error) {
    console.error("Error fetching courses:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve courses",
    });
  }
};

/**
 * GET /api/courses/semesters
 */
const getSemesters = async (_req, res) => {
  try {
    const semesters = await courseService.getSemesters();

    return res.status(200).json({
      success: true,
      message: "Semesters retrieved successfully",
      data: semesters,
    });
  } catch (error) {
    console.error("Error fetching semesters:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve semesters",
    });
  }
};

const getCourseById = async (req, res) => {
  try {
    const courseId = Number(req.params.id);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID",
      });
    }

    const course = await courseService.getCourseById(courseId, req.user);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Course retrieved successfully",
      data: course,
    });
  } catch (error) {
    console.error("Error fetching course:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to retrieve course",
    });
  }
};

const createCourse = async (req, res) => {
  try {
    const course = await courseService.createCourse(req.body || {});

    return res.status(201).json({
      success: true,
      message: "Course created successfully",
      data: course,
    });
  } catch (error) {
    console.error("Error creating course:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to create course",
    });
  }
};

const archiveCourse = async (req, res) => {
  try {
    const courseId = Number(req.params.id);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID",
      });
    }

    const updated = await courseService.archiveCourse(
  courseId,
  req.user.id,
  req.ip
);

    return res.status(200).json({
      success: true,
      message: "Course archived successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Error archiving course:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to archive course",
    });
  }
};

const assignDoctor = async (req, res) => {
  try {
    const courseId = Number(req.params.id);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID",
      });
    }

    const updated = await courseService.assignCourseDoctor(
      courseId,
      req.body?.doctorId ?? null
    );

    return res.status(200).json({
      success: true,
      message: updated.doctor
        ? `Assigned ${updated.doctor.fullName} to ${updated.courseCode}`
        : `Cleared instructor assignment for ${updated.courseCode}`,
      data: updated,
    });
  } catch (error) {
    console.error("Error assigning course doctor:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to update course instructor",
    });
  }
};

const getDoctors = async (_req, res) => {
  try {
    const doctors = await courseService.getDoctors();
    return res.status(200).json({
      success: true,
      message: "Doctors retrieved successfully",
      data: doctors,
    });
  } catch (error) {
    console.error("Error fetching doctors:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve doctors",
    });
  }
};

const getRooms = async (_req, res) => {
  try {
    const rooms = await courseService.getRooms();
    return res.status(200).json({
      success: true,
      message: "Rooms retrieved successfully",
      data: rooms,
    });
  } catch (error) {
    console.error("Error fetching rooms:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve rooms",
    });
  }
};

export default {
  getCourses,
  getSemesters,
  getCourseById,
  createCourse,
  archiveCourse,
  assignDoctor,
  getDoctors,
  getRooms,
};
