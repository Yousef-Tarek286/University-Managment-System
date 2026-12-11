export type QuestionType =
  | "MCQ_SINGLE"
  | "MCQ_MULTI"
  | "TRUE_FALSE"
  | "SHORT_ANSWER"
  | "NUMERICAL"
  | "ESSAY"
  | "MATCHING"
  | "FILL_BLANK";

export type QuizStatus = "DRAFT" | "PUBLISHED" | "CLOSED";
export type AttemptStatus =
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "PENDING_GRADING"
  | "GRADED"
  | "EXPIRED";
export type GradingMethod = "HIGHEST" | "AVERAGE" | "FIRST" | "LAST";
export type ReviewVisibility =
  | "IMMEDIATE"
  | "AFTER_SUBMIT"
  | "AFTER_CLOSE"
  | "MANUAL_RELEASE"
  | "NEVER";

export interface QuestionCategory {
  id: number;
  name: string;
  description: string | null;
  courseId: number;
  parentId: number | null;
  _count?: { questions: number };
}

export interface QuestionConfig {
  // MCQ_MULTI / FILL_BLANK
  allowPartialCredit?: boolean;
  // SHORT_ANSWER
  caseSensitive?: boolean;
  trimWhitespace?: boolean;
  acceptedAnswers?: string[];
  // NUMERICAL
  correctValue?: number;
  tolerance?: number;
  unit?: string | null;
  // ESSAY
  minWords?: number | null;
  maxWords?: number | null;
  rubric?: string | null;
  // FILL_BLANK
  blanks?: Array<{
    index: number;
    acceptedAnswers: string[];
    caseSensitive?: boolean;
  }>;
  blankCount?: number;
}

export interface QuizOption {
  id: number;
  optionText: string;
  isCorrect?: boolean;
  matchText?: string | null;
  fraction?: number | null;
  feedback?: string | null;
  orderIndex?: number;
}

export interface BankQuestion {
  id: number;
  courseId: number;
  categoryId: number | null;
  category?: { id: number; name: string } | null;
  title: string | null;
  questionText: string;
  questionType: QuestionType;
  defaultMarks: number;
  attachmentUrl: string | null;
  attachmentName: string | null;
  generalFeedback: string | null;
  config: QuestionConfig | null;
  options: QuizOption[];
  quizUsageCount?: number;
  updatedAt?: string;
}

export interface QuizQuestion {
  quizQuestionId?: number;
  id: number;
  title?: string | null;
  questionText: string;
  questionType: QuestionType;
  marks: number;
  defaultMarks?: number;
  orderIndex: number;
  categoryId?: number | null;
  category?: { id: number; name: string } | null;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  generalFeedback?: string | null;
  config?: QuestionConfig | null;
  options: QuizOption[];
}

export interface RandomSlot {
  quizQuestionId: number;
  randomCategoryId: number;
  randomCategoryName: string;
  randomCount: number;
  marks: number;
  orderIndex: number;
}

export interface QuizAttemptSummary {
  id: number;
  attemptNumber: number;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  score: number | null;
  maxScore: number;
  percentage: number | null;
  timeTakenSeconds: number | null;
  status: AttemptStatus;
  isReleased: boolean;
  canViewReview?: boolean;
}

export interface Quiz {
  id: number;
  title: string;
  description: string | null;
  instructions: string | null;
  durationMinutes: number;
  totalMarks: number;
  maxGrade: number;
  passingGrade: number | null;
  startDate: string;
  endDate: string;
  status: QuizStatus;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  allowBackNavigation: boolean;
  questionsPerPage: number;
  gradingMethod: GradingMethod;
  showScoreWhen: ReviewVisibility;
  showCorrectAnswersWhen: ReviewVisibility;
  showFeedbackWhen: ReviewVisibility;
  courseId: number;
  questions: QuizQuestion[];
  randomSlots?: RandomSlot[];
  quizQuestions?: Array<{
    id: number;
    quizId: number;
    questionId: number | null;
    randomCategoryId: number | null;
    isRandom: boolean;
    randomCount: number;
    marks: number;
    orderIndex: number;
    randomCategory?: { id: number; name: string } | null;
    question?: BankQuestion | null;
  }>;
  attemptCount?: number;
  questionCount?: number;
  completedAttemptsCount?: number;
  attemptsRemaining?: number | null;
  activeAttemptId?: number | null;
  aggregatedScore?: number | null;
  attempts?: QuizAttemptSummary[];
  myAttempt?: QuizAttemptSummary | null;
}

export interface QuestionPayload {
  categoryId?: number | null;
  title?: string | null;
  questionText: string;
  questionType: QuestionType;
  defaultMarks: number;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  generalFeedback?: string | null;
  config?: QuestionConfig | null;
  options?: Array<{
    optionText: string;
    isCorrect: boolean;
    matchText?: string | null;
    feedback?: string | null;
  }>;
}

export interface QuizSettingsPayload {
  title: string;
  description?: string | null;
  instructions?: string | null;
  durationMinutes: number;
  startDate?: string;
  endDate?: string;
  status?: QuizStatus;
  maxGrade?: number;
  passingGrade?: number | null;
  maxAttempts?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  allowBackNavigation?: boolean;
  questionsPerPage?: number;
  gradingMethod?: GradingMethod;
  showScoreWhen?: ReviewVisibility;
  showCorrectAnswersWhen?: ReviewVisibility;
  showFeedbackWhen?: ReviewVisibility;
}

