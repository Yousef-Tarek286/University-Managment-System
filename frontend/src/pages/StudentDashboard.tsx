import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import Button from "../components/layout/common/Button";
import AnnouncementFeed from "../components/announcements/AnnouncementFeed";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import { getMyCourses, getMyGrades } from "../services/enrollmentService";
import { getMyGpaReport } from "../services/gpaService";
import type { EnrolledCourse, StudentGradesOverview } from "../types/course";
import type { StudentGpaReport } from "../types/gpa";
import "./Dashboard.css";

function StudentDashboard() {
  const { user } = useAuth();
  const username = user?.fullName || "Student";

  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [grades, setGrades] = useState<StudentGradesOverview | null>(null);
  const [gpa, setGpa] = useState<StudentGpaReport | null>(null);
  const [expandedCourseId, setExpandedCourseId] = useState<number | null>(null);
  const [loadingCourses, setLoadingCourses] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getMyCourses().catch(() => []),
      getMyGrades().catch(() => null),
      getMyGpaReport().catch(() => null),
    ])
      .then(([coursesData, gradesData, gpaData]) => {
        if (!cancelled) {
          setCourses(coursesData);
          setGrades(gradesData);
          setGpa(gpaData);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCourses(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const semesterCount = new Set(
    courses.map((c) => c.semester?.name).filter(Boolean)
  ).size;

  return (
    <MainLayout role="STUDENT" username={username}>
      <div className="page-container">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">Welcome back, {username}</h1>
            <p className="page-subtitle">
              Track your enrolled courses, open lecture materials, and keep up
              with instructor announcements.
            </p>
          </div>
          <div className="page-header-actions">
            <Link to="/gpa" className="btn btn-secondary btn-link">
              GPA &amp; Grades
            </Link>
            <Link to="/my-courses" className="btn btn-secondary btn-link">
              My Courses
            </Link>
            <Link to="/courses" className="btn btn-primary btn-link">
              Browse Catalog
            </Link>
          </div>
        </header>

        <section className="dashboard-stats" aria-label="Academic summary">
          <div className="metric-card">
            <span className="metric-label">Enrolled courses</span>
            <span className="metric-value accent-navy">
              {loadingCourses ? "—" : courses.length}
            </span>
            <p className="metric-note">Active registrations on your schedule</p>
          </div>

          <div className="metric-card">
            <span className="metric-label">Active semesters</span>
            <span className="metric-value accent-success">
              {loadingCourses ? "—" : semesterCount}
            </span>
            <p className="metric-note">Distinct terms across your courses</p>
          </div>

          <div className="metric-card">
            <span className="metric-label">Cumulative GPA (CGPA)</span>
            <span className="metric-value accent-navy">
              {loadingCourses
                ? "—"
                : gpa?.cumulativeGpa !== null && gpa?.cumulativeGpa !== undefined
                  ? gpa.cumulativeGpa.toFixed(2)
                  : "—"}
            </span>
            <p className="metric-note">
              {gpa?.academicStanding?.label && gpa.cumulativeGpa !== null
                ? `${gpa.academicStanding.label} · ${gpa.totalCompletedCredits} completed credits`
                : "Published course grades determine your GPA"}
            </p>
          </div>

          <div className="metric-card">
            <span className="metric-label">Overall grade average</span>
            <span className="metric-value accent-brass">
              {loadingCourses
                ? "—"
                : grades?.overallAverage !== null &&
                    grades?.overallAverage !== undefined
                  ? `${grades.overallAverage}%`
                  : "—"}
            </span>
            <p className="metric-note">
              {grades && grades.gradedCoursesCount > 0
                ? `Quizzes & assignments across ${grades.gradedCoursesCount} graded ${
                    grades.gradedCoursesCount === 1 ? "course" : "courses"
                  }`
                : "Complete quizzes or assignments to see your average"}
            </p>
          </div>
        </section>

        {grades && grades.courses.length > 0 && (
          <Card
            title="Course Grades Summary"
            subtitle="Aggregated quiz and assignment scores across your enrolled courses."
          >
            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Quizzes</th>
                    <th>Assignments</th>
                    <th>Score</th>
                    <th>Average</th>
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
                                    {a.type === "QUIZ" ? "Quiz" : "Assignment"}:{" "}
                                    {a.title} — {a.earned}/{a.possible}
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

        <div className="dashboard-split">
          <section className="dashboard-section">
            <div className="dashboard-section-header">
              <h2 className="section-heading" style={{ margin: 0 }}>
                Latest Announcements
              </h2>
            </div>
            <AnnouncementFeed />
          </section>

          <section className="dashboard-section">
            <div className="dashboard-section-header">
              <h2 className="section-heading" style={{ margin: 0 }}>
                Your Courses
              </h2>
              <Link to="/my-courses" className="dashboard-section-link">
                View all
              </Link>
            </div>

            {loadingCourses ? (
              <LoadingSpinner message="Loading courses..." />
            ) : courses.length === 0 ? (
              <div className="empty-state">
                <p>
                  No enrolled courses yet.{" "}
                  <Link to="/courses">Explore the catalog</Link> to register.
                </p>
              </div>
            ) : (
              <div className="quick-course-list">
                {courses.map((course) => (
                  <Link
                    key={course.id}
                    to={`/courses/${course.id}`}
                    className="quick-course-item"
                  >
                    <div className="quick-course-main">
                      <div className="quick-course-badges">
                        <span className="badge badge-code">
                          {course.courseCode}
                        </span>
                        {course.semester && (
                          <span className="badge badge-neutral">
                            {course.semester.name}
                          </span>
                        )}
                      </div>
                      <span className="quick-course-name">
                        {course.courseName}
                      </span>
                      <span className="quick-course-meta">
                        {course.doctor?.fullName || "Unassigned instructor"}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </MainLayout>
  );
}

export default StudentDashboard;
