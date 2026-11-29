// =================================================================
// services/enrollmentService.ts — API Calls for Student Enrollment
// =================================================================

import axios from "axios";
import api from "./api";
import type {
  ApiResponse,
  DropResponse,
  EnrolledCourse,
  EnrollResponse,
} from "../types/course";

/**
 * Extracts a clean backend error message from an Axios error.
 */
export const getApiErrorMessage = (
  err: unknown,
  fallback = "Something went wrong"
): string => {
  if (axios.isAxiosError(err)) {
    const serverMessage = err.response?.data?.message;
    if (typeof serverMessage === "string" && serverMessage.trim() !== "") {
      return serverMessage;
    }
  }
  return err instanceof Error ? err.message : fallback;
};

/**
 * GET /api/enrollments/my-courses
 */
export const getMyCourses = async (): Promise<EnrolledCourse[]> => {
  const response = await api.get<ApiResponse<EnrolledCourse[]>>(
    "/enrollments/my-courses"
  );
  return response.data.data;
};

/**
 * POST /api/enrollments
 */
export const enrollInCourse = async (
  courseId: number
): Promise<ApiResponse<EnrollResponse>> => {
  const response = await api.post<ApiResponse<EnrollResponse>>("/enrollments", {
    courseId,
  });
  return response.data;
};

/**
 * DELETE /api/enrollments/:id
 */
export const dropCourse = async (
  enrollmentId: number
): Promise<ApiResponse<DropResponse>> => {
  const response = await api.delete<ApiResponse<DropResponse>>(
    `/enrollments/${enrollmentId}`
  );
  return response.data;
};
