// =================================================================
// pages/MyCoursesPage.tsx — Student's Enrolled Courses (STU-04)
// =================================================================

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CourseCard } from "../components/CourseCard";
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
    <div className="catalog-page">
      <header className="catalog-header">
        <div>
          <h1>My Enrolled Courses</h1>
          <p>Manage your registered courses for the current semester.</p>
        </div>
        <div className="header-actions">
          <span className="course-count-pill">
            {courses.length} Enrolled
          </span>
          <Link to="/courses" className="header-nav-link">
            Browse Courses
          </Link>
        </div>
      </header>

      {feedback && (
        <div
          className={
            feedback.type === "success" ? "catalog-success" : "catalog-error"
          }
        >
          {feedback.text}
        </div>
      )}

      {!isStudent ? (
        <div className="catalog-state">
          Please <Link to="/login">sign in as a student</Link> to view your enrolled courses.
        </div>
      ) : isLoading ? (
        <div className="catalog-state">Loading your courses...</div>
      ) : courses.length === 0 ? (
        <div className="catalog-state">
          You are not enrolled in any courses yet.{" "}
          <Link to="/courses">Browse available courses</Link> to register.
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
  );
}
