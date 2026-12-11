import api from "./api";
import type { ApiResponse } from "../types/course";
import type {
  BankQuestion,
  QuestionCategory,
  QuestionPayload,
} from "../types/quiz";

export async function listQuestionCategories(
  courseId: number
): Promise<QuestionCategory[]> {
  const response = await api.get<ApiResponse<QuestionCategory[]>>(
    `/courses/${courseId}/question-categories`
  );
  return response.data.data;
}

export async function createQuestionCategory(
  courseId: number,
  payload: { name: string; description?: string; parentId?: number | null }
): Promise<QuestionCategory> {
  const response = await api.post<ApiResponse<QuestionCategory>>(
    `/courses/${courseId}/question-categories`,
    payload
  );
  return response.data.data;
}

export async function updateQuestionCategory(
  categoryId: number,
  payload: { name?: string; description?: string; parentId?: number | null }
): Promise<QuestionCategory> {
  const response = await api.patch<ApiResponse<QuestionCategory>>(
    `/question-categories/${categoryId}`,
    payload
  );
  return response.data.data;
}

export async function deleteQuestionCategory(categoryId: number): Promise<void> {
  await api.delete(`/question-categories/${categoryId}`);
}

export async function listBankQuestions(
  courseId: number,
  params?: {
    categoryId?: string | number;
    questionType?: string;
    search?: string;
    page?: number;
    limit?: number;
  }
): Promise<{
  items: BankQuestion[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const response = await api.get(`/courses/${courseId}/questions`, { params });
  return response.data.data;
}

export async function createBankQuestion(
  courseId: number,
  payload: QuestionPayload
): Promise<BankQuestion> {
  const response = await api.post<ApiResponse<BankQuestion>>(
    `/courses/${courseId}/questions`,
    payload
  );
  return response.data.data;
}

export async function updateBankQuestion(
  questionId: number,
  payload: Partial<QuestionPayload>
): Promise<BankQuestion> {
  const response = await api.patch<ApiResponse<BankQuestion>>(
    `/questions/${questionId}`,
    payload
  );
  return response.data.data;
}

export async function duplicateBankQuestion(
  questionId: number
): Promise<BankQuestion> {
  const response = await api.post<ApiResponse<BankQuestion>>(
    `/questions/${questionId}/duplicate`
  );
  return response.data.data;
}

export async function deleteBankQuestion(questionId: number): Promise<void> {
  await api.delete(`/questions/${questionId}`);
}

export async function uploadQuestionAttachment(
  courseId: number,
  file: File
): Promise<{
  attachmentUrl: string;
  attachmentName: string;
  previewUrl: string;
}> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await api.post(`/courses/${courseId}/questions/upload-attachment`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data.data;
}

export async function getQuestionAttachmentUrl(
  questionId: number
): Promise<{ url: string; fileName: string | null }> {
  const response = await api.get(`/questions/${questionId}/attachment`);
  return response.data.data;
}
