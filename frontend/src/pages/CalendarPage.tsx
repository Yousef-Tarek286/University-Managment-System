import { useEffect, useState } from "react";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import { useAuth } from "../context/AuthContext";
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
      user?.role === "STUDENT"
        ? getMyCourses()
        : getAvailableCourses();

    Promise.all([
      fetch("http://localhost:3000/api/calendar/events")
        .then((res) => res.json())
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

  // Helper to parse per-day schedules like "Sun (10:00-11:30 | Hall A), Tue (12:00-13:30 | Lab 2)"
  const parseCourseSlots = (course: TimetableCourse) => {
    if (!course.daysOfWeek) return [];
    return course.daysOfWeek.split(",").map((part) => {
      const trimmed = part.trim();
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
        startTime: course.startTime || "09:00",
        endTime: course.endTime || "10:30",
        room: course.room || null,
      };
    });
  };

  // Build unique time slots from courses, or default slots if none have times
  const dynamicSlots = Array.from(
    new Set(
      courses.flatMap((c) => {
        const parsed = parseCourseSlots(c);
        if (parsed.length > 0) {
          return parsed.map((p) => `${p.startTime} – ${p.endTime}`);
        }
        return c.startTime && c.endTime ? [`${c.startTime} – ${c.endTime}`] : [];
      })
    )
  ).sort();

  const timeSlots =
    dynamicSlots.length > 0
      ? dynamicSlots
      : ["09:00 – 10:30", "11:00 – 12:30", "01:00 – 02:30"];

  const getCoursesForCell = (dayShort: string, slot: string, slotIdx: number) => {
    return courses.filter((course, idx) => {
      const parsed = parseCourseSlots(course);
      if (parsed.length > 0) {
        return parsed.some(
          (p) =>
            p.day.toLowerCase() === dayShort.toLowerCase() &&
            `${p.startTime} – ${p.endTime}` === slot
        );
      }
      // Fallback placement if course has no days/time set yet
      const fallbackDayIdx = idx % DAYS.length;
      const fallbackSlotIdx = Math.floor(idx / DAYS.length) % timeSlots.length;
      return DAYS[fallbackDayIdx].short === dayShort && fallbackSlotIdx === slotIdx;
    });
  };

  return (
    <MainLayout
      role={(user?.role as "STUDENT" | "DOCTOR" | "ADMIN") || "STUDENT"}
      username={user?.fullName || "User"}
    >
      <div className="calendar-header">
        <h1>Academic Calendar & Timetable</h1>
        <p>Weekly class timetable, upcoming deadlines, and semester milestones.</p>
      </div>

      <Card title="Weekly Timetable">
        {loading ? (
          <p>Loading timetable...</p>
        ) : courses.length === 0 ? (
          <p>
            {user?.role === "STUDENT"
              ? "You are not enrolled in any courses yet. Enroll in a course from the Course Catalog to see it here."
              : "No courses found in the catalog yet."}
          </p>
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
                {timeSlots.map((slot, slotIdx) => (
                  <tr key={slot}>
                    <td className="timetable-time">{slot}</td>
                    {DAYS.map((day) => {
                      const cellCourses = getCoursesForCell(
                        day.short,
                        slot,
                        slotIdx
                      );
                      return (
                        <td key={day.short} className="timetable-cell">
                          {cellCourses.length > 0 ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                              {cellCourses.map((course) => {
                                const instructorName =
                                  course.doctor?.fullName || "TBA";
                                const totalSeats = course.capacity ?? 30;
                                const seatsLeft =
                                  course.remainingSeats ??
                                  Math.max(
                                    0,
                                    totalSeats - (course.enrolledCount ?? 0)
                                  );

                                return (
                                  <div
                                    key={course.id}
                                    className="timetable-course-chip"
                                  >
                                    <span className="timetable-code">
                                      {course.courseCode}
                                      {course.sessionType
                                        ? ` • ${course.sessionType}`
                                        : ""}
                                      {course.sectionNumber
                                        ? ` (${course.sectionNumber})`
                                        : ""}
                                    </span>
                                    <span className="timetable-name">
                                      {course.courseName}
                                    </span>
                                    {course.room && (
                                      <span className="timetable-doc">
                                        Room: {course.room}
                                      </span>
                                    )}
                                    {course.doctor?.fullName && (
                                      <span className="timetable-doc">
                                        {course.doctor.fullName}
                                      </span>
                                    )}

                                    <div className="timetable-hover-card">
                                      <div className="hover-card-header">
                                        <strong>{course.courseName}</strong>
                                        <span className="hover-type-pill">
                                          {course.sessionType || "Lecture"}
                                          {course.sectionNumber
                                            ? ` • ${course.sectionNumber}`
                                            : ""}
                                        </span>
                                      </div>

                                      <div className="hover-instructor">
                                        {(course.doctor as any)?.avatarUrl ? (
                                          <img
                                            src={(course.doctor as any).avatarUrl}
                                            alt={instructorName}
                                            className="hover-avatar"
                                            style={{ objectFit: "cover" }}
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
                                          {course.daysOfWeek || "TBA"} •{" "}
                                          {course.startTime && course.endTime
                                            ? `${course.startTime} – ${course.endTime}`
                                            : slot}
                                        </div>
                                        <div>
                                          <strong>Room:</strong>{" "}
                                          {course.room || "TBA"}
                                        </div>
                                        <div>
                                          <strong>Seats:</strong> {seatsLeft} /{" "}
                                          {totalSeats} left
                                        </div>
                                      </div>
                                    </div>
                                  </div>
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

      <h2 style={{ margin: "24px 0 12px 0" }}>
        Upcoming Deadlines & Milestones
      </h2>

      <div className="calendar-filters">
        {(["ALL", "SEMESTER", "ASSIGNMENT", "QUIZ"] as const).map((type) => (
          <button
            key={type}
            className={`calendar-filter-btn ${filter === type ? "active" : ""}`}
            onClick={() => setFilter(type)}
          >
            {type === "ALL" ? "All Events" : type}
          </button>
        ))}
      </div>

      {loading ? (
        <p>Loading calendar events...</p>
      ) : filtered.length === 0 ? (
        <Card title="Schedule">
          <p>No upcoming events found.</p>
        </Card>
      ) : (
        <div className="calendar-list">
          {filtered.map((ev) => (
            <div key={ev.id} className="calendar-event-card">
              <div className={`calendar-type-badge ${ev.type.toLowerCase()}`}>
                {ev.type}
              </div>
              <div className="calendar-event-info">
                <h3>{ev.title}</h3>
                <p>{ev.course}</p>
              </div>
              <div className="calendar-event-date">
                {new Date(ev.date).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </MainLayout>
  );
}

export default CalendarPage;
