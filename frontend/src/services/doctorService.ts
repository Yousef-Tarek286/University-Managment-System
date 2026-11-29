import api from "./api";
import type { ApiResponse, Course } from "../types/course";
import type { CourseRoster } from "../types/doctor";

export async function getDoctorCourses(): Promise<Course[]> {
  const response = await api.get<ApiResponse<Course[]>>("/doctor/courses");
  return response.data.data;
}

export async function getCourseStudents(
  courseId: number
): Promise<CourseRoster> {
  const response = await api.get<ApiResponse<CourseRoster>>(
    `/courses/${courseId}/students`
  );
  return response.data.data;
}
