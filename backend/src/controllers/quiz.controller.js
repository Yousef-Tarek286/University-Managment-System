import quizService from "../services/quiz.service.js";

const createQuiz = async (req, res, next) => {
  try {
    const quiz = await quizService.createQuiz({
      courseId: req.params.id,
      payload: req.body,
      requester: req.user,
    });

    return res.status(201).json({
      success: true,
      message: "Quiz created successfully",
      data: quiz,
    });
  } catch (error) {
    next(error);
  }
};

const getCourseQuizzes = async (req, res, next) => {
  try {
    const quizzes = await quizService.getCourseQuizzes({
      courseId: req.params.id,
      requester: req.user,
    });

    return res.status(200).json({
      success: true,
      message: "Quizzes retrieved successfully",
      data: quizzes,
    });
  } catch (error) {
    next(error);
  }
};

const getQuizById = async (req, res, next) => {
  try {
    const quiz = await quizService.getQuizById({
      quizId: req.params.id,
      requester: req.user,
    });

    return res.status(200).json({
      success: true,
      data: quiz,
    });
  } catch (error) {
    next(error);
  }
};

const updateQuiz = async (req, res, next) => {
  try {
    const quiz = await quizService.updateQuiz({
      quizId: req.params.id,
      payload: req.body,
      requester: req.user,
    });

    return res.status(200).json({
      success: true,
      message: "Quiz updated successfully",
      data: quiz,
    });
  } catch (error) {
    next(error);
  }
};

const updateQuizStatus = async (req, res, next) => {
  try {
    const quiz = await quizService.updateQuizStatus({
      quizId: req.params.id,
      status: req.body?.status,
      requester: req.user,
    });

    return res.status(200).json({
      success: true,
      message: `Quiz status updated to ${quiz.status}`,
      data: quiz,
    });
  } catch (error) {
    next(error);
  }
};

const deleteQuiz = async (req, res, next) => {
  try {
    const data = await quizService.deleteQuiz({
      quizId: req.params.id,
      requester: req.user,
    });

    return res.status(200).json({
      success: true,
      message: "Quiz deleted successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const addQuestionsToQuiz = async (req, res, next) => {
  try {
    const quiz = await quizService.addQuestionsToQuiz({
      quizId: req.params.id,
      items: req.body?.items,
      requester: req.user,
    });

    return res.status(200).json({
      success: true,
      message: "Questions added to quiz",
      data: quiz,
    });
  } catch (error) {
    next(error);
  }
};

const updateQuizQuestionsOrder = async (req, res, next) => {
  try {
    const quiz = await quizService.updateQuizQuestionsOrder({
      quizId: req.params.id,
      items: req.body?.items,
      requester: req.user,
    });

    return res.status(200).json({
      success: true,
      message: "Quiz questions updated",
      data: quiz,
    });
  } catch (error) {
    next(error);
  }
};

const removeQuizQuestion = async (req, res, next) => {
  try {
    const quiz = await quizService.removeQuizQuestion({
      quizId: req.params.id,
      quizQuestionId: req.params.quizQuestionId,
      requester: req.user,
    });

    return res.status(200).json({
      success: true,
      message: "Question removed from quiz",
      data: quiz,
    });
  } catch (error) {
    next(error);
  }
};

const submitQuizAttempt = async (req, res, next) => {
  try {
    const result = await quizService.submitQuizAttempt({
      quizId: req.params.id,
      answers: req.body?.answers,
      studentId: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: "Quiz submitted and graded successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export default {
  createQuiz,
  getCourseQuizzes,
  getQuizById,
  updateQuiz,
  updateQuizStatus,
  deleteQuiz,
  addQuestionsToQuiz,
  updateQuizQuestionsOrder,
  removeQuizQuestion,
  submitQuizAttempt,
};
