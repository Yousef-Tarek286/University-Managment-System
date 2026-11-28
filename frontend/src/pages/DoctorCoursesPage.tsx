import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import Button from "../components/layout/common/Button";
import Modal from "../components/layout/common/Modal";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import {
  getCourseStudents,
  getDoctorCourses,
} from "../services/doctorService";
import type { Course } from "../types/course";
import type { CourseRoster } from "../types/doctor";
import "./DoctorCoursesPage.css";

type UserRole = "STUDENT" | "DOCTOR" | "ADMIN";

function normalizeRole(role?: string): UserRole {
  if (role === "DOCTOR" || role === "ADMIN" || role === "STUDENT") {
    return role;
  }
  return "STUDENT";
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

export function DoctorCoursesPage() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const username = user?.fullName || "Guest";

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Roster modal state
  const [isRosterOpen, setIsRosterOpen] = useState(false);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [selectedRoster, setSelectedRoster] = useState<CourseRoster | null>(
    null
  );

  useEffect(() => {
    if (role !== "DOCTOR") {
      setLoading(false);
      return;
    }

    const fetchAssignedCourses = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await getDoctorCourses();
        setCourses(data);
      } catch (err) {
        setError(getErrorMessage(err, "Failed to load your assigned courses."));
      } finally {
        setLoading(false);
      }
    };

    fetchAssignedCourses();
  }, [role]);

  const handleOpenRoster = async (courseId: number) => {
    setIsRosterOpen(true);
    setRosterLoading(true);
    setRosterError(null);
    setSelectedRoster(null);

    try {
      const roster = await getCourseStudents(courseId);
      setSelectedRoster(roster);
    } catch (err) {
      setRosterError(getErrorMessage(err, "Failed to load class roster."));
    } finally {
      setRosterLoading(false);
    }
  };

  return (
    <MainLayout role={role} username={username}>
      <div className="doctor-courses-page">
        <div className="doctor-page-header">
          <div>
            <h1>My Assigned Courses</h1>
            <p>View your assigned courses, class rosters, and course materials.</p>
          </div>
          <Link
            to="/dashboard"
            className="btn btn-secondary"
            style={{ textDecoration: "none" }}
          >
            Back to Dashboard
          </Link>
        </div>

        {role !== "DOCTOR" ? (
          <Card title="Access Restricted">
            <p style={{ color: "#b91c1c", margin: 0 }}>
              Only doctors can view assigned courses and class rosters.
            </p>
          </Card>
        ) : (
          <>
            {loading && <LoadingSpinner message="Loading assigned courses..." />}

            {!loading && error && (
              <Card title="Error">
                <p style={{ color: "#b91c1c", margin: 0 }}>{error}</p>
              </Card>
            )}

            {!loading && !error && courses.length === 0 && (
              <Card title="No Assigned Courses">
                <p style={{ margin: 0, color: "#64748b" }}>
                  You do not have any courses assigned to you yet.
                </p>
              </Card>
            )}

            {!loading && !error && courses.length > 0 && (
              <div className="doctor-courses-grid">
                {courses.map((course) => (
                  <article key={course.id} className="doctor-course-card">
                    <div className="doctor-course-badges">
                      <span className="doctor-course-code">
                        {course.courseCode}
                      </span>
                      <span className="doctor-course-semester">
                        {course.semester?.name || "No Semester"}
                      </span>
                    </div>

                    <h2 className="doctor-course-title">{course.courseName}</h2>
                    <p className="doctor-course-desc">
                      {course.description || "No course description provided."}
                    </p>

                    <div className="doctor-course-stats">
                      <strong>{course.enrolledCount}</strong> / {course.capacity}{" "}
                      students enrolled ({course.status})
                    </div>

                    <div className="doctor-course-actions">
                      <Button
                        variant="primary"
                        onClick={() => handleOpenRoster(course.id)}
                      >
                        View Roster
                      </Button>
                      <Link
                        to={`/courses/${course.id}`}
                        className="btn btn-secondary"
                        style={{ textDecoration: "none" }}
                      >
                        Course Details
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <Modal
              title={
                selectedRoster
                  ? `Class Roster — ${selectedRoster.course.courseCode} (${selectedRoster.students.length})`
                  : "Class Roster"
              }
              isOpen={isRosterOpen}
              onClose={() => setIsRosterOpen(false)}
            >
              {rosterLoading && (
                <LoadingSpinner message="Loading enrolled students..." />
              )}

              {!rosterLoading && rosterError && (
                <p style={{ color: "#b91c1c", margin: 0 }}>{rosterError}</p>
              )}

              {!rosterLoading &&
                !rosterError &&
                selectedRoster &&
                selectedRoster.students.length === 0 && (
                  <p style={{ color: "#64748b", margin: 0 }}>
                    No students are currently enrolled in this course.
                  </p>
                )}

              {!rosterLoading &&
                !rosterError &&
                selectedRoster &&
                selectedRoster.students.length > 0 && (
                  <div className="roster-table-wrapper">
                    <table className="roster-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Student Number</th>
                          <th>Email</th>
                          <th>Department</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedRoster.students.map((student) => (
                          <tr key={student.enrollmentId}>
                            <td>
                              <strong>{student.fullName}</strong>
                            </td>
                            <td>{student.studentNumber || "—"}</td>
                            <td>{student.email}</td>
                            <td>{student.department || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
            </Modal>
          </>
        )}
      </div>
    </MainLayout>
  );
}

export default DoctorCoursesPage;
