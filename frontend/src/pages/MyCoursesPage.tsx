import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import Button from "../components/layout/common/Button";
import { CourseCard } from "../components/CourseCard";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import {
  dropCourse,
  getApiErrorMessage,
  getMyCourses,
  getMyGrades,
  getMyWaitlist,
  leaveWaitlist,
} from "../services/enrollmentService";
import type {
  Course,
  EnrolledCourse,
  StudentGradesOverview,
  WaitlistEntry,
} from "../types/course";
import "./AvailableCoursesPage.css";

export function MyCoursesPage() {
  const { user } = useAuth();
  const isStudent = user?.role === "STUDENT";

  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [grades, setGrades] = useState<StudentGradesOverview | null>(null);
  const [expandedCourseId, setExpandedCourseId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [droppingId, setDroppingId] = useState<number | null>(null);
  const [leavingWaitlistId, setLeavingWaitlistId] = useState<number | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      await Promise.resolve();
      if (cancelled) return;
      if (!isStudent) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        const [coursesData, gradesData, waitlistData] = await Promise.all([
          getMyCourses(),
          getMyGrades().catch(() => null),
          getMyWaitlist().catch(() => []),
        ]);
        if (!cancelled) {
          setCourses(coursesData);
          setGrades(gradesData);
          setWaitlist(waitlistData);
        }
      } catch (err) {
        if (!cancelled) {
          setFeedback({
            type: "error",
            text: getApiErrorMessage(err, "Unable to load your enrolled courses"),
          });
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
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

  const handleLeaveWaitlist = async (courseId: number) => {
    setFeedback(null);
    setLeavingWaitlistId(courseId);
    try {
      const res = await leaveWaitlist(courseId);
      setWaitlist((prev) => prev.filter((w) => w.courseId !== courseId));
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Failed to leave waitlist"),
      });
    } finally {
      setLeavingWaitlistId(null);
    }
  };

  return (
    <MainLayout role="STUDENT" username={user?.fullName || "Student"}>
      <div className="page-container">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">My Courses</h1>
            <p className="page-subtitle">
              Open materials, read course announcements, track waitlist status,
              and review your quiz and assignment grades.
            </p>
          </div>
          <div className="page-header-actions">
            <span className="badge badge-neutral badge-pill">
              {courses.length} Enrolled
            </span>
            {waitlist.length > 0 && (
              <span className="badge badge-warning badge-pill">
                {waitlist.length} Waitlisted
              </span>
            )}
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
        ) : courses.length === 0 && waitlist.length === 0 ? (
          <div className="empty-state">
            <p>
              You are not enrolled in any courses yet.{" "}
              <Link to="/courses">Browse available courses</Link> to register.
            </p>
          </div>
        ) : (
          <>
            {courses.length > 0 && (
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

            {waitlist.length > 0 && (
              <Card
                title="My Waitlist Queue"
                subtitle="You are automatically enrolled and notified if a seat opens up."
              >
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Course</th>
                        <th>Section</th>
                        <th>Queue Position</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {waitlist.map((entry) => (
                        <tr key={entry.enrollmentId}>
                          <td>
                            <strong>{entry.courseCode}</strong> —{" "}
                            {entry.courseName}
                          </td>
                          <td>
                            {entry.sessionType || "Lecture"}
                            {entry.sectionNumber ? ` #${entry.sectionNumber}` : ""}
                          </td>
                          <td>
                            <span className="badge badge-warning">
                              #{entry.position}
                              {entry.totalWaiting
                                ? ` of ${entry.totalWaiting}`
                                : ""}
                            </span>
                          </td>
                          <td>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={leavingWaitlistId === entry.courseId}
                              onClick={() => handleLeaveWaitlist(entry.courseId)}
                            >
                              {leavingWaitlistId === entry.courseId
                                ? "Leaving..."
                                : "Leave Waitlist"}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {grades && grades.courses.length > 0 && (
              <Card
                title="Grades Summary"
                subtitle={
                  grades.overallAverage !== null
                    ? `Overall Average: ${grades.overallAverage}% across quizzes and assignments`
                    : "Quiz and assignment performance across your enrolled courses"
                }
              >
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Course</th>
                        <th>Quizzes</th>
                        <th>Assignments</th>
                        <th>Points</th>
                        <th>Percentage</th>
                        <th>Grade</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grades.courses.map((item) => {
                        const hasDetails =
                          Array.isArray(item.assessments) &&
                          item.assessments.length > 0;
                        const isExpanded = expandedCourseId === item.courseId;

                        return (
                          <Fragment key={item.courseId}>
                            <tr>
                              <td>
                                <Link to={`/courses/${item.courseId}`}>
                                  <strong>{item.courseCode}</strong> —{" "}
                                  {item.courseName}
                                </Link>
                              </td>
                              <td>
                                {item.quizzesAttempted} / {item.totalQuizzes}
                              </td>
                              <td>
                                {item.assignmentsGraded} / {item.totalAssignments}
                              </td>
                              <td>
                                {item.possibleMarks > 0
                                  ? `${item.earnedMarks} / ${item.possibleMarks}`
                                  : "—"}
                              </td>
                              <td>
                                {item.percentage !== null
                                  ? `${item.percentage}%`
                                  : "—"}
                              </td>
                              <td>
                                <span
                                  className={`badge badge-pill ${
                                    item.percentage !== null &&
                                    item.percentage >= 70
                                      ? "badge-success"
                                      : item.percentage !== null
                                        ? "badge-warning"
                                        : "badge-neutral"
                                  }`}
                                >
                                  {item.letterGrade}
                                </span>
                              </td>
                              <td>
                                {hasDetails ? (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() =>
                                      setExpandedCourseId(
                                        isExpanded ? null : item.courseId
                                      )
                                    }
                                  >
                                    {isExpanded ? "Hide" : "Breakdown"}
                                  </Button>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                            {isExpanded && item.assessments && (
                              <tr>
                                <td colSpan={7}>
                                  <div
                                    style={{
                                      display: "flex",
                                      flexWrap: "wrap",
                                      gap: "8px",
                                      padding: "6px 4px",
                                    }}
                                  >
                                    {item.assessments.map((a) => (
                                      <span
                                        key={`${a.type}-${a.id}`}
                                        className="badge badge-neutral"
                                      >
                                        {a.type === "QUIZ"
                                          ? "Quiz"
                                          : "Assignment"}
                                        : {a.title} — {a.earned}/{a.possible}
                                        {a.percentage !== null
                                          ? ` (${a.percentage}%)`
                                          : ""}
                                      </span>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
}
