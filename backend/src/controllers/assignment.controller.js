
import assignmentService from "../services/assignment.service.js";

const parsePositiveInt = (value) => {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
};

const assignmentController = {
  // POST /api/courses/:id/assignments
  async createAssignment(req, res) {
    try {
      const courseId = parsePositiveInt(req.params.id);

      if (!courseId) {
        return res.status(400).json({
          success: false,
          message: "Invalid course ID.",
        });
      }

    const assignment = await assignmentService.createAssignment({
    courseId,
    title: req.body.title,
    description: req.body.description,
    dueDate: req.body.dueDate,
    maxScore: req.body.maxScore,
    requester: req.user,
    });

      return res.status(201).json({
        success: true,
        message: "Assignment created successfully.",
        data: assignment,
      });
    } catch (error) {
      console.error("Create assignment error:", error);

      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to create assignment.",
      });
    }
  },

  // GET /api/courses/:id/assignments
  async getCourseAssignments(req, res) {
    try {
      const courseId = parsePositiveInt(req.params.id);

      if (!courseId) {
        return res.status(400).json({
          success: false,
          message: "Invalid course ID.",
        });
      }

      const assignments = await assignmentService.getCourseAssignments(
        courseId,
        req.user
      );

      return res.status(200).json({
        success: true,
        message: "Assignments retrieved successfully.",
        data: assignments,
      });
    } catch (error) {
      console.error("Get assignments error:", error);

      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to retrieve assignments.",
      });
    }
  },

  // POST /api/assignments/:id/submit
  async submitAssignment(req, res) {
    try {
      const assignmentId = parsePositiveInt(req.params.id);

      if (!assignmentId) {
        return res.status(400).json({
          success: false,
          message: "Invalid assignment ID.",
        });
      }

      const submission = await assignmentService.submitAssignment({
        assignmentId,
        studentId: req.user.id,
        textContent: req.body.textContent,
        file: req.file,
      });

      return res.status(201).json({
        success: true,
        message: "Assignment submitted successfully.",
        data: submission,
      });
    } catch (error) {
      console.error("Submit assignment error:", error);

      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to submit assignment.",
      });
    }
  },

  // GET /api/assignments/:id/submissions
  async getAssignmentSubmissions(req, res) {
    try {
      const assignmentId = parsePositiveInt(req.params.id);

      if (!assignmentId) {
        return res.status(400).json({
          success: false,
          message: "Invalid assignment ID.",
        });
      }

      const submissions =
        await assignmentService.getAssignmentSubmissions(
          assignmentId,
          req.user
        );

      return res.status(200).json({
        success: true,
        message: "Submissions retrieved successfully.",
        data: submissions,
      });
    } catch (error) {
      console.error("Get submissions error:", error);

      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to retrieve submissions.",
      });
    }
  },

  // GET /api/submissions/:id/download
  async downloadSubmission(req, res) {
    try {
      const submissionId = parsePositiveInt(req.params.id);

      if (!submissionId) {
        return res.status(400).json({
          success: false,
          message: "Invalid submission ID.",
        });
      }

      const result =
        await assignmentService.getSubmissionDownloadUrl(
          submissionId,
          req.user
        );

      return res.status(200).json({
        success: true,
        message: "Download link generated successfully.",
        data: result,
      });
    } catch (error) {
      console.error("Download submission error:", error);

      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to download submission.",
      });
    }
  },
};

export default assignmentController;
