import questionBankService from "../services/questionBank.service.js";

const listCategories = async (req, res, next) => {
  try {
    const data = await questionBankService.listCategories({
      courseId: req.params.id,
      requester: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const data = await questionBankService.createCategory({
      courseId: req.params.id,
      name: req.body?.name,
      description: req.body?.description,
      parentId: req.body?.parentId,
      requester: req.user,
    });
    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const data = await questionBankService.updateCategory({
      categoryId: req.params.categoryId,
      name: req.body?.name,
      description: req.body?.description,
      parentId: req.body?.parentId,
      requester: req.user,
    });
    return res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const data = await questionBankService.deleteCategory({
      categoryId: req.params.categoryId,
      requester: req.user,
    });
    return res.status(200).json({
      success: true,
      message: "Category deleted successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const listQuestions = async (req, res, next) => {
  try {
    const data = await questionBankService.listQuestions({
      courseId: req.params.id,
      categoryId: req.query.categoryId,
      questionType: req.query.questionType,
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
      requester: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const createQuestion = async (req, res, next) => {
  try {
    const data = await questionBankService.createQuestion({
      courseId: req.params.id,
      payload: req.body,
      requester: req.user,
    });
    return res.status(201).json({
      success: true,
      message: "Question added to bank",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const updateQuestion = async (req, res, next) => {
  try {
    const data = await questionBankService.updateQuestion({
      questionId: req.params.questionId,
      payload: req.body,
      requester: req.user,
    });
    return res.status(200).json({
      success: true,
      message: "Question updated successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const duplicateQuestion = async (req, res, next) => {
  try {
    const data = await questionBankService.duplicateQuestion({
      questionId: req.params.questionId,
      requester: req.user,
    });
    return res.status(201).json({
      success: true,
      message: "Question duplicated successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const deleteQuestion = async (req, res, next) => {
  try {
    const data = await questionBankService.deleteQuestion({
      questionId: req.params.questionId,
      requester: req.user,
    });
    return res.status(200).json({
      success: true,
      message: "Question deleted successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const uploadAttachment = async (req, res, next) => {
  try {
    const data = await questionBankService.uploadQuestionAttachment({
      courseId: req.params.id,
      file: req.file,
      requester: req.user,
    });
    return res.status(201).json({
      success: true,
      message: "Attachment uploaded",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getAttachmentUrl = async (req, res, next) => {
  try {
    const data = await questionBankService.resolveQuestionAttachmentUrl({
      questionId: req.params.questionId,
      requester: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export default {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listQuestions,
  createQuestion,
  updateQuestion,
  duplicateQuestion,
  deleteQuestion,
  uploadAttachment,
  getAttachmentUrl,
};
