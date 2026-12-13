import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { formatTimeSlotLabel } from "../utils/schedule";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { getMyCourses } from "../services/enrollmentService";
import { getAvailableCourses } from "../services/courseService";
import "./CalendarPage.css";

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  type: "SEMESTER" | "ASSIGNMENT" | "QUIZ";
  course: string;
}

interface TimetableCourse {
  id: number;
  courseCode: string;
  courseName: string;
  sessionType?: string;
  sectionNumber?: string | null;
  daysOfWeek?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  room?: string | null;
  capacity?: number;
  enrolledCount?: number;
  remainingSeats?: number;
  doctor?: {
    fullName?: string;
    avatarUrl?: string | null;
  } | null;
}

const DAYS = [
  { short: "Sat", label: "Saturday" },
  { short: "Sun", label: "Sunday" },
  { short: "Mon", label: "Monday" },
  { short: "Tue", label: "Tuesday" },
  { short: "Wed", label: "Wednesday" },
  { short: "Thu", label: "Thursday" },
];

const EVENT_FILTERS: Array<{
  key: "ALL" | "SEMESTER" | "ASSIGNMENT" | "QUIZ";
  label: string;
}> = [
  { key: "ALL", label: "All events" },
  { key: "SEMESTER", label: "Semesters" },
  { key: "ASSIGNMENT", label: "Assignments" },
  { key: "QUIZ", label: "Quizzes" },
];

function getSessionModifier(sessionType?: string): string {
  const lower = (sessionType || "lecture").toLowerCase();
  if (lower.includes("lab")) return "session-lab";
  if (lower.includes("tut")) return "session-tutorial";
  return "session-lecture";
}

function CalendarPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [courses, setCourses] = useState<TimetableCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<
    "ALL" | "SEMESTER" | "ASSIGNMENT" | "QUIZ"
  >("ALL");

  useEffect(() => {
    const loadCourses =
      user?.role === "STUDENT" ? getMyCourses() : getAvailableCourses();

    Promise.all([
      api
        .get<CalendarEvent[]>("/calendar/events")
        .then((res) => res.data)
        .catch(() => []),
      loadCourses.catch(() => []),
    ])
      .then(([eventsData, coursesData]) => {
        if (Array.isArray(eventsData)) setEvents(eventsData);
        if (Array.isArray(coursesData)) {
          setCourses(coursesData as TimetableCourse[]);
        }
      })
      .finally(() => setLoading(false));
  }, [user?.role]);

  const filtered =
    filter === "ALL" ? events : events.filter((e) => e.type === filter);

  const parseCourseSlots = (course: TimetableCourse) => {
    if (!course.daysOfWeek) return [];
    return course.daysOfWeek
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((trimmed) => {
        const match = trimmed.match(
          /^([A-Za-z]+)\s*\((\d{2}:\d{2})-(\d{2}:\d{2})(?:\s*\|\s*(.+?))?\)$/
        );
        if (match) {
          return {
            day: match[1],
            startTime: match[2],
            endTime: match[3],
            room: match[4] || course.room || null,
          };
        }
        return {
          day: trimmed,
          startTime: course.startTime || "08:30",
          endTime: course.endTime || "09:30",
          room: course.room || null,
        };
      });
  };

  const dynamicSlots = Array.from(
    new Set(
      courses.flatMap((c) => {
        const parsed = parseCourseSlots(c);
        if (parsed.length > 0) {
          return parsed.map((p) => `${p.startTime}–${p.endTime}`);
        }
        return c.startTime && c.endTime
          ? [`${c.startTime}–${c.endTime}`]
          : [];
      })
    )
  ).sort();

  const timeSlots =
    dynamicSlots.length > 0
      ? dynamicSlots
      : ["08:30–09:30", "09:30–10:30", "10:30–11:30"];

  const formatRangeLabel = (slotKey: string) => {
    const [start, end] = slotKey.split("–");
    return `${formatTimeSlotLabel(start)} – ${formatTimeSlotLabel(end)}`;
  };

  const getCellsForSlot = (dayShort: string, slotKey: string) => {
    const results: Array<{ course: TimetableCourse; room: string | null }> = [];
    for (const course of courses) {
      const parsed = parseCourseSlots(course);
      const matchingSlot = parsed.find(
        (p) =>
          p.day.toLowerCase() === dayShort.toLowerCase() &&
          `${p.startTime}–${p.endTime}` === slotKey
      );
      if (matchingSlot) {
        results.push({ course, room: matchingSlot.room });
      }
    }
    return results;
  };

  return (
    <MainLayout
      role={(user?.role as "STUDENT" | "DOCTOR" | "ADMIN") || "STUDENT"}
      username={user?.fullName || "User"}
    >
      <div className="page-container">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">Academic Calendar &amp; Timetable</h1>
            <p className="page-subtitle">
              Your weekly class schedule alongside semester dates, quiz windows,
              and assignment deadlines.
            </p>
          </div>
          <div className="calendar-legend" aria-label="Session types">
            <span className="legend-pill session-lecture">Lecture</span>
            <span className="legend-pill session-lab">Lab</span>
            <span className="legend-pill session-tutorial">Tutorial</span>
          </div>
        </header>

        <Card
          title="Weekly Class Timetable"
          subtitle="Click any session block to open its course materials, quizzes, and announcements."
        >
          {loading ? (
            <LoadingSpinner message="Loading timetable..." />
          ) : courses.length === 0 ? (
            <div className="empty-state">
              <p>
                {user?.role === "STUDENT" ? (
                  <>
                    You are not enrolled in any courses yet.{" "}
                    <Link to="/courses">Browse the Course Catalog</Link> to build
                    your schedule.
                  </>
                ) : (
                  "No scheduled courses found in the catalog yet."
                )}
              </p>
            </div>
          ) : (
            <div className="timetable-wrapper">
              <table className="timetable">
                <thead>
                  <tr>
                    <th>Time</th>
                    {DAYS.map((day) => (
                      <th key={day.short}>{day.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {timeSlots.map((slotKey) => (
                    <tr key={slotKey}>
                      <td className="timetable-time">
                        {formatRangeLabel(slotKey)}
                      </td>
                      {DAYS.map((day, dayIndex) => {
                        const cellItems = getCellsForSlot(day.short, slotKey);
                        const alignRight = dayIndex >= DAYS.length - 2;
                        return (
                          <td key={day.short} className="timetable-cell">
                            {cellItems.length > 0 ? (
                              <div className="timetable-cell-stack">
                                {cellItems.map(({ course, room }) => {
                                  const instructorName =
                                    course.doctor?.fullName || "TBA";
                                  const totalSeats = course.capacity ?? 30;
                                  const seatsLeft =
                                    course.remainingSeats ??
                                    Math.max(
                                      0,
                                      totalSeats - (course.enrolledCount ?? 0)
                                    );
                                  const sessionMod = getSessionModifier(
                                    course.sessionType
                                  );

                                  return (
                                    <Link
                                      key={`${course.id}-${day.short}-${slotKey}`}
                                      to={`/courses/${course.id}`}
                                      className={`timetable-course-chip ${sessionMod}`}
                                    >
                                      <span className="timetable-code">
                                        {course.courseCode}
                                        {course.sectionNumber
                                          ? ` #${course.sectionNumber}`
                                          : ""}
                                      </span>
                                      <span className="timetable-name">
                                        {course.courseName}
                                      </span>
                                      {room && (
                                        <span className="timetable-doc">
                                          {room}
                                        </span>
                                      )}

                                      <div
                                        className={`timetable-hover-card ${
                                          alignRight ? "align-right" : ""
                                        }`}
                                      >
                                        <div className="hover-card-header">
                                          <strong>{course.courseName}</strong>
                                          <span
                                            className={`hover-type-pill ${sessionMod}`}
                                          >
                                            {course.sessionType || "Lecture"}
                                            {course.sectionNumber
                                              ? ` #${course.sectionNumber}`
                                              : ""}
                                          </span>
                                        </div>

                                        <div className="hover-instructor">
                                          {course.doctor?.avatarUrl ? (
                                            <img
                                              src={course.doctor.avatarUrl}
                                              alt={instructorName}
                                              className="hover-avatar hover-avatar-img"
                                            />
                                          ) : (
                                            <span className="hover-avatar">
                                              {instructorName
                                                .charAt(0)
                                                .toUpperCase()}
                                            </span>
                                          )}
                                          <span>{instructorName}</span>
                                        </div>

                                        <div className="hover-meta">
                                          <div>
                                            <strong>Time:</strong>{" "}
                                            {formatRangeLabel(slotKey)}
                                          </div>
                                          <div>
                                            <strong>Room:</strong> {room || "TBA"}
                                          </div>
                                          <div>
                                            <strong>Seats:</strong> {seatsLeft} /{" "}
                                            {totalSeats} available
                                          </div>
                                        </div>
                                      </div>
                                    </Link>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="timetable-empty">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <section className="calendar-events-section">
          <div className="calendar-events-head">
            <h2 className="section-heading" style={{ margin: 0 }}>
              Academic Milestones &amp; Deadlines
            </h2>
            <div className="segmented-tabs" role="tablist" aria-label="Filter calendar events">
              {EVENT_FILTERS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.key}
                  className={`segmented-tab ${filter === item.key ? "active" : ""}`}
                  onClick={() => setFilter(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <LoadingSpinner message="Loading calendar events..." />
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <p>No upcoming academic events match this filter.</p>
            </div>
          ) : (
            <div className="calendar-list">
              {filtered.map((ev) => (
                <div key={ev.id} className="calendar-event-card">
                  <span
                    className={`calendar-type-badge ${ev.type.toLowerCase()}`}
                  >
                    {ev.type.charAt(0) + ev.type.slice(1).toLowerCase()}
                  </span>
                  <div className="calendar-event-info">
                    <h3>{ev.title}</h3>
                    <p>{ev.course}</p>
                  </div>
                  <div className="calendar-event-date">
                    {new Date(ev.date).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </MainLayout>
  );
}

export default CalendarPage;
