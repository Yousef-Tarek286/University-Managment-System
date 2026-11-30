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
      <div className="page-container">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">Assigned Courses</h1>
            <p className="page-subtitle">
              Inspect class rosters, manage materials, and publish updates for
              your sections.
            </p>
          </div>
          <div className="page-header-actions">
            <span className="badge badge-neutral badge-pill">
              {courses.length} {courses.length === 1 ? "Course" : "Courses"}
            </span>
            <Link to="/dashboard" className="btn btn-secondary btn-link">
              Back to Dashboard
            </Link>
          </div>
        </header>

        {role !== "DOCTOR" ? (
          <Card title="Access Restricted">
            <div className="alert alert-error">
              Only doctors can view assigned courses and class rosters.
            </div>
          </Card>
        ) : (
          <>
            {loading && <LoadingSpinner message="Loading assigned courses..." />}

            {!loading && error && (
              <Card title="Unable to Load Courses">
                <div className="alert alert-error">{error}</div>
              </Card>
            )}

            {!loading && !error && courses.length === 0 && (
              <div className="empty-state">
                <p>You do not have any courses assigned to you yet.</p>
              </div>
            )}

            {!loading && !error && courses.length > 0 && (
              <div className="doctor-courses-grid">
                {courses.map((course) => {
                  const fillPercentage =
                    course.capacity > 0
                      ? Math.min(
                          100,
                          Math.round((course.enrolledCount / course.capacity) * 100)
                        )
                      : 0;

                  return (
                    <article key={course.id} className="doctor-course-card">
                      <div className="doctor-course-top">
                        <div className="doctor-course-badges">
                          <span className="badge badge-code">
                            {course.courseCode}
                          </span>
                          <span className="badge badge-neutral">
                            {course.semester?.name || "Unassigned"}
                          </span>
                        </div>
                        <span
                          className={`badge badge-pill ${
                            course.status === "ACTIVE"
                              ? "badge-success"
                              : "badge-neutral"
                          }`}
                        >
                          {course.status === "ACTIVE" ? "Active" : "Archived"}
                        </span>
                      </div>

                      <div className="doctor-course-body">
                        <h2 className="doctor-course-title">
                          {course.courseName}
                        </h2>
                        <p className="doctor-course-desc">
                          {course.description ||
                            "No course description provided."}
                        </p>
                      </div>

                      <div className="doctor-capacity-block">
                        <div className="doctor-capacity-text">
                          <span>
                            <strong>{course.enrolledCount}</strong> /{" "}
                            {course.capacity} students enrolled
                          </span>
                          <span>{fillPercentage}%</span>
                        </div>
                        <div className="doctor-capacity-track">
                          <div
                            className="doctor-capacity-fill"
                            style={{ width: `${fillPercentage}%` }}
                          />
                        </div>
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
                          className="btn btn-secondary btn-link"
                        >
                          Course Details
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <Modal
              size="lg"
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
                <div className="alert alert-error">{rosterError}</div>
              )}

              {!rosterLoading &&
                !rosterError &&
                selectedRoster &&
                selectedRoster.students.length === 0 && (
                  <div className="empty-state">
                    <p>No students are currently enrolled in this course.</p>
                  </div>
                )}

              {!rosterLoading &&
                !rosterError &&
                selectedRoster &&
                selectedRoster.students.length > 0 && (
                  <div className="data-table-wrapper">
                    <table className="data-table">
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
