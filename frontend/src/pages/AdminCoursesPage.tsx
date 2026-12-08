import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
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
  const [courseTiming, setCourseTiming] = useState("");
  const [courseRoom, setCourseRoom] = useState("");
  const [courseSection, setCourseSection] = useState("");
  const [courseSessionType, setCourseSessionType] = useState("Lecture");
  const [extraSessionType, setExtraSessionType] = useState<"None" | "Lab" | "Tutorial">("None");
  const [submittingCourse, setSubmittingCourse] = useState(false);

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
      const created = await createCourse({
        courseCode,
        courseName,
        capacity: Number(capacity),
        description: description || undefined,
        semesterId: semesterId ? Number(semesterId) : null,
        doctorId: doctorId ? Number(doctorId) : null,
      });

      setCourses((prev) => [created, ...prev]);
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
                        <label htmlFor="courseTiming">Timing</label>
                        <input
                          id="courseTiming"
                          type="text"
                          className="form-control"
                          placeholder="e.g. Sun/Tue 10:00 AM - 11:30 AM"
                          value={courseTiming}
                          onChange={(e) => setCourseTiming(e.target.value)}
                        />
                      </div>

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

                      <div className="form-field">
                        <label htmlFor="courseSection">Section</label>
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
                                e.target.value as "None" | "Lab" | "Tutorial"
                              )
                            }
                          >
                            <option value="None">None</option>
                            <option value="Lab">Also add Lab</option>
                            <option value="Tutorial">Also add Tutorial</option>
                          </select>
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
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    onClick={() => handleArchiveCourse(course)}
                                  >
                                    Archive
                                  </Button>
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
    </MainLayout>
  );
}

export default AdminCoursesPage;
