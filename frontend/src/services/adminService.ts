import api from "./api";
import type { ApiResponse, Course, CourseDoctor, Semester } from "../types/course";

export interface AdminSemester extends Semester {
  startDate: string;
  endDate: string;
  _count?: {
    courses: number;
  };
}

export interface RoomOption {
  id: number;
  name: string;
  building: string | null;
  type: string;
  capacity: number;
}

export interface CreateCoursePayload {
  courseCode: string;
  courseName: string;
  description?: string;
  capacity: number;
  semesterId?: number | null;
  doctorId?: number | null;
  sessionType?: string;
  sectionNumber?: string;
  daysOfWeek?: string;
  startTime?: string;
  endTime?: string;
  sessionsPerWeek?: number;
  room?: string;
}

export interface CreateSemesterPayload {
  name: string;
  startDate: string;
  endDate: string;
  registrationOpen?: boolean;
}

export async function getAllCourses(): Promise<Course[]> {
  const response = await api.get<ApiResponse<Course[]>>(
    "/courses?includeArchived=true"
  );
  return response.data.data;
}

export async function createCourse(
  payload: CreateCoursePayload
): Promise<Course> {
  const response = await api.post<ApiResponse<Course>>("/courses", payload);
  return response.data.data;
}

export async function archiveCourse(courseId: number): Promise<void> {
  await api.patch(`/courses/${courseId}/archive`);
}

export async function assignCourseDoctor(
  courseId: number,
  doctorId: number | null
): Promise<Course> {
  const response = await api.patch<ApiResponse<Course>>(
    `/courses/${courseId}/doctor`,
    { doctorId }
  );
  return response.data.data;
}

export async function getDoctors(): Promise<CourseDoctor[]> {
  const response = await api.get<ApiResponse<CourseDoctor[]>>(
    "/courses/doctors"
  );
  return response.data.data;
}

export async function getRooms(): Promise<RoomOption[]> {
  const response = await api.get<ApiResponse<RoomOption[]>>("/courses/rooms");
  return response.data.data;
}

export async function getAdminSemesters(): Promise<AdminSemester[]> {
  const response = await api.get<ApiResponse<AdminSemester[]>>("/semesters");
  return response.data.data;
}

export async function createSemester(
  payload: CreateSemesterPayload
): Promise<AdminSemester> {
  const response = await api.post<ApiResponse<AdminSemester>>(
    "/semesters",
    payload
  );
  return response.data.data;
}

export async function toggleSemesterStatus(
  semesterId: number,
  registrationOpen?: boolean
): Promise<AdminSemester> {
  const response = await api.patch<ApiResponse<AdminSemester>>(
    `/semesters/${semesterId}/status`,
    registrationOpen !== undefined ? { registrationOpen } : {}
  );
  return response.data.data;
}
