import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import Modal from "../components/layout/common/Modal";
import Button from "../components/layout/common/Button";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import {
  archiveCourse,
  createCourse,
  createSemester,
  getAdminSemesters,
  getAllCourses,
  getDoctors,
  toggleSemesterStatus,
  type AdminSemester,
} from "../services/adminService";
import type { Course, CourseDoctor } from "../types/course";
import "./AdminCoursesPage.css";

type UserRole = "STUDENT" | "DOCTOR" | "ADMIN";

function normalizeRole(role?: string): UserRole {
  if (role === "DOCTOR" || role === "ADMIN" || role === "STUDENT") {
    return role;
  }
  return "STUDENT";
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

export function AdminCoursesPage() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const username = user?.fullName || "Guest";

  const [courses, setCourses] = useState<Course[]>([]);
  const [semesters, setSemesters] = useState<AdminSemester[]>([]);
  const [doctors, setDoctors] = useState<CourseDoctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [capacity, setCapacity] = useState("30");
  const [semesterId, setSemesterId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [description, setDescription] = useState("");
  const [courseStartDate, setCourseStartDate] = useState("");
  const [courseEndDate, setCourseEndDate] = useState("");
  const [selectedDays, setSelectedDays] = useState<string[]>(["Sun", "Tue"]);
  const [daysPerWeek, setDaysPerWeek] = useState(2);
  const [timeStart, setTimeStart] = useState("10:00");
  const [timeEnd, setTimeEnd] = useState("11:30");
  const [perDaySchedule, setPerDaySchedule] = useState(false);
  const [daySchedules, setDaySchedules] = useState<
    Record<string, { startTime: string; endTime: string; room: string }>
  >({});
  const [courseRoom, setCourseRoom] = useState("");
  const [courseSection, setCourseSection] = useState("");
  const [courseSessionType, setCourseSessionType] = useState("Lecture");
  const [extraSessionType, setExtraSessionType] = useState<
    "None" | "Lab" | "Tutorial" | "Both"
  >("None");

  // Lab sub-section state
  const [labSection, setLabSection] = useState("01A");
  const [labDaysPerWeek, setLabDaysPerWeek] = useState(1);
  const [labDays, setLabDays] = useState<string[]>(["Mon"]);
  const [labTimeStart, setLabTimeStart] = useState("12:00");
  const [labTimeEnd, setLabTimeEnd] = useState("13:30");
  const [labRoom, setLabRoom] = useState("");
  const [labCapacity, setLabCapacity] = useState("25");

  // Tutorial sub-section state
  const [tutSection, setTutSection] = useState("01B");
  const [tutDaysPerWeek, setTutDaysPerWeek] = useState(1);
  const [tutDays, setTutDays] = useState<string[]>(["Wed"]);
  const [tutTimeStart, setTutTimeStart] = useState("14:00");
  const [tutTimeEnd, setTutTimeEnd] = useState("15:30");
  const [tutRoom, setTutRoom] = useState("");
  const [tutCapacity, setTutCapacity] = useState("25");

  const [submittingCourse, setSubmittingCourse] = useState(false);

  // Add Section Modal state
  const [sectionModalCourse, setSectionModalCourse] = useState<Course | null>(null);
  const [secNumber, setSecNumber] = useState("02");
  const [secDays, setSecDays] = useState<string[]>(["Sun", "Tue"]);
  const [secStart, setSecStart] = useState("10:00");
  const [secEnd, setSecEnd] = useState("11:30");
  const [secRoom, setSecRoom] = useState("");
  const [secCapacity, setSecCapacity] = useState("30");
  const [secExtra, setSecExtra] = useState<"None" | "Lab" | "Tutorial" | "Both">("None");
  const [secLabNumber, setSecLabNumber] = useState("02A");
  const [secLabDays, setSecLabDays] = useState<string[]>(["Mon"]);
  const [secLabStart, setSecLabStart] = useState("12:00");
  const [secLabEnd, setSecLabEnd] = useState("13:30");
  const [secLabRoom, setSecLabRoom] = useState("");
  const [secTutNumber, setSecTutNumber] = useState("02B");
  const [secTutDays, setSecTutDays] = useState<string[]>(["Wed"]);
  const [secTutStart, setSecTutStart] = useState("14:00");
  const [secTutEnd, setSecTutEnd] = useState("15:30");
  const [secTutRoom, setSecTutRoom] = useState("");
  const [submittingSection, setSubmittingSection] = useState(false);

  const [semesterName, setSemesterName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [submittingSemester, setSubmittingSemester] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [coursesData, semestersData, doctorsData] = await Promise.all([
        getAllCourses(),
        getAdminSemesters(),
        getDoctors(),
      ]);
      setCourses(coursesData);
      setSemesters(semestersData);
      setDoctors(doctorsData);
    } catch (err) {
      setBanner({
        type: "error",
        text: getErrorMessage(err, "Failed to load admin course data."),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (role === "ADMIN") {
      loadData();
    } else {
      setLoading(false);
    }
  }, [role]);

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    try {
      setSubmittingCourse(true);
      const formattedDays =
        perDaySchedule && selectedDays.length > 1
          ? selectedDays
              .map((d) => {
                const s = daySchedules[d] || {
                  startTime: timeStart,
                  endTime: timeEnd,
                  room: courseRoom,
                };
                return `${d} (${s.startTime}-${s.endTime}${s.room ? ` | ${s.room}` : ""})`;
              })
              .join(", ")
          : selectedDays.join(", ");

      const created = await createCourse({
        courseCode,
        courseName,
        capacity: Number(capacity),
        description: description || undefined,
        semesterId: semesterId ? Number(semesterId) : null,
        doctorId: doctorId ? Number(doctorId) : null,
        sessionType: courseSessionType,
        sectionNumber: courseSection || undefined,
        daysOfWeek: formattedDays,
        startTime:
          perDaySchedule && selectedDays.length > 1
            ? daySchedules[selectedDays[0]]?.startTime || timeStart
            : timeStart,
        endTime:
          perDaySchedule && selectedDays.length > 1
            ? daySchedules[selectedDays[0]]?.endTime || timeEnd
            : timeEnd,
        sessionsPerWeek: daysPerWeek,
        room: courseRoom || undefined,
        startDate: courseStartDate || undefined,
        endDate: courseEndDate || undefined,
      } as any);

      const createdList: Course[] = [created];

      if (
        courseSessionType === "Lecture" &&
        (extraSessionType === "Lab" || extraSessionType === "Both")
      ) {
        const createdLab = await createCourse({
          courseCode: `${courseCode.trim()}-LAB`,
          courseName: `${courseName} (Lab)`,
          capacity: Number(labCapacity) || Number(capacity),
          description: description || undefined,
          semesterId: semesterId ? Number(semesterId) : null,
          doctorId: doctorId ? Number(doctorId) : null,
          sessionType: "Lab",
          sectionNumber: labSection || "01A",
          daysOfWeek: labDays.join(", "),
          startTime: labTimeStart,
          endTime: labTimeEnd,
          sessionsPerWeek: labDaysPerWeek,
          room: labRoom || undefined,
          startDate: courseStartDate || undefined,
          endDate: courseEndDate || undefined,
        } as any);
        createdList.push(createdLab);
      }

      if (
        courseSessionType === "Lecture" &&
        (extraSessionType === "Tutorial" || extraSessionType === "Both")
      ) {
        const createdTut = await createCourse({
          courseCode: `${courseCode.trim()}-TUT`,
          courseName: `${courseName} (Tutorial)`,
          capacity: Number(tutCapacity) || Number(capacity),
          description: description || undefined,
          semesterId: semesterId ? Number(semesterId) : null,
          doctorId: doctorId ? Number(doctorId) : null,
          sessionType: "Tutorial",
          sectionNumber: tutSection || "01B",
          daysOfWeek: tutDays.join(", "),
          startTime: tutTimeStart,
          endTime: tutTimeEnd,
          sessionsPerWeek: tutDaysPerWeek,
          room: tutRoom || undefined,
          startDate: courseStartDate || undefined,
          endDate: courseEndDate || undefined,
        } as any);
        createdList.push(createdTut);
      }

      setCourses((prev) => [...createdList, ...prev]);
      setCourseCode("");
      setCourseName("");
      setCapacity("30");
      setSemesterId("");
      setDoctorId("");
      setDescription("");
      setBanner({
        type: "success",
        text: `Course ${created.courseCode} created successfully.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: getErrorMessage(err, "Failed to create course."),
      });
    } finally {
      setSubmittingCourse(false);
    }
  };

  const openSectionModal = (course: Course) => {
    const c = course as any;
    setSectionModalCourse(course);
    setSecNumber("02");
    setSecDays(
      c.daysOfWeek
        ? c.daysOfWeek.split(",").map((d: string) => d.trim()).filter(Boolean)
        : ["Sun", "Tue"]
    );
    setSecStart(c.startTime || "10:00");
    setSecEnd(c.endTime || "11:30");
    setSecRoom(c.room || "");
    setSecCapacity(String(course.capacity || 30));
    setSecExtra("None");
    setSecLabNumber("02A");
    setSecLabRoom("");
    setSecTutNumber("02B");
    setSecTutRoom("");
  };

  const handleAddSectionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sectionModalCourse) return;
    setBanner(null);

    const base = sectionModalCourse as any;
    try {
      setSubmittingSection(true);
      const createdSections: Course[] = [];

      const lec = await createCourse({
        courseCode: `${sectionModalCourse.courseCode}-SEC${secNumber}`,
        courseName: sectionModalCourse.courseName,
        capacity: Number(secCapacity) || sectionModalCourse.capacity,
        description: sectionModalCourse.description || undefined,
        semesterId: sectionModalCourse.semester?.id ?? null,
        doctorId: sectionModalCourse.doctor?.id ?? null,
        sessionType: "Lecture",
        sectionNumber: secNumber,
        daysOfWeek: secDays.join(", "),
        startTime: secStart,
        endTime: secEnd,
        sessionsPerWeek: secDays.length || 1,
        room: secRoom || undefined,
        startDate: base.startDate || undefined,
        endDate: base.endDate || undefined,
      } as any);
      createdSections.push(lec);

      if (secExtra === "Lab" || secExtra === "Both") {
        const lab = await createCourse({
          courseCode: `${sectionModalCourse.courseCode}-LAB-${secLabNumber}`,
          courseName: `${sectionModalCourse.courseName} (Lab)`,
          capacity: Number(secCapacity) || sectionModalCourse.capacity,
          description: sectionModalCourse.description || undefined,
          semesterId: sectionModalCourse.semester?.id ?? null,
          doctorId: sectionModalCourse.doctor?.id ?? null,
          sessionType: "Lab",
          sectionNumber: secLabNumber,
          daysOfWeek: secLabDays.join(", "),
          startTime: secLabStart,
          endTime: secLabEnd,
          sessionsPerWeek: secLabDays.length || 1,
          room: secLabRoom || undefined,
          startDate: base.startDate || undefined,
          endDate: base.endDate || undefined,
        } as any);
        createdSections.push(lab);
      }

      if (secExtra === "Tutorial" || secExtra === "Both") {
        const tut = await createCourse({
          courseCode: `${sectionModalCourse.courseCode}-TUT-${secTutNumber}`,
          courseName: `${sectionModalCourse.courseName} (Tutorial)`,
          capacity: Number(secCapacity) || sectionModalCourse.capacity,
          description: sectionModalCourse.description || undefined,
          semesterId: sectionModalCourse.semester?.id ?? null,
          doctorId: sectionModalCourse.doctor?.id ?? null,
          sessionType: "Tutorial",
          sectionNumber: secTutNumber,
          daysOfWeek: secTutDays.join(", "),
          startTime: secTutStart,
          endTime: secTutEnd,
          sessionsPerWeek: secTutDays.length || 1,
          room: secTutRoom || undefined,
          startDate: base.startDate || undefined,
          endDate: base.endDate || undefined,
        } as any);
        createdSections.push(tut);
      }

      setCourses((prev) => [...createdSections, ...prev]);
      setSectionModalCourse(null);
      setBanner({
        type: "success",
        text: `Added section ${secNumber} for ${sectionModalCourse.courseCode}.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: getErrorMessage(err, "Failed to add section."),
      });
    } finally {
      setSubmittingSection(false);
    }
  };

  const handleArchiveCourse = async (course: Course) => {
    setBanner(null);
    try {
      await archiveCourse(course.id);
      setCourses((prev) =>
        prev.map((c) => (c.id === course.id ? { ...c, status: "ARCHIVED" } : c))
      );
      setBanner({
        type: "success",
        text: `Course ${course.courseCode} archived.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: getErrorMessage(err, "Failed to archive course."),
      });
    }
  };

  const handleCreateSemester = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    try {
      setSubmittingSemester(true);
      const created = await createSemester({
        name: semesterName,
        startDate,
        endDate,
        registrationOpen,
      });
      setSemesters((prev) => [created, ...prev]);
      setSemesterName("");
      setStartDate("");
      setEndDate("");
      setBanner({
        type: "success",
        text: `Semester "${created.name}" created successfully.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: getErrorMessage(err, "Failed to create semester."),
      });
    } finally {
      setSubmittingSemester(false);
    }
  };

  const handleToggleSemester = async (sem: AdminSemester) => {
    setBanner(null);
    try {
      const updated = await toggleSemesterStatus(sem.id);
      setSemesters((prev) =>
        prev.map((s) => (s.id === sem.id ? { ...s, ...updated } : s))
      );
      setBanner({
        type: "success",
        text: `Registration for "${sem.name}" is now ${
          updated.registrationOpen ? "open" : "closed"
        }.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: getErrorMessage(err, "Failed to update semester status."),
      });
    }
  };

  return (
    <MainLayout role={role} username={username}>
      <div className="page-container">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">Course &amp; Semester Management</h1>
            <p className="page-subtitle">
              Create courses, assign faculty instructors, configure semesters,
              and archive past offerings.
            </p>
          </div>
          <div className="page-header-actions">
            <Link to="/courses" className="btn btn-secondary btn-link">
              View Catalog
            </Link>
          </div>
        </header>

        {role !== "ADMIN" ? (
          <Card title="Access Restricted">
            <div className="alert alert-error">
              Only administrators can access course and semester management.
            </div>
          </Card>
        ) : (
          <>
            {banner && (
              <div
                className={`alert ${
                  banner.type === "success" ? "alert-success" : "alert-error"
                }`}
              >
                {banner.text}
              </div>
            )}

            {loading ? (
              <LoadingSpinner message="Loading courses and semesters..." />
            ) : (
              <>
                <Card
                  title="Add Course"
                  subtitle="Create a new course section and optionally assign a semester and instructor."
                >
                  <form onSubmit={handleCreateCourse}>
                    <div className="form-grid">
                      <div className="form-field">
                        <label htmlFor="courseCode">Course Code</label>
                        <input
                          id="courseCode"
                          type="text"
                          className="form-control"
                          placeholder="e.g. CS201"
                          value={courseCode}
                          onChange={(e) => setCourseCode(e.target.value)}
                          required
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="courseName">Course Name</label>
                        <input
                          id="courseName"
                          type="text"
                          className="form-control"
                          placeholder="e.g. Data Structures"
                          value={courseName}
                          onChange={(e) => setCourseName(e.target.value)}
                          required
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="courseStartDate">Start Date</label>
                        <input
                          id="courseStartDate"
                          type="date"
                          className="form-control"
                          value={courseStartDate}
                          onChange={(e) => setCourseStartDate(e.target.value)}
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="courseEndDate">End Date</label>
                        <input
                          id="courseEndDate"
                          type="date"
                          className="form-control"
                          value={courseEndDate}
                          onChange={(e) => setCourseEndDate(e.target.value)}
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="courseSessionType">Type</label>
                        <select
                          id="courseSessionType"
                          className="form-control"
                          value={courseSessionType}
                          onChange={(e) => setCourseSessionType(e.target.value)}
                        >
                          <option value="Lecture">Lecture</option>
                          <option value="Lab">Lab</option>
                          <option value="Tutorial">Tutorial</option>
                        </select>
                      </div>

                      {courseSessionType === "Lecture" && (
                        <div className="form-field">
                          <label htmlFor="extraSessionType">
                            Add Lab / Tutorial (Optional)
                          </label>
                          <select
                            id="extraSessionType"
                            className="form-control"
                            value={extraSessionType}
                            onChange={(e) =>
                              setExtraSessionType(
                                e.target.value as
                                  | "None"
                                  | "Lab"
                                  | "Tutorial"
                                  | "Both"
                              )
                            }
                          >
                            <option value="None">None</option>
                            <option value="Lab">Also add Lab</option>
                            <option value="Tutorial">Also add Tutorial</option>
                            <option value="Both">Also add Both (Lab &amp; Tutorial)</option>
                          </select>
                        </div>
                      )}

                      <div className="form-field">
                        <label htmlFor="courseSection">Section Number</label>
                        <input
                          id="courseSection"
                          type="text"
                          className="form-control"
                          placeholder="e.g. Section 1"
                          value={courseSection}
                          onChange={(e) => setCourseSection(e.target.value)}
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="daysPerWeek">Days Per Week</label>
                        <select
                          id="daysPerWeek"
                          className="form-control"
                          value={daysPerWeek}
                          onChange={(e) => {
                            const count = Number(e.target.value);
                            setDaysPerWeek(count);
                            setSelectedDays((prev) => prev.slice(0, count));
                          }}
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                              {n} {n === 1 ? "day" : "days"} / week
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label>Course Days (pick up to {daysPerWeek})</label>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"].map((day) => {
                            const active = selectedDays.includes(day);
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() => {
                                  const next = active
                                    ? selectedDays.filter((d) => d !== day)
                                    : selectedDays.length < daysPerWeek
                                      ? [...selectedDays, day]
                                      : [...selectedDays.slice(1), day];
                                  setSelectedDays(next);
                                }}
                                style={{
                                  padding: "6px 12px",
                                  borderRadius: "8px",
                                  border: "1px solid #cbd5e1",
                                  cursor: "pointer",
                                  fontWeight: 600,
                                  fontSize: "13px",
                                  backgroundColor: active ? "#2563eb" : "transparent",
                                  color: active ? "#ffffff" : "inherit",
                                }}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="form-field">
                        <label>Time (Start – End)</label>
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <input
                            type="time"
                            className="form-control"
                            value={timeStart}
                            onChange={(e) => {
                              setTimeStart(e.target.value);
                            }}
                          />
                          <span>–</span>
                          <input
                            type="time"
                            className="form-control"
                            value={timeEnd}
                            onChange={(e) => {
                              setTimeEnd(e.target.value);
                            }}
                          />
                        </div>
                      </div>

                      {selectedDays.length > 1 && (
                        <div className="form-field" style={{ gridColumn: "1 / -1" }}>
                          <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                            <input
                              type="checkbox"
                              checked={perDaySchedule}
                              onChange={(e) => setPerDaySchedule(e.target.checked)}
                            />
                            Use different time &amp; room for each day
                          </label>

                          {perDaySchedule && (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "10px" }}>
                              {selectedDays.map((day) => {
                                const entry = daySchedules[day] || {
                                  startTime: timeStart,
                                  endTime: timeEnd,
                                  room: courseRoom,
                                };
                                return (
                                  <div
                                    key={day}
                                    style={{
                                      display: "grid",
                                      gridTemplateColumns: "70px 1fr 1fr 1fr",
                                      gap: "8px",
                                      alignItems: "center",
                                    }}
                                  >
                                    <strong>{day}</strong>
                                    <input
                                      type="time"
                                      className="form-control"
                                      value={entry.startTime}
                                      onChange={(e) =>
                                        setDaySchedules((prev) => ({
                                          ...prev,
                                          [day]: { ...entry, startTime: e.target.value },
                                        }))
                                      }
                                    />
                                    <input
                                      type="time"
                                      className="form-control"
                                      value={entry.endTime}
                                      onChange={(e) =>
                                        setDaySchedules((prev) => ({
                                          ...prev,
                                          [day]: { ...entry, endTime: e.target.value },
                                        }))
                                      }
                                    />
                                    <input
                                      type="text"
                                      className="form-control"
                                      placeholder="Room for this day"
                                      value={entry.room}
                                      onChange={(e) =>
                                        setDaySchedules((prev) => ({
                                          ...prev,
                                          [day]: { ...entry, room: e.target.value },
                                        }))
                                      }
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="form-field">
                        <label htmlFor="courseRoom">Room</label>
                        <input
                          id="courseRoom"
                          type="text"
                          className="form-control"
                          placeholder="e.g. Hall A / Lab 3"
                          value={courseRoom}
                          onChange={(e) => setCourseRoom(e.target.value)}
                        />
                      </div>

                      {courseSessionType === "Lecture" &&
                        (extraSessionType === "Lab" ||
                          extraSessionType === "Both") && (
                          <div
                            className="form-field"
                            style={{
                              gridColumn: "1 / -1",
                              padding: "14px",
                              borderRadius: "10px",
                              border: "1px solid var(--border-subtle, #cbd5e1)",
                              background: "rgba(37, 99, 235, 0.04)",
                            }}
                          >
                            <strong style={{ display: "block", marginBottom: "10px" }}>
                              Lab Section Details
                            </strong>
                            <div className="form-grid">
                              <div className="form-field">
                                <label htmlFor="labSection">Lab Section Number</label>
                                <input
                                  id="labSection"
                                  type="text"
                                  className="form-control"
                                  value={labSection}
                                  onChange={(e) => setLabSection(e.target.value)}
                                />
                              </div>
                              <div className="form-field">
                                <label htmlFor="labRoom">Lab Room</label>
                                <input
                                  id="labRoom"
                                  type="text"
                                  className="form-control"
                                  placeholder="e.g. Lab 3"
                                  value={labRoom}
                                  onChange={(e) => setLabRoom(e.target.value)}
                                />
                              </div>
                              <div className="form-field">
                                <label htmlFor="labCapacity">Lab Capacity</label>
                                <input
                                  id="labCapacity"
                                  type="number"
                                  min="1"
                                  className="form-control"
                                  value={labCapacity}
                                  onChange={(e) => setLabCapacity(e.target.value)}
                                />
                              </div>
                              <div className="form-field">
                                <label htmlFor="labDaysPerWeek">Lab Days / Week</label>
                                <select
                                  id="labDaysPerWeek"
                                  className="form-control"
                                  value={labDaysPerWeek}
                                  onChange={(e) => {
                                    const count = Number(e.target.value);
                                    setLabDaysPerWeek(count);
                                    setLabDays((prev) => prev.slice(0, count));
                                  }}
                                >
                                  {[1, 2, 3, 4, 5].map((n) => (
                                    <option key={n} value={n}>
                                      {n} {n === 1 ? "day" : "days"} / week
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="form-field">
                                <label>Lab Days (pick up to {labDaysPerWeek})</label>
                                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                  {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"].map((day) => {
                                    const active = labDays.includes(day);
                                    return (
                                      <button
                                        key={day}
                                        type="button"
                                        onClick={() => {
                                          const next = active
                                            ? labDays.filter((d) => d !== day)
                                            : labDays.length < labDaysPerWeek
                                              ? [...labDays, day]
                                              : [...labDays.slice(1), day];
                                          setLabDays(next);
                                        }}
                                        style={{
                                          padding: "6px 12px",
                                          borderRadius: "8px",
                                          border: "1px solid #cbd5e1",
                                          cursor: "pointer",
                                          fontWeight: 600,
                                          fontSize: "13px",
                                          backgroundColor: active ? "#2563eb" : "transparent",
                                          color: active ? "#ffffff" : "inherit",
                                        }}
                                      >
                                        {day}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                              <div className="form-field">
                                <label>Lab Time (Start – End)</label>
                                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                                  <input
                                    type="time"
                                    className="form-control"
                                    value={labTimeStart}
                                    onChange={(e) => setLabTimeStart(e.target.value)}
                                  />
                                  <span>–</span>
                                  <input
                                    type="time"
                                    className="form-control"
                                    value={labTimeEnd}
                                    onChange={(e) => setLabTimeEnd(e.target.value)}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                      {courseSessionType === "Lecture" &&
                        (extraSessionType === "Tutorial" ||
                          extraSessionType === "Both") && (
                          <div
                            className="form-field"
                            style={{
                              gridColumn: "1 / -1",
                              padding: "14px",
                              borderRadius: "10px",
                              border: "1px solid var(--border-subtle, #cbd5e1)",
                              background: "rgba(16, 185, 129, 0.05)",
                            }}
                          >
                            <strong style={{ display: "block", marginBottom: "10px" }}>
                              Tutorial Section Details
                            </strong>
                            <div className="form-grid">
                              <div className="form-field">
                                <label htmlFor="tutSection">Tutorial Section Number</label>
                                <input
                                  id="tutSection"
                                  type="text"
                                  className="form-control"
                                  value={tutSection}
                                  onChange={(e) => setTutSection(e.target.value)}
                                />
                              </div>
                              <div className="form-field">
                                <label htmlFor="tutRoom">Tutorial Room</label>
                                <input
                                  id="tutRoom"
                                  type="text"
                                  className="form-control"
                                  placeholder="e.g. Room 204"
                                  value={tutRoom}
                                  onChange={(e) => setTutRoom(e.target.value)}
                                />
                              </div>
                              <div className="form-field">
                                <label htmlFor="tutCapacity">Tutorial Capacity</label>
                                <input
                                  id="tutCapacity"
                                  type="number"
                                  min="1"
                                  className="form-control"
                                  value={tutCapacity}
                                  onChange={(e) => setTutCapacity(e.target.value)}
                                />
                              </div>
                              <div className="form-field">
                                <label htmlFor="tutDaysPerWeek">Tutorial Days / Week</label>
                                <select
                                  id="tutDaysPerWeek"
                                  className="form-control"
                                  value={tutDaysPerWeek}
                                  onChange={(e) => {
                                    const count = Number(e.target.value);
                                    setTutDaysPerWeek(count);
                                    setTutDays((prev) => prev.slice(0, count));
                                  }}
                                >
                                  {[1, 2, 3, 4, 5].map((n) => (
                                    <option key={n} value={n}>
                                      {n} {n === 1 ? "day" : "days"} / week
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="form-field">
                                <label>Tutorial Days (pick up to {tutDaysPerWeek})</label>
                                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                  {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"].map((day) => {
                                    const active = tutDays.includes(day);
                                    return (
                                      <button
                                        key={day}
                                        type="button"
                                        onClick={() => {
                                          const next = active
                                            ? tutDays.filter((d) => d !== day)
                                            : tutDays.length < tutDaysPerWeek
                                              ? [...tutDays, day]
                                              : [...tutDays.slice(1), day];
                                          setTutDays(next);
                                        }}
                                        style={{
                                          padding: "6px 12px",
                                          borderRadius: "8px",
                                          border: "1px solid #cbd5e1",
                                          cursor: "pointer",
                                          fontWeight: 600,
                                          fontSize: "13px",
                                          backgroundColor: active ? "#059669" : "transparent",
                                          color: active ? "#ffffff" : "inherit",
                                        }}
                                      >
                                        {day}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                              <div className="form-field">
                                <label>Tutorial Time (Start – End)</label>
                                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                                  <input
                                    type="time"
                                    className="form-control"
                                    value={tutTimeStart}
                                    onChange={(e) => setTutTimeStart(e.target.value)}
                                  />
                                  <span>–</span>
                                  <input
                                    type="time"
                                    className="form-control"
                                    value={tutTimeEnd}
                                    onChange={(e) => setTutTimeEnd(e.target.value)}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                      <div className="form-field">
                        <label htmlFor="capacity">Capacity</label>
                        <input
                          id="capacity"
                          type="number"
                          className="form-control"
                          min={1}
                          value={capacity}
                          onChange={(e) => setCapacity(e.target.value)}
                          required
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="semesterId">Semester</label>
                        <select
                          id="semesterId"
                          className="form-control"
                          value={semesterId}
                          onChange={(e) => setSemesterId(e.target.value)}
                        >
                          <option value="">Unassigned</option>
                          {semesters.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label htmlFor="doctorId">Assign Instructor</label>
                        <select
                          id="doctorId"
                          className="form-control"
                          value={doctorId}
                          onChange={(e) => setDoctorId(e.target.value)}
                        >
                          <option value="">Unassigned</option>
                          {doctors.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.fullName} ({d.email})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field full-width">
                        <label htmlFor="description">Description</label>
                        <textarea
                          id="description"
                          rows={2}
                          className="form-control"
                          placeholder="Optional course description..."
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-actions">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={submittingCourse}
                      >
                        {submittingCourse ? "Creating..." : "Create Course"}
                      </Button>
                    </div>
                  </form>
                </Card>

                <Card
                  title="All Courses"
                  subtitle={`${courses.length} total courses configured`}
                >
                  {courses.length === 0 ? (
                    <div className="empty-state">
                      <p>No courses found.</p>
                    </div>
                  ) : (
                    <div className="data-table-wrapper">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Code</th>
                            <th>Course Name</th>
                            <th>Instructor</th>
                            <th>Semester</th>
                            <th>Enrolled</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {courses.map((course) => (
                            <tr key={course.id}>
                              <td>
                                <span className="badge badge-code">
                                  {course.courseCode}
                                </span>
                              </td>
                              <td>
                                <Link
                                  to={`/courses/${course.id}`}
                                  className="admin-course-link"
                                >
                                  {course.courseName}
                                  {(course as any).sectionNumber &&
                                  !course.courseName.includes((course as any).sectionNumber)
                                    ? ` (Section ${(course as any).sectionNumber})`
                                    : ""}
                                </Link>
                              </td>
                              <td>
                                {course.doctor?.fullName || "Unassigned"}
                              </td>
                              <td>{course.semester?.name || "—"}</td>
                              <td>
                                {course.enrolledCount} / {course.capacity}
                              </td>
                              <td>
                                <span
                                  className={`badge badge-pill ${
                                    course.status === "ACTIVE"
                                      ? "badge-success"
                                      : "badge-neutral"
                                  }`}
                                >
                                  {course.status === "ACTIVE"
                                    ? "Active"
                                    : "Archived"}
                                </span>
                              </td>
                              <td>
                                {course.status === "ACTIVE" ? (
                                  <div style={{ display: "flex", gap: "6px" }}>
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => openSectionModal(course)}
                                    >
                                      Add Section / Lab / Tut
                                    </Button>
                                    <Button
                                      variant="danger"
                                      size="sm"
                                      onClick={() => handleArchiveCourse(course)}
                                    >
                                      {(course as any).sessionType === "Lab" ||
                                      (course as any).sessionType === "Tutorial"
                                        ? "Remove"
                                        : "Archive"}
                                    </Button>
                                  </div>
                                ) : (
                                  <span className="muted-action">Archived</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>

                <Card
                  title="Semesters & Registration Periods"
                  subtitle="Define academic terms and control student enrollment windows."
                >
                  <form
                    onSubmit={handleCreateSemester}
                    className="admin-semester-form"
                  >
                    <div className="form-grid">
                      <div className="form-field">
                        <label htmlFor="semesterName">Semester Name</label>
                        <input
                          id="semesterName"
                          type="text"
                          className="form-control"
                          placeholder="e.g. Spring 2027"
                          value={semesterName}
                          onChange={(e) => setSemesterName(e.target.value)}
                          required
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="startDate">Start Date</label>
                        <input
                          id="startDate"
                          type="date"
                          className="form-control"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          required
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="endDate">End Date</label>
                        <input
                          id="endDate"
                          type="date"
                          className="form-control"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          required
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="regOpen">Registration Status</label>
                        <select
                          id="regOpen"
                          className="form-control"
                          value={registrationOpen ? "true" : "false"}
                          onChange={(e) =>
                            setRegistrationOpen(e.target.value === "true")
                          }
                        >
                          <option value="true">Open</option>
                          <option value="false">Closed</option>
                        </select>
                      </div>
                    </div>

                    <div className="form-actions">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={submittingSemester}
                      >
                        {submittingSemester ? "Creating..." : "Create Semester"}
                      </Button>
                    </div>
                  </form>

                  {semesters.length === 0 ? (
                    <div className="empty-state">
                      <p>No semesters created yet.</p>
                    </div>
                  ) : (
                    <div className="data-table-wrapper">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Semester</th>
                            <th>Dates</th>
                            <th>Registration</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {semesters.map((sem) => (
                            <tr key={sem.id}>
                              <td>
                                <strong>{sem.name}</strong>
                              </td>
                              <td>
                                {new Date(sem.startDate).toLocaleDateString()} –{" "}
                                {new Date(sem.endDate).toLocaleDateString()}
                              </td>
                              <td>
                                <span
                                  className={`badge badge-pill ${
                                    sem.registrationOpen
                                      ? "badge-success"
                                      : "badge-neutral"
                                  }`}
                                >
                                  {sem.registrationOpen ? "Open" : "Closed"}
                                </span>
                              </td>
                              <td>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => handleToggleSemester(sem)}
                                >
                                  {sem.registrationOpen
                                    ? "Close Registration"
                                    : "Open Registration"}
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              </>
            )}
          </>
        )}
      </div>

      <Modal
        title={`Add Section — ${sectionModalCourse?.courseCode || ""}`}
        isOpen={!!sectionModalCourse}
        onClose={() => setSectionModalCourse(null)}
      >
        <form onSubmit={handleAddSectionSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style={{ fontSize: "13px", color: "var(--ink-secondary, #64748b)" }}>
            Lecture Timing:{" "}
            <strong>
              {(sectionModalCourse as any)?.daysOfWeek || "Same as parent"} •{" "}
              {(sectionModalCourse as any)?.startTime || "10:00"} –{" "}
              {(sectionModalCourse as any)?.endTime || "11:30"}
            </strong>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label>Lecture Section Number</label>
              <input
                type="text"
                className="form-control"
                value={secNumber}
                onChange={(e) => {
                  const val = e.target.value;
                  setSecNumber(val);
                  if (val) {
                    setSecLabNumber(`${val}A`);
                    setSecTutNumber(`${val}B`);
                  }
                }}
                required
              />
            </div>
            <div className="form-field">
              <label>Lecture Days</label>
              <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"].map((d) => {
                  const active = secDays.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() =>
                        setSecDays((prev) =>
                          active ? prev.filter((x) => x !== d) : [...prev, d]
                        )
                      }
                      style={{
                        padding: "4px 8px",
                        borderRadius: "6px",
                        border: "1px solid #cbd5e1",
                        fontSize: "12px",
                        cursor: "pointer",
                        backgroundColor: active ? "#2563eb" : "transparent",
                        color: active ? "#ffffff" : "inherit",
                      }}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="form-field">
              <label>Lecture Time (Start – End)</label>
              <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                <input
                  type="time"
                  className="form-control"
                  value={secStart}
                  onChange={(e) => setSecStart(e.target.value)}
                />
                <span>–</span>
                <input
                  type="time"
                  className="form-control"
                  value={secEnd}
                  onChange={(e) => setSecEnd(e.target.value)}
                />
              </div>
            </div>
            <div className="form-field">
              <label>Room</label>
              <input
                type="text"
                className="form-control"
                value={secRoom}
                onChange={(e) => setSecRoom(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>Capacity</label>
              <input
                type="number"
                min="1"
                className="form-control"
                value={secCapacity}
                onChange={(e) => setSecCapacity(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>Add Lab / Tutorial</label>
              <select
                className="form-control"
                value={secExtra}
                onChange={(e) =>
                  setSecExtra(e.target.value as "None" | "Lab" | "Tutorial" | "Both")
                }
              >
                <option value="None">Lecture Only</option>
                <option value="Lab">Also add Lab</option>
                <option value="Tutorial">Also add Tutorial</option>
                <option value="Both">Also add Both (Lab &amp; Tutorial)</option>
              </select>
            </div>
          </div>

          {(secExtra === "Lab" || secExtra === "Both") && (
            <div style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
              <strong style={{ display: "block", marginBottom: "8px", fontSize: "13px" }}>
                Lab Section
              </strong>
              <div className="form-grid">
                <div className="form-field">
                  <label>Lab Section #</label>
                  <input
                    type="text"
                    className="form-control"
                    value={secLabNumber}
                    onChange={(e) => setSecLabNumber(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label>Lab Room</label>
                  <input
                    type="text"
                    className="form-control"
                    value={secLabRoom}
                    onChange={(e) => setSecLabRoom(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label>Lab Days</label>
                  <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                    {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"].map((d) => {
                      const active = secLabDays.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setSecLabDays((prev) =>
                              active ? prev.filter((x) => x !== d) : [...prev, d]
                            )
                          }
                          style={{
                            padding: "4px 8px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12px",
                            cursor: "pointer",
                            backgroundColor: active ? "#2563eb" : "transparent",
                            color: active ? "#ffffff" : "inherit",
                          }}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="form-field">
                  <label>Lab Time</label>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                    <input
                      type="time"
                      className="form-control"
                      value={secLabStart}
                      onChange={(e) => setSecLabStart(e.target.value)}
                    />
                    <span>–</span>
                    <input
                      type="time"
                      className="form-control"
                      value={secLabEnd}
                      onChange={(e) => setSecLabEnd(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {(secExtra === "Tutorial" || secExtra === "Both") && (
            <div style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
              <strong style={{ display: "block", marginBottom: "8px", fontSize: "13px" }}>
                Tutorial Section
              </strong>
              <div className="form-grid">
                <div className="form-field">
                  <label>Tutorial Section #</label>
                  <input
                    type="text"
                    className="form-control"
                    value={secTutNumber}
                    onChange={(e) => setSecTutNumber(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label>Tutorial Room</label>
                  <input
                    type="text"
                    className="form-control"
                    value={secTutRoom}
                    onChange={(e) => setSecTutRoom(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label>Tutorial Days</label>
                  <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                    {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"].map((d) => {
                      const active = secTutDays.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setSecTutDays((prev) =>
                              active ? prev.filter((x) => x !== d) : [...prev, d]
                            )
                          }
                          style={{
                            padding: "4px 8px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12px",
                            cursor: "pointer",
                            backgroundColor: active ? "#059669" : "transparent",
                            color: active ? "#ffffff" : "inherit",
                          }}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="form-field">
                  <label>Tutorial Time</label>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                    <input
                      type="time"
                      className="form-control"
                      value={secTutStart}
                      onChange={(e) => setSecTutStart(e.target.value)}
                    />
                    <span>–</span>
                    <input
                      type="time"
                      className="form-control"
                      value={secTutEnd}
                      onChange={(e) => setSecTutEnd(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <Button type="submit" variant="primary" disabled={submittingSection}>
            {submittingSection ? "Adding Section..." : "Save Section"}
          </Button>
        </form>
      </Modal>
    </MainLayout>
  );
}

export default AdminCoursesPage;
