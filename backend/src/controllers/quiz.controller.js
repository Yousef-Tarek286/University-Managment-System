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
  submitQuizAttempt,
};
