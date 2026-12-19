// =================================================================
// types/course.ts — TypeScript Interfaces for Courses & Enrollments
// =================================================================

export interface CourseDoctor {
  id: number;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
}

export interface Semester {
  id: number;
  name: string;
  isActive: boolean;
  registrationOpen: boolean;
}

export interface Course {
  id: number;
  courseName: string;
  courseCode: string;
  description: string | null;
  capacity: number;
  creditHours?: number;
  enrolledCount: number;
  waitlistCount?: number;
  remainingSeats: number;
  status: "ACTIVE" | "ARCHIVED";
  sessionType?: string;
  sectionNumber?: string | null;
  daysOfWeek?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  sessionsPerWeek?: number;
  room?: string | null;
  doctor: CourseDoctor | null;
  semester: Semester | null;
}

export interface EnrolledCourse extends Course {
  enrollmentId: number;
  enrollmentDate: string;
}

export interface EnrollResponse {
  enrollmentId: number;
  status: "ENROLLED" | "DROPPED" | "COMPLETED";
  enrollmentDate: string;
  course: {
    id: number;
    courseCode: string;
    courseName: string;
    capacity: number;
    enrolledCount: number;
    remainingSeats: number;
  };
}

export interface DropResponse {
  id: number;
  courseId: number;
  status: "DROPPED";
  promotedStudentId?: number | null;
}

export interface WaitlistJoinResponse {
  enrollmentId: number;
  courseId: number;
  courseCode: string;
  status: "WAITLISTED";
  position: number;
}

export interface WaitlistEntry {
  enrollmentId: number;
  courseId: number;
  courseCode: string;
  courseName: string;
  sessionType?: string;
  sectionNumber?: string | null;
  position: number;
  totalWaiting?: number;
}

export interface AssessmentGradeItem {
  type: "QUIZ" | "ASSIGNMENT";
  id: number;
  title: string;
  gradingMethod?: string;
  earned: number;
  possible: number;
  percentage: number | null;
}

export interface CourseGradeSummary {
  courseId: number;
  courseCode: string;
  courseName: string;
  quizzesAttempted: number;
  totalQuizzes: number;
  assignmentsGraded: number;
  totalAssignments: number;
  earnedMarks: number;
  possibleMarks: number;
  percentage: number | null;
  letterGrade: string;
  assessments?: AssessmentGradeItem[];
}

export interface StudentGradesOverview {
  overallAverage: number | null;
  gradedCoursesCount: number;
  courses: CourseGradeSummary[];
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