export interface CreateQuizPayload extends QuizSettingsPayload {
  questions?: QuestionPayload[];
  quizQuestions?: Array<{
    questionId?: number;
    randomCategoryId?: number;
    isRandom?: boolean;
    randomCount?: number;
    marks?: number;
  }>;
}

// Student Attempt Taking State
export interface AttemptTakingQuestion {
  id: number;
  title: string | null;
  questionText: string;
  questionType: QuestionType;
  marks: number;
  orderIndex: number;
  isFlagged: boolean;
  attachmentUrl: string | null;
  attachmentName: string | null;
  options: Array<{ id: number; optionText: string }>;
  matchChoices: string[];
  config: QuestionConfig | null;
}

export interface SavedAnswerValue {
  questionId: number;
  selectedOptionId?: number | null;
  answerText?: string | null;
  answerJson?: {
    selectedOptionIds?: number[];
    matches?: Record<string, string>;
    blanks?: string[];
  } | null;
  updatedAt?: string;
}

export interface AttemptState {
  attemptId: number;
  quizId: number;
  courseId: number;
  attemptNumber?: number;
  status: AttemptStatus;
  isPreview?: boolean;
  expired?: boolean;
  startedAt?: string;
  expiresAt?: string;
  submittedAt?: string | null;
  remainingSeconds?: number;
  maxScore: number;
  score?: number | null;
  percentage?: number | null;
  canViewReview?: boolean;
  currentQuestionIndex?: number;
  quizSettings?: {
    title: string;
    description: string | null;
    instructions: string | null;
    durationMinutes: number;
    allowBackNavigation: boolean;
    questionsPerPage: number;
    passingGrade: number | null;
    maxAttempts: number;
  };
  questions?: AttemptTakingQuestion[];
  answers?: Record<number, SavedAnswerValue>;
}

export interface QuizSubmitResult {
  attemptId: number;
  quizId: number;
  status?: AttemptStatus;
  isPreview?: boolean;
  score: number | null;
  maxScore?: number;
  totalMarks?: number;
  percentage: number | null;
  correctCount?: number | null;
  totalQuestions: number;
  hasManualQuestions?: boolean;
  canShowScore?: boolean;
  passed?: boolean | null;
  timeTakenSeconds?: number;
  submittedAt: string;
}

export interface AttemptReviewQuestion {
  questionId: number;
  title: string | null;
  questionText: string;
  questionType: QuestionType;
  marks: number;
  orderIndex: number;
  attachmentUrl: string | null;
  attachmentName: string | null;
  options: QuizOption[];
  studentAnswer: {
    selectedOptionId: number | null;
    answerText: string | null;
    answerJson: SavedAnswerValue["answerJson"];
    awardedMarks?: number;
    isCorrect?: boolean | null;
    graderFeedback?: string | null;
  } | null;
  generalFeedback?: string | null;
  correctSummary?: {
    correctValue?: number;
    tolerance?: number;
    unit?: string | null;
    blanks?: Array<{ index: number; acceptedAnswers: string[] }>;
    acceptedAnswers?: string[];
  };
}

export interface AttemptReview {
  attemptId: number;
  quizId: number;
  courseId: number;
  quizTitle: string;
  attemptNumber: number;
  status: AttemptStatus;
  isPreview: boolean;
  isReleased: boolean;
  startedAt: string;
  submittedAt: string | null;
  timeTakenSeconds: number | null;
  maxScore: number;
  passingGrade: number | null;
  student: {
    id: number;
    fullName: string;
    email: string;
    studentNumber: string | null;
  } | null;
  visibility: {
    canShowScore: boolean;
    canShowAnswers: boolean;
    canShowFeedback: boolean;
  };
  score: number | null;
  percentage: number | null;
  passed: boolean | null;
  questions: AttemptReviewQuestion[];
}

export interface QuizReportAttemptRow {
  id: number;
  attemptNumber: number;
  student: {
    id: number;
    fullName: string;
    email: string;
    studentNumber: string | null;
  };
  status: AttemptStatus;
  score: number | null;
  maxScore: number;
  percentage: number | null;
  isReleased: boolean;
  startedAt: string;
  submittedAt: string | null;
  timeTakenSeconds: number | null;
  answeredCount: number;
  totalQuestions: number;
}

export interface QuizAnalytics {
  quiz: {
    id: number;
    title: string;
    courseId: number;
    totalMarks: number;
    passingGrade: number | null;
    gradingMethod: GradingMethod;
  };
  summary: {
    totalAttempts: number;
    completedAttempts: number;
    inProgressAttempts: number;
    pendingGradingAttempts: number;
    uniqueStudents: number;
    avgScore: number;
    avgPercentage: number;
    highestScore: number;
    lowestScore: number;
    avgTimeSeconds: number;
    passedCount: number | null;
  };
  questionAnalytics: Array<{
    questionId: number;
    questionText: string;
    questionType: QuestionType;
    maxMarks: number;
    appearances: number;
    answeredCount: number;
    unansweredCount: number;
    correctCount: number;
    averageMarks: number;
    correctRate: number;
    unansweredRate: number;
  }>;
  studentSummary: Array<{
    student: { id: number; fullName: string };
    attemptCount: number;
    finalScore: number | null;
  }>;
}
