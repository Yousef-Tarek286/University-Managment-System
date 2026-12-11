
import api from "./api";
import type {
  ApiResponse,
  Assignment,
  AssignmentSubmission,
  CreateAssignmentData,
  SubmissionDownload,
} from "../types/assignment";

// Retrieve assignments for a course.
export const getCourseAssignments = async (
  courseId: number
): Promise<Assignment[]> => {
  const response = await api.get<ApiResponse<Assignment[]>>(
    `/courses/${courseId}/assignments`
  );

  return response.data.data;
};

// Create an assignment.
export const createAssignment = async (
  courseId: number,
  assignmentData: CreateAssignmentData
): Promise<Assignment> => {
  const response = await api.post<ApiResponse<Assignment>>(
    `/courses/${courseId}/assignments`,
    assignmentData
  );

  return response.data.data;
};

// Submit text, a file, or both.
export const submitAssignment = async (
  assignmentId: number,
  formData: FormData
): Promise<AssignmentSubmission> => {
  const response = await api.post<ApiResponse<AssignmentSubmission>>(
    `/assignments/${assignmentId}/submit`,
    formData
  );

  return response.data.data;
};

// Retrieve all submissions for an assignment (doctor only).
export const getAssignmentSubmissions = async (
  assignmentId: number
): Promise<AssignmentSubmission[]> => {
  const response = await api.get<ApiResponse<AssignmentSubmission[]>>(
    `/assignments/${assignmentId}/submissions`
  );

  return response.data.data;
};

// Generate a temporary download link.
export const getSubmissionDownloadUrl = async (
  submissionId: number
): Promise<SubmissionDownload> => {
  const response = await api.get<ApiResponse<SubmissionDownload>>(
    `/submissions/${submissionId}/download`
  );

  return response.data.data;
};
