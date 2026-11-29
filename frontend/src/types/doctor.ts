export interface EnrolledStudent {
  enrollmentId: number;
  enrollmentDate: string;
  id: number;
  fullName: string;
  email: string;
  studentNumber: string | null;
  department: string | null;
}

export interface CourseRoster {
  course: {
    id: number;
    courseCode: string;
    courseName: string;
  };
  students: EnrolledStudent[];
}
