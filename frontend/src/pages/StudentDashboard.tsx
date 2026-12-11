import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import AnnouncementFeed from "../components/announcements/AnnouncementFeed";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import { getMyCourses } from "../services/enrollmentService";
import type { EnrolledCourse } from "../types/course";
import "./Dashboard.css";

function StudentDashboard() {
  const { user } = useAuth();
  const username = user?.fullName || "Student";

  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getMyCourses()
      .then((data) => {
        if (!cancelled) setCourses(data);
      })
      .catch((err) => {
        console.error("Failed to load student summary:", err);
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
            <span className="metric-label">Quizzes &amp; assessments</span>
            <span className="metric-value accent-brass">Active</span>
            <p className="metric-note">
              Open any enrolled course to take quizzes &amp; review grades
            </p>
          </div>
        </section>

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
