// =================================================================
// controllers/gpa.controller.js — HTTP Handlers for GPA & Gradebook
// =================================================================

import prisma from "../config/prisma.js";
import * as gpaService from "../services/gpa.service.js";

const getMyGpa = async (req, res, next) => {
  try {
    const data = await gpaService.getStudentGpaReport(prisma, req.user.id);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const getPolicy = async (_req, res, next) => {
  try {
    const data = await gpaService.getOrCreateGpaPolicy(prisma);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const updatePolicy = async (req, res, next) => {
  try {
    const data = await gpaService.updateGpaPolicy(
      prisma,
      req.body || {},
      req.user,
      req.ip
    );
    return res.status(200).json({
      success: true,
      message: "GPA policy updated successfully.",
      data,
    });
  } catch (err) {
    next(err);
  }
};

const recalculateAll = async (req, res, next) => {
  try {
    const data = await gpaService.recalculateAllPublishedGrades(prisma, {
      actor: req.user,
      ipAddress: req.ip,
    });
    return res.status(200).json({
      success: true,
      message: `Recalculated grades (${data.updatedCount} updated out of ${data.scanned}).`,
      data,
    });
  } catch (err) {
    next(err);
  }
};

const getCourseGradebook = async (req, res, next) => {
  try {
    const data = await gpaService.getCourseGradebook(
      prisma,
      req.params.courseId,
      req.user
    );
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const saveGrade = async (req, res, next) => {
  try {
    const { numericalGrade, publish, notes } = req.body || {};
    const data = await gpaService.saveCourseGrade(prisma, {
      courseId: req.params.courseId,
      studentId: req.params.studentId,
      numericalGrade,
      publish: Boolean(publish),
      notes,
      actor: req.user,
      ipAddress: req.ip,
    });
    return res.status(200).json({
      success: true,
      message: publish
        ? "Final grade published and student GPA updated."
        : "Grade saved as draft.",
      data,
    });
  } catch (err) {
    next(err);
  }
};

const publishAll = async (req, res, next) => {
  try {
    const data = await gpaService.publishAllCourseGrades(prisma, {
      courseId: req.params.courseId,
      actor: req.user,
      ipAddress: req.ip,
    });
    return res.status(200).json({
      success: true,
      message: `Published ${data.publishedCount} grade(s).`,
      data,
    });
  } catch (err) {
    next(err);
  }
};

const getAdminStudents = async (req, res, next) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const data = await gpaService.getAdminStudentsPerformance(prisma, { search });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const getAdminStudentReport = async (req, res, next) => {
  try {
    const studentId = Number(req.params.studentId);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ success: false, message: "Invalid student ID" });
    }
    const student = await prisma.user.findUnique({
      where: { id: studentId },
      select: { id: true, fullName: true, email: true, studentNumber: true, department: true },
    });
    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }
    const report = await gpaService.getStudentGpaReport(prisma, studentId);
    return res.status(200).json({ success: true, data: { student, ...report } });
  } catch (err) {
    next(err);
  }
};

export {
  getMyGpa,
  getPolicy,
  updatePolicy,
  recalculateAll,
  getCourseGradebook,
  saveGrade,
  publishAll,
  getAdminStudents,
  getAdminStudentReport,
};
