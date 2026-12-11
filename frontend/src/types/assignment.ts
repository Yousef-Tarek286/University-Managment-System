
export interface AssignmentSubmission {
  id: number;
  assignmentId?: number;
  studentId?: number;
  student?: {
    id: number;
    fullName: string;
    email: string;
    studentNumber: string | null;
  };
  submittedAt: string;
  textContent: string | null;
  score: number | null;
  feedback: string | null;
  hasFile: boolean;
  fileName?: string | null;
}

export interface Assignment {
  id: number;
  courseId: number;
  title: string;
  description: string | null;
  dueDate: string;
  maxScore: number;
  submissions?: AssignmentSubmission[];
}

export interface CreateAssignmentData {
  title: string;
  description: string;
  dueDate: string;
  maxScore: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface SubmissionDownload {
  downloadUrl: string;
  fileName: string;
}
