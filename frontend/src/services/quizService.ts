import api from "./api";
import type { ApiResponse } from "../types/course";
import type {
  AttemptReview,
  AttemptState,
  CreateQuizPayload,
  Quiz,
  QuizAnalytics,
  QuizReportAttemptRow,
  QuizSettingsPayload,
  QuizStatus,
  QuizSubmitResult,
} from "../types/quiz";

export async function getCourseQuizzes(courseId: number): Promise<Quiz[]> {
  const response = await api.get<ApiResponse<Quiz[]>>(
    `/courses/${courseId}/quizzes`
  );
  return response.data.data;
}

export async function getQuizById(quizId: number): Promise<Quiz> {
  const response = await api.get<ApiResponse<Quiz>>(`/quizzes/${quizId}`);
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

export async function updateQuiz(
  quizId: number,
  payload: Partial<QuizSettingsPayload>
): Promise<Quiz> {
  const response = await api.patch<ApiResponse<Quiz>>(
    `/quizzes/${quizId}`,
    payload
  );
  return response.data.data;
}

export async function updateQuizStatus(
  quizId: number,
  status: QuizStatus
): Promise<Quiz> {
  const response = await api.patch<ApiResponse<Quiz>>(
    `/quizzes/${quizId}/status`,
    { status }
  );
  return response.data.data;
}

export async function deleteQuiz(quizId: number): Promise<void> {
  await api.delete(`/quizzes/${quizId}`);
}

export async function addQuestionsToQuiz(
  quizId: number,
  items: Array<{
    questionId?: number;
    randomCategoryId?: number;
    isRandom?: boolean;
    randomCount?: number;
    marks?: number;
    inlineQuestion?: Record<string, unknown>;
  }>
): Promise<Quiz> {
  const response = await api.post<ApiResponse<Quiz>>(
    `/quizzes/${quizId}/questions`,
    { items }
  );
  return response.data.data;
}

export async function updateQuizQuestionsOrder(
  quizId: number,
  items: Array<{ quizQuestionId: number; orderIndex: number; marks?: number }>
): Promise<Quiz> {
  const response = await api.put<ApiResponse<Quiz>>(
    `/quizzes/${quizId}/questions/order`,
    { items }
  );
  return response.data.data;
}

export async function removeQuizQuestion(
  quizId: number,
  quizQuestionId: number
): Promise<Quiz> {
  const response = await api.delete<ApiResponse<Quiz>>(
    `/quizzes/${quizId}/questions/${quizQuestionId}`
  );
  return response.data.data;
}

// Student Attempt & Preview Lifecycle
export async function startQuizAttempt(quizId: number): Promise<AttemptState> {
  const response = await api.post<ApiResponse<AttemptState>>(
    `/quizzes/${quizId}/attempts/start`
  );
  return response.data.data;
}

export async function startQuizPreview(quizId: number): Promise<AttemptState> {
  const response = await api.post<ApiResponse<AttemptState>>(
    `/quizzes/${quizId}/preview`
  );
  return response.data.data;
}

export async function getAttemptState(attemptId: number): Promise<AttemptState> {
  const response = await api.get<ApiResponse<AttemptState>>(
    `/attempts/${attemptId}`
  );
  return response.data.data;
}

export async function autosaveAttempt(
  attemptId: number,
  payload: {
    answers?: Array<{
      questionId: number;
      selectedOptionId?: number | null;
      answerText?: string | null;
      answerJson?: Record<string, unknown> | null;
    }>;
    flags?: Array<{ questionId: number; isFlagged: boolean }>;
    currentQuestionIndex?: number;
  }
): Promise<{ saved: boolean; savedAt: string; remainingSeconds: number }> {
  const response = await api.put<
    ApiResponse<{ saved: boolean; savedAt: string; remainingSeconds: number }>
  >(`/attempts/${attemptId}/answers`, payload);
  return response.data.data;
}

export async function submitAttempt(
  attemptId: number,
  answers?: Array<{
    questionId: number;
    selectedOptionId?: number | null;
    answerText?: string | null;
    answerJson?: Record<string, unknown> | null;
  }>
): Promise<QuizSubmitResult> {
  const response = await api.post<ApiResponse<QuizSubmitResult>>(
    `/attempts/${attemptId}/submit`,
    answers ? { answers } : {}
  );
  return response.data.data;
}

export async function getAttemptReview(
  attemptId: number
): Promise<AttemptReview> {
  const response = await api.get<ApiResponse<AttemptReview>>(
    `/attempts/${attemptId}/review`
  );
  return response.data.data;
}

// Reports, Manual Grading, Regrade & Gradebook
export async function getQuizAttemptsReport(
  quizId: number,
  params?: { student?: string; status?: string; page?: number; limit?: number }
): Promise<{
  quiz: {
    id: number;
    title: string;
    totalMarks: number;
    passingGrade: number | null;
    gradingMethod: string;
  };
  items: QuizReportAttemptRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const response = await api.get(`/quizzes/${quizId}/attempts`, { params });
  return response.data.data;
}

export async function gradeAttemptManually(
  attemptId: number,
  grades: Array<{
    questionId: number;
    awardedMarks: number;
    graderFeedback?: string;
  }>,
  release = true
): Promise<void> {
  await api.patch(`/attempts/${attemptId}/grade`, { grades, release });
}

export async function releaseQuizResults(
  quizId: number,
  isReleased = true,
  attemptId?: number
): Promise<void> {
  await api.patch(`/quizzes/${quizId}/release`, { isReleased, attemptId });
}

export async function regradeQuizAttempts(
  quizId: number
): Promise<{ regradedCount: number }> {
  const response = await api.post<ApiResponse<{ regradedCount: number }>>(
    `/quizzes/${quizId}/regrade`
  );
  return response.data.data;
}

export async function getQuizAnalytics(quizId: number): Promise<QuizAnalytics> {
  const response = await api.get<ApiResponse<QuizAnalytics>>(
    `/quizzes/${quizId}/analytics`
  );
  return response.data.data;
}

export async function downloadQuizResultsCsv(quizId: number): Promise<void> {
  const response = await api.get(`/quizzes/${quizId}/export`, {
    responseType: "blob",
  });
  const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `quiz_${quizId}_results.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function getCourseQuizGrades(courseId: number) {
  const response = await api.get(`/courses/${courseId}/quiz-grades`);
  return response.data.data;
}
