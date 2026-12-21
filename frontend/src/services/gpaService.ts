import api from "./api";
import type {
  AdminStudentDetailReport,
  AdminStudentPerformanceRow,
  CourseGradebookResponse,
  GpaPolicy,
  StudentGpaReport,
} from "../types/gpa";

export async function getMyGpaReport(): Promise<StudentGpaReport> {
  const res = await api.get<{ success: boolean; data: StudentGpaReport }>("/gpa/me");
  return res.data.data;
}

export async function getGpaPolicy(): Promise<GpaPolicy> {
  const res = await api.get<{ success: boolean; data: GpaPolicy }>("/gpa/policy");
  return res.data.data;
}

export async function updateGpaPolicy(payload: Partial<GpaPolicy>): Promise<GpaPolicy> {
  const res = await api.put<{ success: boolean; data: GpaPolicy }>(
    "/gpa/admin/policy",
    payload
  );
  return res.data.data;
}

export async function recalculateAllGrades(): Promise<{
  scanned: number;
  updatedCount: number;
}> {
  const res = await api.post<{
    success: boolean;
    data: { scanned: number; updatedCount: number };
  }>("/gpa/admin/recalculate");
  return res.data.data;
}

export async function getCourseGradebook(
  courseId: number
): Promise<CourseGradebookResponse> {
  const res = await api.get<{ success: boolean; data: CourseGradebookResponse }>(
    `/gpa/courses/${courseId}/gradebook`
  );
  return res.data.data;
}

export async function saveStudentCourseGrade(
  courseId: number,
  studentId: number,
  payload: { numericalGrade: number; publish: boolean; notes?: string }
) {
  const res = await api.put<{ success: boolean; message: string; data: unknown }>(
    `/gpa/courses/${courseId}/students/${studentId}/grade`,
    payload
  );
  return res.data;
}

export async function publishAllCourseGrades(courseId: number) {
  const res = await api.post<{
    success: boolean;
    message: string;
    data: { publishedCount: number };
  }>(`/gpa/courses/${courseId}/publish-all`);
  return res.data;
}

export async function getAdminStudentsPerformance(
  search = ""
): Promise<AdminStudentPerformanceRow[]> {
  const res = await api.get<{
    success: boolean;
    data: AdminStudentPerformanceRow[];
  }>("/gpa/admin/students", {
    params: search.trim() ? { search: search.trim() } : undefined,
  });
  return res.data.data;
}

export async function getAdminStudentGpaDetail(
  studentId: number
): Promise<AdminStudentDetailReport> {
  const res = await api.get<{ success: boolean; data: AdminStudentDetailReport }>(
    `/gpa/admin/students/${studentId}`
  );
  return res.data.data;
}
