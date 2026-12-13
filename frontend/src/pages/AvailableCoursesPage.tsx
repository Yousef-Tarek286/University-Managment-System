import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import { CourseCard } from "../components/CourseCard";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { AppIcon, BrandCrest } from "../components/layout/common/AppIcon";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/useTheme";
import { getAvailableCourses, getSemesters } from "../services/courseService";
import {
  dropCourse,
  enrollInCourse,
  getApiErrorMessage,
  getMyCourses,
  getMyWaitlist,
  joinWaitlist,
  leaveWaitlist,
} from "../services/enrollmentService";
import type { Course, Semester } from "../types/course";
import "./AvailableCoursesPage.css";

export function AvailableCoursesPage() {
  const { user } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const isStudent = user?.role === "STUDENT";

  const [courses, setCourses] = useState<Course[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [enrolledMap, setEnrolledMap] = useState<Record<number, number>>({});
  const [waitlistMap, setWaitlistMap] = useState<Record<number, number>>({});

  const [search, setSearch] = useState("");
  const [selectedSemester, setSelectedSemester] = useState("");
  const [selectedType, setSelectedType] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [actionCourseId, setActionCourseId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    getSemesters()
      .then((data) => setSemesters(data))
      .catch((err) => console.error("Failed to load semesters:", err));
  }, []);

  const loadMyEnrollments = useCallback(async () => {
    if (!isStudent) {
      setEnrolledMap({});
      setWaitlistMap({});
      return;
    }
    try {
      const [myCourses, myWaitlist] = await Promise.all([
        getMyCourses(),
        getMyWaitlist(),
      ]);
      const map: Record<number, number> = {};
      for (const item of myCourses) {
        map[item.id] = item.enrollmentId;
      }
      setEnrolledMap(map);

      const wMap: Record<number, number> = {};
      for (const w of myWaitlist) {
        wMap[w.courseId] = w.position;
      }
      setWaitlistMap(wMap);
    } catch (err) {
      console.error("Failed to load student enrollments:", err);
    }
  }, [isStudent]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadMyEnrollments();
    });
    return () => {
      cancelled = true;
    };
  }, [loadMyEnrollments]);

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

  const handleJoinWaitlist = async (courseId: number) => {
    setFeedback(null);
    setActionCourseId(courseId);
    try {
      const res = await joinWaitlist(courseId);
      setWaitlistMap((prev) => ({
        ...prev,
        [courseId]: res.data.position,
      }));
      setCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? { ...c, waitlistCount: (c.waitlistCount ?? 0) + 1 }
            : c
        )
      );
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Failed to join waitlist"),
      });
    } finally {
      setActionCourseId(null);
    }
  };

  const handleLeaveWaitlist = async (courseId: number) => {
    setFeedback(null);
    setActionCourseId(courseId);
    try {
      const res = await leaveWaitlist(courseId);
      setWaitlistMap((prev) => {
        const next = { ...prev };
        delete next[courseId];
        return next;
      });
      setCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? {
                ...c,
                waitlistCount: Math.max(0, (c.waitlistCount ?? 1) - 1),
              }
            : c
        )
      );
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Failed to leave waitlist"),
      });
    } finally {
      setActionCourseId(null);
    }
  };

  const content = (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-copy">
          <h1 className="page-title">Course Catalog</h1>
          <p className="page-subtitle">
            Browse active university courses, assigned instructors, and live
            seat availability.
          </p>
        </div>

        <div className="page-header-actions">
          <span className="badge badge-neutral badge-pill">
            {courses.length} {courses.length === 1 ? "Course" : "Courses"}
          </span>
          {isStudent ? (
            <Link to="/my-courses" className="btn btn-secondary btn-link">
              My Courses ({Object.keys(enrolledMap).length})
            </Link>
          ) : !user ? (
            <Link to="/login" className="btn btn-primary btn-link">
              Sign in to enroll
            </Link>
          ) : null}
        </div>
      </header>

      <section className="catalog-filters">
        <div className="search-input-wrap">
          <AppIcon name="search" size={17} className="search-input-icon" />
          <input
            type="text"
            className="form-control search-input"
            placeholder="Search by course code or title (e.g. CS101, Database)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="form-control semester-select"
          value={selectedSemester}
          onChange={(e) => setSelectedSemester(e.target.value)}
          aria-label="Filter by semester"
        >
          <option value="">All semesters</option>
          {semesters.map((sem) => (
            <option key={sem.id} value={String(sem.id)}>
              {sem.name}
            </option>
          ))}
        </select>

        <select
          className="form-control semester-select"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          aria-label="Filter by session type"
        >
          <option value="">All section types</option>
          <option value="Lecture">Lectures</option>
          <option value="Lab">Labs</option>
          <option value="Tutorial">Tutorials</option>
        </select>
      </section>

      {feedback && (
        <div
          className={`alert ${
            feedback.type === "success" ? "alert-success" : "alert-error"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {isLoading ? (
        <LoadingSpinner message="Loading courses..." />
      ) : courses.length === 0 ? (
        <div className="empty-state">
          <p>No courses match your current search or semester filter.</p>
        </div>
      ) : (
        <section className="courses-grid">
          {courses
            .filter((course) =>
              selectedType
                ? (course.sessionType || "Lecture") === selectedType
                : true
            )
            .map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                showActions
                isAuthenticatedStudent={isStudent}
                isEnrolled={Boolean(enrolledMap[course.id])}
                isWaitlisted={Boolean(waitlistMap[course.id])}
                waitlistPosition={waitlistMap[course.id]}
                isActionLoading={actionCourseId === course.id}
                onEnroll={handleEnroll}
                onDrop={handleDrop}
                onJoinWaitlist={handleJoinWaitlist}
                onLeaveWaitlist={handleLeaveWaitlist}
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

  return (
    <div className="public-catalog-shell">
      <header className="public-topbar">
        <Link to="/login" className="public-brand">
          <BrandCrest size={28} />
          <span>UniPortal</span>
        </Link>

        <div className="public-topbar-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={
              darkMode ? "Switch to light mode" : "Switch to dark mode"
            }
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          >
            <AppIcon name={darkMode ? "sun" : "moon"} size={18} />
          </button>
          <Link to="/login" className="btn btn-primary btn-sm btn-link">
            Sign in
          </Link>
        </div>
      </header>
      <main className="public-catalog-main">{content}</main>
    </div>
  );
}
