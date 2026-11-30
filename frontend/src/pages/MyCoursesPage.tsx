import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import { CourseCard } from "../components/CourseCard";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import {
  dropCourse,
  getApiErrorMessage,
  getMyCourses,
} from "../services/enrollmentService";
import type { Course, EnrolledCourse } from "../types/course";
import "./AvailableCoursesPage.css";

export function MyCoursesPage() {
  const { user } = useAuth();
  const isStudent = user?.role === "STUDENT";

  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [droppingId, setDroppingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isStudent) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    getMyCourses()
      .then((data) => setCourses(data))
      .catch((err) => {
        setFeedback({
          type: "error",
          text: getApiErrorMessage(err, "Unable to load your enrolled courses"),
        });
      })
      .finally(() => setIsLoading(false));
  }, [isStudent]);

  const handleDrop = async (course: Course) => {
    const target = courses.find((c) => c.id === course.id);
    if (!target) return;

    if (!window.confirm(`Drop ${target.courseCode} — ${target.courseName}?`)) {
      return;
    }

    setFeedback(null);
    setDroppingId(target.id);
    try {
      const res = await dropCourse(target.enrollmentId);
      setCourses((prev) => prev.filter((c) => c.id !== target.id));
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Failed to drop course"),
      });
    } finally {
      setDroppingId(null);
    }
  };

  return (
    <MainLayout role="STUDENT" username={user?.fullName || "Student"}>
      <div className="page-container">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">My Courses</h1>
            <p className="page-subtitle">
              Open materials, read course announcements, or manage semester
              registrations.
            </p>
          </div>
          <div className="page-header-actions">
            <span className="badge badge-neutral badge-pill">
              {courses.length} Enrolled
            </span>
            <Link to="/courses" className="btn btn-primary btn-link">
              Browse Catalog
            </Link>
          </div>
        </header>

        {feedback && (
          <div
            className={`alert ${
              feedback.type === "success" ? "alert-success" : "alert-error"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {!isStudent ? (
          <div className="empty-state">
            <p>
              Please <Link to="/login">sign in as a student</Link> to view your
              enrolled courses.
            </p>
          </div>
        ) : isLoading ? (
          <LoadingSpinner message="Loading your courses..." />
        ) : courses.length === 0 ? (
          <div className="empty-state">
            <p>
              You are not enrolled in any courses yet.{" "}
              <Link to="/courses">Browse available courses</Link> to register.
            </p>
          </div>
        ) : (
          <section className="courses-grid">
            {courses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                showActions
                isAuthenticatedStudent
                isEnrolled
                isActionLoading={droppingId === course.id}
                onDrop={handleDrop}
              />
            ))}
          </section>
        )}
      </div>
    </MainLayout>
  );
}
