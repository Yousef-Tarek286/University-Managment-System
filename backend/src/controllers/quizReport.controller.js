import quizReportService from "../services/quizReport.service.js";

const getQuizAttemptsReport = async (req, res, next) => {
  try {
    const data = await quizReportService.getQuizAttemptsReport({
      quizId: req.params.id,
      studentQuery: req.query.student,
      status: req.query.status,
      page: req.query.page,
      limit: req.query.limit,
      requester: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const gradeAttemptManually = async (req, res, next) => {
  try {
    const data = await quizReportService.gradeAttemptManually({
      attemptId: req.params.attemptId,
      grades: req.body?.grades,
      release: req.body?.release !== undefined ? Boolean(req.body.release) : true,
      requester: req.user,
    });
    return res.status(200).json({
      success: true,
      message: "Attempt graded successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const releaseQuizResults = async (req, res, next) => {
  try {
    const data = await quizReportService.releaseQuizResults({
      quizId: req.params.id,
      attemptId: req.body?.attemptId,
      isReleased:
        req.body?.isReleased !== undefined ? Boolean(req.body.isReleased) : true,
      requester: req.user,
    });
    return res.status(200).json({
      success: true,
      message: "Release status updated",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const regradeQuizAttempts = async (req, res, next) => {
  try {
    const data = await quizReportService.regradeQuizAttempts({
      quizId: req.params.id,
      requester: req.user,
    });
    return res.status(200).json({
      success: true,
      message: `Regraded ${data.regradedCount} attempt(s)`,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getQuizAnalytics = async (req, res, next) => {
  try {
    const data = await quizReportService.getQuizAnalytics({
      quizId: req.params.id,
      requester: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const exportQuizResultsCsv = async (req, res, next) => {
  try {
    const { filename, csv } = await quizReportService.exportQuizResultsCsv({
      quizId: req.params.id,
      requester: req.user,
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
};

const getCourseQuizGrades = async (req, res, next) => {
  try {
    const data = await quizReportService.getCourseQuizGrades({
      courseId: req.params.id,
      requester: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export default {
  getQuizAttemptsReport,
  gradeAttemptManually,
  releaseQuizResults,
  regradeQuizAttempts,
  getQuizAnalytics,
  exportQuizResultsCsv,
  getCourseQuizGrades,
};
