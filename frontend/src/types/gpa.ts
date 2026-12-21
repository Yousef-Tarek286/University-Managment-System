export type RepeatPolicy = "REPLACE_LATEST" | "REPLACE_HIGHEST" | "COUNT_BOTH";

export interface GradingScaleBand {
  letter: string;
  minScore: number;
  maxScore: number;
  points: number;
}

export interface StandingThreshold {
  label: string;
  minGpa: number;
  tone: "success" | "info" | "warning" | "danger";
}

export interface GpaPolicy {
  id?: number;
  gradingScale: GradingScaleBand[];
  standingThresholds: StandingThreshold[];
  minPassingGrade: number;
  repeatPolicy: RepeatPolicy;
  includeFailedInGpa: boolean;
  includedStatuses: string[];
  updatedAt?: string | null;
}

export interface AcademicStanding {
  label: string;
  tone: "success" | "info" | "warning" | "danger" | "neutral";
  minGpa: number | null;
}

export interface GpaCourseRow {
  enrollmentId: number;
  courseId: number;
  courseCode: string;
  baseCourseCode: string;
  courseName: string;
  semesterId: number | null;
  semesterName: string;
  creditHours: number;
  status: string;
  isGradePublished: boolean;
  numericalGrade: number | null;
  letterGrade: string | null;
  gradePoints: number | null;
  qualityPoints: number | null;
  isFailed: boolean;
  includedInCgpa: boolean;
  repeatStatus: "REPLACED" | "REPEAT_ACTIVE" | "REPEATED_COUNTED" | null;
  excludedReason: string | null;
  gradePublishedAt: string | null;
}

export interface GpaSemesterSummary {
  semesterId: number | null;
  semesterName: string;
  startDate: string | null;
  endDate: string | null;
  isActive: boolean;
  totalCreditHours: number;
  totalRegisteredCreditHours: number;
  totalQualityPoints: number;
  semesterGpa: number | null;
  cumulativeGpa: number | null;
  courses: GpaCourseRow[];
}

export interface StudentGpaReport {
  currentSemesterId: number | null;
  currentSemesterName: string | null;
  currentSemesterGpa: number | null;
  cumulativeGpa: number | null;
  totalQualityPoints: number;
  totalGpaCredits: number;
  totalCompletedCredits: number;
  totalRegisteredCredits: number;
  completedCoursesCount: number;
  academicStanding: AcademicStanding;
  semesters: GpaSemesterSummary[];
  policy: GpaPolicy;
}

export interface GradebookStudentRow {
  enrollmentId: number;
  studentId: number;
  fullName: string;
  email: string;
  studentNumber: string | null;
  enrollmentStatus: string;
  suggestedPercentage: number | null;
  earnedMarks: number;
  possibleMarks: number;
  finalNumericalGrade: number | null;
  finalLetterGrade: string | null;
  finalGradePoints: number | null;
  isGradePublished: boolean;
  gradePublishedAt: string | null;
  gradeNotes: string | null;
}

export interface CourseGradebookResponse {
  course: {
    id: number;
    courseCode: string;
    courseName: string;
    creditHours: number;
    sessionType: string;
    semester: { id: number; name: string } | null;
  };
  policy: {
    gradingScale: GradingScaleBand[];
    minPassingGrade: number;
  };
  students: GradebookStudentRow[];
}

export interface AdminStudentPerformanceRow {
  studentId: number;
  fullName: string;
  email: string;
  studentNumber: string | null;
  department: string | null;
  cumulativeGpa: number | null;
  currentSemesterGpa: number | null;
  totalCompletedCredits: number;
  totalRegisteredCredits: number;
  completedCoursesCount: number;
  academicStanding: AcademicStanding;
}

export interface AdminStudentDetailReport extends StudentGpaReport {
  student: {
    id: number;
    fullName: string;
    email: string;
    studentNumber: string | null;
    department: string | null;
  };
}
