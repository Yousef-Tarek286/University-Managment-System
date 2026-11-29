// =================================================================
// controllers/semester.controller.js — HTTP Handlers for Semesters
// =================================================================

import semesterService from "../services/semester.service.js";

const getSemesters = async (_req, res) => {
  try {
    const semesters = await semesterService.getAllSemesters();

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

const createSemester = async (req, res) => {
  try {
    const semester = await semesterService.createSemester(req.body || {});

    return res.status(201).json({
      success: true,
      message: "Semester created successfully",
      data: semester,
    });
  } catch (error) {
    console.error("Error creating semester:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to create semester",
    });
  }
};

const toggleRegistrationStatus = async (req, res) => {
  try {
    const semesterId = Number(req.params.id);
    if (!Number.isInteger(semesterId) || semesterId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid semester ID",
      });
    }

    const updated = await semesterService.toggleSemesterRegistration(
      semesterId,
      req.body?.registrationOpen
    );

    return res.status(200).json({
      success: true,
      message: `Semester registration is now ${updated.registrationOpen ? "open" : "closed"}`,
      data: updated,
    });
  } catch (error) {
    console.error("Error updating semester status:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to update semester status",
    });
  }
};

export default {
  getSemesters,
  createSemester,
  toggleRegistrationStatus,
};
