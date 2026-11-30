import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import AnnouncementFeed from "../components/announcements/AnnouncementFeed";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import { getDoctorCourses } from "../services/doctorService";
import type { Course } from "../types/course";
import "./Dashboard.css";

function DoctorDashboard() {
  const { user } = useAuth();
  const username = user?.fullName || "Doctor";

  const [courses, setCourses] = useState<Course[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getDoctorCourses()
      .then((data) => {
        if (!cancelled) setCourses(data);
      })
      .catch((err) => {
        console.error("Failed to load doctor summary:", err);
      })
      .finally(() => {
        if (!cancelled) setLoadingCourses(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const totalEnrolled = courses.reduce((sum, c) => sum + c.enrolledCount, 0);
  const totalCapacity = courses.reduce((sum, c) => sum + c.capacity, 0);
  const fillRate =
    totalCapacity > 0 ? Math.round((totalEnrolled / totalCapacity) * 100) : 0;

  return (
    <MainLayout role="DOCTOR" username={username}>
      <div className="page-container">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">Welcome back, {username}</h1>
            <p className="page-subtitle">
              Manage assigned courses, share lecture files, view rosters, and
              publish class announcements.
            </p>
          </div>
          <div className="page-header-actions">
            <Link to="/doctor/courses" className="btn btn-primary btn-link">
              View Assigned Courses
            </Link>
          </div>
        </header>

        <section className="dashboard-stats" aria-label="Teaching summary">
          <div className="metric-card">
            <span className="metric-label">Assigned courses</span>
            <span className="metric-value accent-navy">
              {loadingCourses ? "—" : courses.length}
            </span>
            <p className="metric-note">Active sections under your instruction</p>
          </div>

          <div className="metric-card">
            <span className="metric-label">Total students</span>
            <span className="metric-value accent-success">
              {loadingCourses ? "—" : totalEnrolled}
            </span>
            <p className="metric-note">Enrolled across all assigned courses</p>
          </div>

          <div className="metric-card">
            <span className="metric-label">Seat occupancy</span>
            <span className="metric-value accent-brass">
              {loadingCourses ? "—" : `${fillRate}%`}
            </span>
            <p className="metric-note">
              {loadingCourses
                ? "Calculating seat usage..."
                : `${totalEnrolled} of ${totalCapacity} total seats filled`}
            </p>
          </div>
        </section>

        <div className="dashboard-split">
          <section className="dashboard-section">
            <div className="dashboard-section-header">
              <h2 className="section-heading" style={{ margin: 0 }}>
                Recent Announcements
              </h2>
            </div>
            <AnnouncementFeed />
          </section>

          <section className="dashboard-section">
            <div className="dashboard-section-header">
              <h2 className="section-heading" style={{ margin: 0 }}>
                Assigned Courses
              </h2>
              <Link to="/doctor/courses" className="dashboard-section-link">
                Rosters &amp; details
              </Link>
            </div>

            {loadingCourses ? (
              <LoadingSpinner message="Loading courses..." />
            ) : courses.length === 0 ? (
              <div className="empty-state">
                <p>No courses are currently assigned to you.</p>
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
                        {course.enrolledCount} / {course.capacity} students
                        enrolled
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

export default DoctorDashboard;
