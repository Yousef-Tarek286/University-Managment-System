// =================================================================
// pages/AvailableCoursesPage.tsx — Course Browsing & Registration
// =================================================================

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import { CourseCard } from "../components/CourseCard";
import { useAuth } from "../context/AuthContext";
import { getAvailableCourses, getSemesters } from "../services/courseService";
import {
  dropCourse,
  enrollInCourse,
  getApiErrorMessage,
  getMyCourses,
} from "../services/enrollmentService";
import type { Course, EnrolledCourse, Semester } from "../types/course";
import "./AvailableCoursesPage.css";

export function AvailableCoursesPage() {
  const { user } = useAuth();
  const isStudent = user?.role === "STUDENT";

  const [courses, setCourses] = useState<Course[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [enrolledMap, setEnrolledMap] = useState<Record<number, number>>({});

  const [search, setSearch] = useState("");
  const [selectedSemester, setSelectedSemester] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [actionCourseId, setActionCourseId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Load semesters once
  useEffect(() => {
    getSemesters()
      .then((data) => setSemesters(data))
      .catch((err) => console.error("Failed to load semesters:", err));
  }, []);

  // Load current student's active enrollments (courseId -> enrollmentId)
  const loadMyEnrollments = useCallback(async () => {
    if (!isStudent) {
      setEnrolledMap({});
      return;
    }
    try {
      const myCourses: EnrolledCourse[] = await getMyCourses();
      const map: Record<number, number> = {};
      for (const item of myCourses) {
        map[item.id] = item.enrollmentId;
      }
      setEnrolledMap(map);
    } catch (err) {
      console.error("Failed to load student enrollments:", err);
    }
  }, [isStudent]);

  useEffect(() => {
    loadMyEnrollments();
  }, [loadMyEnrollments]);

  // Re-fetch courses whenever search or selectedSemester changes
  useEffect(() => {
    let isCancelled = false;

    const fetchCourses = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getAvailableCourses({
          search,
          semesterId: selectedSemester,
        });
        if (!isCancelled) {
          setCourses(data);
        }
      } catch (err) {
        console.error("Failed to load courses:", err);
        if (!isCancelled) {
          setError(
            "Unable to load courses. Make sure the backend server is running on port 3000."
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    const timer = setTimeout(fetchCourses, 250);
    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [search, selectedSemester]);

  const handleEnroll = async (courseId: number) => {
    setFeedback(null);
    setActionCourseId(courseId);
    try {
      const res = await enrollInCourse(courseId);
      setEnrolledMap((prev) => ({
        ...prev,
        [courseId]: res.data.enrollmentId,
      }));
      setCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? {
                ...c,
                enrolledCount: res.data.course.enrolledCount,
                remainingSeats: res.data.course.remainingSeats,
              }
            : c
        )
      );
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Failed to enroll in course"),
      });
    } finally {
      setActionCourseId(null);
    }
  };

  const handleDrop = async (course: Course) => {
    const enrollmentId = enrolledMap[course.id];
    if (!enrollmentId) return;

    if (!window.confirm(`Drop ${course.courseCode} — ${course.courseName}?`)) {
      return;
    }

    setFeedback(null);
    setActionCourseId(course.id);
    try {
      const res = await dropCourse(enrollmentId);
      setEnrolledMap((prev) => {
        const next = { ...prev };
        delete next[course.id];
        return next;
      });
      setCourses((prev) =>
        prev.map((c) =>
          c.id === course.id
            ? {
                ...c,
                enrolledCount: Math.max(0, c.enrolledCount - 1),
                remainingSeats: Math.min(c.capacity, c.remainingSeats + 1),
              }
            : c
        )
      );
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Failed to drop course"),
      });
    } finally {
      setActionCourseId(null);
    }
  };

  const content = (
    <div className="catalog-page">
      <header className="catalog-header">
        <div>
          <h1>Available Courses</h1>
          <p>Browse active university courses, instructors, and seat availability.</p>
        </div>
        <div className="header-actions">
          <span className="course-count-pill">
            {courses.length} {courses.length === 1 ? "Course" : "Courses"}
          </span>
          {isStudent ? (
            <Link to="/my-courses" className="header-nav-link">
              My Courses ({Object.keys(enrolledMap).length})
            </Link>
          ) : !user ? (
            <Link to="/login" className="header-nav-link">
              Sign In to Enroll
            </Link>
          ) : null}
        </div>
      </header>

      <section className="catalog-filters">
        <input
          type="text"
          className="search-input"
          placeholder="Search by course code or name (e.g. CS101, Database)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          className="semester-select"
          value={selectedSemester}
          onChange={(e) => setSelectedSemester(e.target.value)}
        >
          <option value="">All Semesters</option>
          {semesters.map((sem) => (
            <option key={sem.id} value={String(sem.id)}>
              {sem.name}
            </option>
          ))}
        </select>
      </section>

      {feedback && (
        <div
          className={
            feedback.type === "success" ? "catalog-success" : "catalog-error"
          }
        >
          {feedback.text}
        </div>
      )}

      {error && <div className="catalog-error">{error}</div>}

      {isLoading ? (
        <div className="catalog-state">Loading courses...</div>
      ) : courses.length === 0 ? (
        <div className="catalog-state">
          No courses match your current search or semester filter.
        </div>
      ) : (
        <section className="courses-grid">
          {courses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              showActions
              isAuthenticatedStudent={isStudent}
              isEnrolled={Boolean(enrolledMap[course.id])}
              isActionLoading={actionCourseId === course.id}
              onEnroll={handleEnroll}
              onDrop={handleDrop}
            />
          ))}
        </section>
      )}
    </div>
  );

  if (user) {
    const role =
      user.role === "DOCTOR" || user.role === "ADMIN" || user.role === "STUDENT"
        ? user.role
        : "STUDENT";
    return (
      <MainLayout role={role} username={user.fullName}>
        {content}
      </MainLayout>
    );
  }

  return content;
}
