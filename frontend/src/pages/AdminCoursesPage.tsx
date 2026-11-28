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

  // Add Course form state
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [capacity, setCapacity] = useState("30");
  const [semesterId, setSemesterId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [description, setDescription] = useState("");
  const [submittingCourse, setSubmittingCourse] = useState(false);

  // Add Semester form state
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
      <div className="admin-courses-page">
        <div className="admin-page-header">
          <div>
            <h1>Admin Course &amp; Semester Management</h1>
            <p>Create courses, assign doctors, manage semesters, and archive completed courses.</p>
          </div>
          <Link
            to="/courses"
            className="btn btn-secondary"
            style={{ textDecoration: "none" }}
          >
            View Student Catalog
          </Link>
        </div>

        {role !== "ADMIN" ? (
          <Card title="Access Restricted">
            <p style={{ color: "#b91c1c", margin: 0 }}>
              Only administrators can access course and semester management.
            </p>
          </Card>
        ) : (
          <>
            {banner && (
              <div className={`admin-alert ${banner.type}`}>{banner.text}</div>
            )}

            {loading ? (
              <LoadingSpinner message="Loading courses and semesters..." />
            ) : (
              <>
                <Card title="Add Course">
                  <form onSubmit={handleCreateCourse}>
                    <div className="admin-form-grid">
                      <div className="admin-field">
                        <label htmlFor="courseCode">Course Code</label>
                        <input
                          id="courseCode"
                          type="text"
                          placeholder="e.g. CS201"
                          value={courseCode}
                          onChange={(e) => setCourseCode(e.target.value)}
                          required
                        />
                      </div>

                      <div className="admin-field">
                        <label htmlFor="courseName">Course Name</label>
                        <input
                          id="courseName"
                          type="text"
                          placeholder="e.g. Data Structures"
                          value={courseName}
                          onChange={(e) => setCourseName(e.target.value)}
                          required
                        />
                      </div>

                      <div className="admin-field">
                        <label htmlFor="capacity">Capacity</label>
                        <input
                          id="capacity"
                          type="number"
                          min={1}
                          value={capacity}
                          onChange={(e) => setCapacity(e.target.value)}
                          required
                        />
                      </div>

                      <div className="admin-field">
                        <label htmlFor="semesterId">Semester</label>
                        <select
                          id="semesterId"
                          value={semesterId}
                          onChange={(e) => setSemesterId(e.target.value)}
                        >
                          <option value="">-- Unassigned --</option>
                          {semesters.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="admin-field">
                        <label htmlFor="doctorId">Assign Doctor</label>
                        <select
                          id="doctorId"
                          value={doctorId}
                          onChange={(e) => setDoctorId(e.target.value)}
                        >
                          <option value="">-- Unassigned --</option>
                          {doctors.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.fullName} ({d.email})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="admin-field full-width">
                        <label htmlFor="description">Description</label>
                        <textarea
                          id="description"
                          rows={2}
                          placeholder="Optional course description..."
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="admin-form-actions">
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={submittingCourse}
                      >
                        {submittingCourse ? "Creating..." : "Add Course"}
                      </button>
                    </div>
                  </form>
                </Card>

                <Card title="All Courses">
                  {courses.length === 0 ? (
                    <p>No courses found.</p>
                  ) : (
                    <div className="admin-table-wrapper">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Code</th>
                            <th>Course Name</th>
                            <th>Doctor</th>
                            <th>Semester</th>
                            <th>Enrolled / Cap</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {courses.map((course) => (
                            <tr key={course.id}>
                              <td>
                                <strong>{course.courseCode}</strong>
                              </td>
                              <td>
                                <Link to={`/courses/${course.id}`}>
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
                                  className={`status-badge ${course.status.toLowerCase()}`}
                                >
                                  {course.status}
                                </span>
                              </td>
                              <td>
                                {course.status === "ACTIVE" ? (
                                  <Button
                                    variant="danger"
                                    onClick={() => handleArchiveCourse(course)}
                                  >
                                    Archive
                                  </Button>
                                ) : (
                                  <span style={{ color: "#94a3b8" }}>
                                    Archived
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>

                <Card title="Semesters & Registration Periods">
                  <form
                    onSubmit={handleCreateSemester}
                    style={{ marginBottom: "20px" }}
                  >
                    <div className="admin-form-grid">
                      <div className="admin-field">
                        <label htmlFor="semesterName">Semester Name</label>
                        <input
                          id="semesterName"
                          type="text"
                          placeholder="e.g. Spring 2027"
                          value={semesterName}
                          onChange={(e) => setSemesterName(e.target.value)}
                          required
                        />
                      </div>

                      <div className="admin-field">
                        <label htmlFor="startDate">Start Date</label>
                        <input
                          id="startDate"
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          required
                        />
                      </div>

                      <div className="admin-field">
                        <label htmlFor="endDate">End Date</label>
                        <input
                          id="endDate"
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          required
                        />
                      </div>

                      <div className="admin-field">
                        <label htmlFor="regOpen">Registration Open</label>
                        <select
                          id="regOpen"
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

                    <div className="admin-form-actions">
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={submittingSemester}
                      >
                        {submittingSemester ? "Creating..." : "Create Semester"}
                      </button>
                    </div>
                  </form>

                  {semesters.length === 0 ? (
                    <p>No semesters created yet.</p>
                  ) : (
                    <div className="admin-table-wrapper">
                      <table className="admin-table">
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
                                  className={`status-badge ${
                                    sem.registrationOpen ? "open" : "closed"
                                  }`}
                                >
                                  {sem.registrationOpen ? "Open" : "Closed"}
                                </span>
                              </td>
                              <td>
                                <Button
                                  variant="secondary"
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
