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

function CalendarPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "SEMESTER" | "ASSIGNMENT" | "QUIZ">("ALL");

  useEffect(() => {
    fetch("http://localhost:3000/api/calendar/events")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setEvents(data);
      })
      .catch((err) => console.error("Failed to load calendar events:", err))
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    filter === "ALL" ? events : events.filter((e) => e.type === filter);

  return (
    <MainLayout
      role={(user?.role as "STUDENT" | "DOCTOR" | "ADMIN") || "STUDENT"}
      username={user?.fullName || "User"}
    >
      <div className="calendar-header">
        <h1>Academic Calendar & Schedule</h1>
        <p>Weekly class schedule, upcoming deadlines, and semester milestones.</p>
      </div>

      <Card title="Weekly Schedule">
        <div className="calendar-list">
          <div className="calendar-event-card">
            <div className="calendar-type-badge semester">Sunday</div>
            <div className="calendar-event-info">
              <h3>CS101 — Introduction to Computer Science</h3>
              <p>Hall A • 10:00 AM – 11:30 AM</p>
            </div>
          </div>
          <div className="calendar-event-card">
            <div className="calendar-type-badge semester">Tuesday</div>
            <div className="calendar-event-info">
              <h3>CS201 — Data Structures & Algorithms</h3>
              <p>Lab 3 • 12:00 PM – 01:30 PM</p>
            </div>
          </div>
          <div className="calendar-event-card">
            <div className="calendar-type-badge semester">Thursday</div>
            <div className="calendar-event-info">
              <h3>CS305 — Database Systems</h3>
              <p>Hall B • 02:00 PM – 03:30 PM</p>
            </div>
          </div>
        </div>
      </Card>

      <h2 style={{ margin: "24px 0 12px 0" }}>Upcoming Deadlines & Milestones</h2>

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
