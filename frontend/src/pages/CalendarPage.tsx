import { useEffect, useState } from "react";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import { useAuth } from "../context/AuthContext";
import "./CalendarPage.css";

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  type: "SEMESTER" | "ASSIGNMENT" | "QUIZ";
  course: string;
}

interface CourseItem {
  id: number;
  code: string;
  name: string;
  doctor?: {
    fullName?: string;
  };
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"];
const TIME_SLOTS = [
  "09:00 AM – 10:30 AM",
  "11:00 AM – 12:30 PM",
  "01:00 PM – 02:30 PM",
];

function CalendarPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<
    "ALL" | "SEMESTER" | "ASSIGNMENT" | "QUIZ"
  >("ALL");

  useEffect(() => {
    const token = localStorage.getItem("token");
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};
    const coursesUrl =
      user?.role === "STUDENT" && token
        ? "http://localhost:3000/api/enrollments/my-courses"
        : "http://localhost:3000/api/courses";

    Promise.all([
      fetch("http://localhost:3000/api/calendar/events")
        .then((res) => res.json())
        .catch(() => []),
      fetch(coursesUrl, { headers })
        .then((res) => res.json())
        .catch(() => []),
    ])
      .then(([eventsData, coursesData]) => {
        if (Array.isArray(eventsData)) setEvents(eventsData);
        if (Array.isArray(coursesData)) {
          const normalized = coursesData.map((item: any) =>
            item.course ? item.course : item
          );
          setCourses(normalized);
        }
      })
      .finally(() => setLoading(false));
  }, [user?.role]);

  const filtered =
    filter === "ALL" ? events : events.filter((e) => e.type === filter);

  // Map real courses into timetable slots deterministically
  const getCourseForSlot = (dayIndex: number, slotIndex: number) => {
    if (courses.length === 0) return null;
    const cellIndex = dayIndex + slotIndex * DAYS.length;
    if (cellIndex >= courses.length) return null;
    return courses[cellIndex];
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
        {courses.length === 0 ? (
          <p>No courses found in the catalog yet.</p>
        ) : (
          <div className="timetable-wrapper">
            <table className="timetable">
              <thead>
                <tr>
                  <th>Time</th>
                  {DAYS.map((day) => (
                    <th key={day}>{day}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TIME_SLOTS.map((slot, slotIdx) => (
                  <tr key={slot}>
                    <td className="timetable-time">{slot}</td>
                    {DAYS.map((day, dayIdx) => {
                      const course = getCourseForSlot(dayIdx, slotIdx);
                      return (
                        <td key={day} className="timetable-cell">
                          {course ? (
                            <div className="timetable-course-chip">
                              <span className="timetable-code">
                                {course.code}
                              </span>
                              <span className="timetable-name">
                                {course.name}
                              </span>
                              {course.doctor?.fullName && (
                                <span className="timetable-doc">
                                  {course.doctor.fullName}
                                </span>
                              )}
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
        <p>Load ing calendar events...</p>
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
