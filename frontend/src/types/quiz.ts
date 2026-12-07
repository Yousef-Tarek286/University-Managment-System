export type QuestionType = "MCQ" | "TRUE_FALSE";
export type QuizStatus = "DRAFT" | "PUBLISHED" | "CLOSED";

export interface QuizOption {
  id: number;
  optionText: string;
  isCorrect?: boolean;
}

export interface QuizQuestion {
  id: number;
  questionText: string;
  questionType: QuestionType;
  marks: number;
  orderIndex: number;
  options: QuizOption[];
}

export interface QuizAttemptSummary {
  id: number;
  score: number | null;
  status: "IN_PROGRESS" | "SUBMITTED" | "GRADED";
  submittedAt: string | null;
}

export interface Quiz {
  id: number;
  title: string;
  description: string | null;
  durationMinutes: number;
  totalMarks: number;
  startDate: string;
  endDate: string;
  status: QuizStatus;
  courseId: number;
  questions: QuizQuestion[];
  attemptCount?: number;
  myAttempt?: QuizAttemptSummary | null;
}

export interface CreateQuizPayload {
  title: string;
  description?: string;
  durationMinutes: number;
  status?: QuizStatus;
  questions: Array<{
    questionText: string;
    questionType: QuestionType;
    marks: number;
    options: Array<{
      optionText: string;
      isCorrect: boolean;
    }>;
  }>;
}

export interface QuizSubmitResult {
  attemptId: number;
  quizId: number;
  score: number;
  totalMarks: number;
  percentage: number;
  correctCount: number;
  totalQuestions: number;
  submittedAt: string;
}
