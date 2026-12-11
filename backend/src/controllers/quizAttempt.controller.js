import quizAttemptService from "../services/quizAttempt.service.js";

const startAttempt = async (req, res, next) => {
  try {
    const data = await quizAttemptService.startAttempt({
      quizId: req.params.id,
      requester: req.user,
      isPreview: false,
    });
    return res.status(200).json({
      success: true,
      message: "Quiz attempt ready",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const startPreviewAttempt = async (req, res, next) => {
  try {
    const data = await quizAttemptService.startAttempt({
      quizId: req.params.id,
      requester: req.user,
      isPreview: true,
    });
    return res.status(200).json({
      success: true,
      message: "Quiz preview ready",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getAttemptState = async (req, res, next) => {
  try {
    const data = await quizAttemptService.getAttemptState({
      attemptId: req.params.attemptId,
      requester: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const autosaveAttempt = async (req, res, next) => {
  try {
    const data = await quizAttemptService.autosaveAttempt({
      attemptId: req.params.attemptId,
      payload: req.body,
      requester: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const submitAttempt = async (req, res, next) => {
  try {
    const data = await quizAttemptService.submitAttempt({
      attemptId: req.params.attemptId,
      payload: req.body,
      requester: req.user,
    });
    return res.status(200).json({
      success: true,
      message: "Quiz submitted successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getAttemptReview = async (req, res, next) => {
  try {
    const data = await quizAttemptService.getAttemptReview({
      attemptId: req.params.attemptId,
      requester: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export default {
  startAttempt,
  startPreviewAttempt,
  getAttemptState,
  autosaveAttempt,
  submitAttempt,
  getAttemptReview,
};
