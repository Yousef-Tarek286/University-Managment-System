import api from "./api";
import type { ApiResponse } from "../types/course";
import type {
  CreateQuizPayload,
  Quiz,
  QuizSubmitResult,
} from "../types/quiz";

export async function getCourseQuizzes(courseId: number): Promise<Quiz[]> {
  const response = await api.get<ApiResponse<Quiz[]>>(
    `/courses/${courseId}/quizzes`
  );
  return response.data.data;
}

export async function createCourseQuiz(
  courseId: number,
  payload: CreateQuizPayload
): Promise<Quiz> {
  const response = await api.post<ApiResponse<Quiz>>(
    `/courses/${courseId}/quizzes`,
    payload
  );
  return response.data.data;
}

export async function submitQuizAttempt(
  quizId: number,
  answers: Array<{ questionId: number; selectedOptionId: number | null }>
): Promise<QuizSubmitResult> {
  const response = await api.post<ApiResponse<QuizSubmitResult>>(
    `/quizzes/${quizId}/attempt`,
    { answers }
  );
  return response.data.data;
}
