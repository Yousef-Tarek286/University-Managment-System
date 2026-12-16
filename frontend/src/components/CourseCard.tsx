import { Link } from "react-router-dom";
import type { Course } from "../types/course";
import { formatTimeSlotLabel } from "../utils/schedule";
import "./CourseCard.css";

interface CourseCardProps {
  course: Course;
  isEnrolled?: boolean;
  isWaitlisted?: boolean;
  waitlistPosition?: number;
  isActionLoading?: boolean;
  showActions?: boolean;
  isAuthenticatedStudent?: boolean;
  onEnroll?: (courseId: number) => void;
  onDrop?: (course: Course) => void;
  onJoinWaitlist?: (courseId: number) => void;
  onLeaveWaitlist?: (courseId: number) => void;
}

function getInitials(name: string): string {
  return name
    .replace(/^(Dr\.|Prof\.)\s+/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function CourseCard({
  course,
  isEnrolled = false,
  isWaitlisted = false,
  waitlistPosition,
  isActionLoading = false,
  showActions = false,
  isAuthenticatedStudent = false,
  onEnroll,
  onDrop,
  onJoinWaitlist,
  onLeaveWaitlist,
}: CourseCardProps) {
  const isFull = course.remainingSeats <= 0;
  const isRegistrationOpen = course.semester?.registrationOpen ?? false;
  const fillPercentage =
    course.capacity > 0
      ? Math.min(100, Math.round((course.enrolledCount / course.capacity) * 100))
      : 0;

  const doctorName = course.doctor ? course.doctor.fullName : "Unassigned";
  const canOpenCourse = !isAuthenticatedStudent || isEnrolled;
  const sessionLabel = `${course.sessionType || "Lecture"}${
    course.sectionNumber ? ` #${course.sectionNumber}` : ""
  }`;
  const dayLabel = course.daysOfWeek
    ? course.daysOfWeek.split("(")[0].trim()
    : "";
  const scheduleSummary = [
    dayLabel,
    course.startTime && course.endTime
      ? `${formatTimeSlotLabel(course.startTime)} – ${formatTimeSlotLabel(
          course.endTime
        )}`
      : "",
    course.room ? `Room: ${course.room}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const sessionTypeLower = (course.sessionType || "Lecture").toLowerCase();
  const cardModifier = sessionTypeLower.includes("lab")
    ? "course-card--lab"
    : sessionTypeLower.includes("tut")
      ? "course-card--tutorial"
      : "";

  return (
    <article className={`course-card ${cardModifier}`.trim()}>
      <div className="course-card-top">
        <div className="course-badges">
          <span className="badge badge-code">{course.courseCode}</span>
          <span className="badge badge-brass">{sessionLabel}</span>
          {course.semester && (
            <span className="badge badge-neutral">{course.semester.name}</span>
          )}
        </div>
        <span
          className={`badge badge-pill ${
            isRegistrationOpen && !isFull ? "badge-success" : "badge-danger"
          }`}
        >
          <span className="status-dot" />
          {isFull ? "Full" : isRegistrationOpen ? "Open" : "Closed"}
        </span>
      </div>

      <div className="course-card-body">
        <h2 className="course-title">
          {canOpenCourse ? (
            <Link to={`/courses/${course.id}`} className="course-title-link">
              {course.courseName}
            </Link>
          ) : (
            course.courseName
          )}
        </h2>
        {scheduleSummary && (
          <div className="course-schedule-line">{scheduleSummary}</div>
        )}
        <p className="course-description">
          {course.description || "No course description provided."}
        </p>
      </div>

      <div className="course-instructor">
        <div className="instructor-avatar" aria-hidden="true">
          {course.doctor?.avatarUrl ? (
            <img
              src={course.doctor.avatarUrl}
              alt={doctorName}
              className="instructor-avatar-img"
            />
          ) : course.doctor ? (
            getInitials(doctorName)
          ) : (
            "?"
          )}
        </div>
        <div className="instructor-info">
          <span className="instructor-label">Instructor</span>
          <span className="instructor-name">{doctorName}</span>
        </div>
      </div>

      <div className="capacity-section">
        <div className="capacity-text">
          <span className="capacity-ratio">
            <strong>{course.enrolledCount}</strong> / {course.capacity} enrolled
          </span>
          <span className={isFull ? "seats-full" : "seats-available"}>
            {isFull
              ? course.waitlistCount && course.waitlistCount > 0
                ? `No seats left (${course.waitlistCount} waiting)`
                : "No seats left"
              : `${course.remainingSeats} seats left`}
          </span>
        </div>
        <div className="capacity-bar-track">
          <div
            className={`capacity-bar-fill ${isFull ? "bar-full" : ""}`}
            style={{ width: `${fillPercentage}%` }}
          />
        </div>
      </div>

      {showActions && (
        <div className="course-card-actions">
          {isEnrolled ? (
            <div className="enrolled-actions">
              <div className="enrolled-left">
                <span className="badge badge-success">Enrolled</span>
                <Link to={`/courses/${course.id}`} className="open-course-link">
                  Open course
                </Link>
              </div>
              {onDrop && isRegistrationOpen && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={isActionLoading}
                  onClick={() => onDrop(course)}
                >
                  {isActionLoading ? "Dropping..." : "Drop"}
                </button>
              )}
            </div>
          ) : !isAuthenticatedStudent ? (
            <span className="auth-hint">Sign in as a student to enroll</span>
          ) : isWaitlisted ? (
            <div className="enrolled-actions">
              <span className="badge badge-warning">
                Waitlisted{waitlistPosition ? ` (#${waitlistPosition})` : ""}
              </span>
              {onLeaveWaitlist && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={isActionLoading}
                  onClick={() => onLeaveWaitlist(course.id)}
                >
                  {isActionLoading ? "Leaving..." : "Leave Waitlist"}
                </button>
              )}
            </div>
          ) : isFull && isRegistrationOpen && onJoinWaitlist ? (
            <button
              type="button"
              className="btn btn-secondary enroll-btn"
              disabled={isActionLoading}
              onClick={() => onJoinWaitlist(course.id)}
            >
              {isActionLoading ? "Joining Waitlist..." : "Join Waitlist"}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary enroll-btn"
              disabled={!isRegistrationOpen || isFull || isActionLoading}
              onClick={() => onEnroll?.(course.id)}
            >
              {isActionLoading
                ? "Enrolling..."
                : isFull
                  ? "Course full"
                  : !isRegistrationOpen
                    ? "Registration closed"
                    : "Enroll now"}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
