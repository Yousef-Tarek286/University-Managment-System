
import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import MaterialList from "../components/materials/MaterialList";
import Modal from "../components/layout/common/Modal";
import Button from "../components/layout/common/Button";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { AppIcon } from "../components/layout/common/AppIcon";
import { useAuth } from "../context/AuthContext";
import type { Course } from "../types/course";
import type { CourseRoster } from "../types/doctor";
import {
  getCourseById,
  uploadCourseMaterial,
} from "../services/materialService";
import { getCourseStudents } from "../services/doctorService";
import api from "../services/api";
import AnnouncementFeed from "../components/announcements/AnnouncementFeed";
import { CourseQuizzesTab } from "../components/quizzes/CourseQuizzesTab";
import DoctorAssignments from "../components/assignments/DoctorAssignments";
import StudentAssignments from "../components/assignments/StudentAssignments";
import CourseGradebookTab from "../components/gpa/CourseGradebookTab";
import "./CourseDetailsPage.css";

type TabKey =
  | "materials"
  | "announcements"
  | "quizzes"
  | "participants"
  | "assignments"
  | "gradebook";

type UserRole = "STUDENT" | "DOCTOR" | "ADMIN";

function normalizeRole(role?: string): UserRole {
  if (role === "DOCTOR" || role === "ADMIN" || role === "STUDENT") {
    return role;
  }
  return "STUDENT";
}

function CourseDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const courseId = Number(id);
  const { user } = useAuth();

  const role = normalizeRole(user?.role);
  const username = user?.fullName || "Guest";
  const canManageMaterials = role === "DOCTOR" || role === "ADMIN";

  const [course, setCourse] = useState<Course | null>(null);
  const [courseLoading, setCourseLoading] = useState(true);
  const [courseError, setCourseError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>("materials");
  const [isAnnounceOpen, setIsAnnounceOpen] = useState(false);
  const [announceTitle, setAnnounceTitle] = useState("");
  const [announceContent, setAnnounceContent] = useState("");
  const [announceType, setAnnounceType] = useState<
    "general" | "important" | "quiz"
  >("general");
  const [isPostingAnnounce, setIsPostingAnnounce] = useState(false);
  const [announceRefreshKey, setAnnounceRefreshKey] = useState(0);

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [roster, setRoster] = useState<CourseRoster | null>(null);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!Number.isInteger(courseId) || courseId <= 0) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setCourseError("Invalid course ID.");
          setCourseLoading(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }

    const fetchCourse = async () => {
      try {
        setCourseLoading(true);
        setCourseError(null);
        const data = await getCourseById(courseId);
        if (!cancelled) setCourse(data);
      } catch (err) {
        if (cancelled) return;
        const message = axios.isAxiosError(err)
          ? err.response?.data?.message || "Failed to load course details."
          : "Failed to load course details.";
        setCourseError(message);
      } finally {
        if (!cancelled) setCourseLoading(false);
      }
    };

    fetchCourse();
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  useEffect(() => {
    if (
      activeTab !== "participants" ||
      !canManageMaterials ||
      !course ||
      roster !== null
    ) {
      return;
    }

    const fetchRoster = async () => {
      try {
        setRosterLoading(true);
        setRosterError(null);
        const data = await getCourseStudents(course.id);
        setRoster(data);
      } catch (err) {
        const msg = axios.isAxiosError(err)
          ? err.response?.data?.message || "Failed to load course roster."
          : "Failed to load course roster.";
        setRosterError(msg);
      } finally {
        setRosterLoading(false);
      }
    };

    fetchRoster();
  }, [activeTab, canManageMaterials, course, roster]);

  useEffect(() => {
    if (!uploadStatus) return;
    const timer = setTimeout(() => setUploadStatus(null), 5000);
    return () => clearTimeout(timer);
  }, [uploadStatus]);

  const handleUpload = async () => {
    if (!selectedFile || !Number.isInteger(courseId) || courseId <= 0) return;

    setIsUploading(true);
    setUploadStatus(null);

    try {
      await uploadCourseMaterial(courseId, selectedFile);
      setSelectedFile(null);
      setIsUploadOpen(false);
      setRefreshKey((k) => k + 1);
      setUploadStatus({
        type: "success",
        text: "Material uploaded successfully.",
      });
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "Upload failed"
        : "Upload failed";
      setIsUploadOpen(false);
      setUploadStatus({ type: "error", text: message });
    } finally {
      setIsUploading(false);
    }
  };

  const handlePostAnnouncement = async () => {
    if (!course) return;
    const prefix =
      announceType === "important"
        ? "[Important] "
        : announceType === "quiz"
          ? "[Quiz] "
          : "";

    setIsPostingAnnounce(true);
    try {
      await api.post("/announcements", {
        title: `${prefix}${announceTitle.trim()}`,
        content: announceContent.trim(),
        courseId: course.id,
      });
      setAnnounceTitle("");
      setAnnounceContent("");
      setAnnounceType("general");
      setIsAnnounceOpen(false);
      setAnnounceRefreshKey((k) => k + 1);
      setUploadStatus({
        type: "success",
        text: "Announcement published.",
      });
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to post announcement"
        : "Failed to post announcement";
      setIsAnnounceOpen(false);
      setUploadStatus({ type: "error", text: msg });
    } finally {
      setIsPostingAnnounce(false);
    }
  };

  return (
    <MainLayout role={role} username={username}>
      <div className="page-container">
        {uploadStatus && (
          <div className={`status-banner ${uploadStatus.type}`}>
            <div className="status-banner-content">
              <AppIcon
                name={uploadStatus.type === "success" ? "check" : "close"}
                size={18}
              />
              <span>{uploadStatus.text}</span>
            </div>
            <div className="status-timer-bar" />
          </div>
        )}

        {courseLoading ? (
          <LoadingSpinner message="Loading course details..." />
        ) : courseError || !course ? (
          <Card title="Course Access Restricted">
            <div className="alert alert-error" style={{ marginBottom: "16px" }}>
              {courseError || "Unable to load this course."}
            </div>
            <Link to="/courses" className="btn btn-primary btn-link">
              Back to Course Catalog
            </Link>
          </Card>
        ) : (
          <>
            <header className="page-header">
              <div className="page-header-copy">
                <div className="course-breadcrumb-row">
                  <Link
                    to={
                      role === "DOCTOR"
                        ? "/doctor/courses"
                        : role === "STUDENT"
                          ? "/my-courses"
                          : "/courses"
                    }
                    className="back-breadcrumb-link"
                  >
                    <AppIcon name="arrow-left" size={15} />
                    <span>Back to courses</span>
                  </Link>
                  <span className="badge badge-code">{course.courseCode}</span>
                  {(course.sessionType || course.sectionNumber) && (
                    <span className="badge badge-brass">
                      {course.sessionType || "Lecture"}
                      {course.sectionNumber ? ` #${course.sectionNumber}` : ""}
                    </span>
                  )}
                  {course.semester && (
                    <span className="badge badge-neutral">
                      {course.semester.name}
                    </span>
                  )}
                  {course.room && (
                    <span className="badge badge-neutral">{course.room}</span>
                  )}
                </div>

                <h1 className="page-title">{course.courseName}</h1>
                <p className="page-subtitle">
                  Instructor:{" "}
                  <strong>{course.doctor?.fullName || "Unassigned"}</strong>
                  {" · "}
                  {course.enrolledCount} / {course.capacity} seats filled
                </p>
              </div>

              {canManageMaterials && (
                <div className="page-header-actions">
                  {activeTab === "materials" && (
                    <Button
                      variant="primary"
                      onClick={() => setIsUploadOpen(true)}
                    >
                      <AppIcon name="upload" size={16} />
                      Upload Material
                    </Button>
                  )}
                  {activeTab === "announcements" && (
                    <Button
                      variant="primary"
                      onClick={() => setIsAnnounceOpen(true)}
                    >
                      <AppIcon name="megaphone" size={16} />
                      New Announcement
                    </Button>
                  )}
                </div>
              )}
            </header>

            <div className="course-tabs-bar">
              <div className="segmented-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "materials"}
                  className={`segmented-tab ${activeTab === "materials" ? "active" : ""}`}
                  onClick={() => setActiveTab("materials")}
                >
                  <AppIcon name="book" size={16} />
                  Materials
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "announcements"}
                  className={`segmented-tab ${activeTab === "announcements" ? "active" : ""}`}
                  onClick={() => setActiveTab("announcements")}
                >
                  <AppIcon name="megaphone" size={16} />
                  Announcements
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "quizzes"}
                  className={`segmented-tab ${activeTab === "quizzes" ? "active" : ""}`}
                  onClick={() => setActiveTab("quizzes")}
                >
                  <AppIcon name="quiz" size={16} />
                  Quizzes
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "participants"}
                  className={`segmented-tab ${activeTab === "participants" ? "active" : ""}`}
                  onClick={() => setActiveTab("participants")}
                >
                  <AppIcon name="users" size={16} />
                  Participants
                </button>

                {(role === "DOCTOR" || role === "STUDENT") && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "assignments"}
                    className={`segmented-tab ${activeTab === "assignments" ? "active" : ""}`}
                    onClick={() => setActiveTab("assignments")}
                  >
                    <AppIcon name="edit" size={16} />
                    Assignments
                  </button>
                )}

                {canManageMaterials && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "gradebook"}
                    className={`segmented-tab ${activeTab === "gradebook" ? "active" : ""}`}
                    onClick={() => setActiveTab("gradebook")}
                  >
                    <AppIcon name="chart" size={16} />
                    Gradebook
                  </button>
                )}
              </div>
            </div>

            {activeTab === "materials" && (
              <>
                <MaterialList
                  courseId={course.id}
                  refreshKey={refreshKey}
                  canManage={canManageMaterials}
                />

                {canManageMaterials && (
                  <Modal
                    title="Upload Course Material"
                    isOpen={isUploadOpen}
                    onClose={() => setIsUploadOpen(false)}
                  >
                    <div className="upload-area">
                      <AppIcon
                        name="upload"
                        size={36}
                        className="upload-area-icon"
                      />
                      <p>
                        Select a PDF or PowerPoint presentation to share with
                        enrolled students.
                      </p>

                      <label className="btn btn-secondary">
                        Choose File
                        <input
                          type="file"
                          accept=".pdf,.ppt,.pptx"
                          style={{ display: "none" }}
                          onChange={(e) =>
                            setSelectedFile(e.target.files?.[0] || null)
                          }
                        />
                      </label>

                      {selectedFile && (
                        <div className="selected-file">
                          <span className="selected-file-name">
                            <AppIcon
                              name={
                                selectedFile.name.toLowerCase().endsWith(".pdf")
                                  ? "file-pdf"
                                  : "file-slides"
                              }
                              size={18}
                            />
                            {selectedFile.name}
                          </span>

                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setSelectedFile(null)}
                          >
                            Remove
                          </Button>
                        </div>
                      )}

                      {isUploading && (
                        <LoadingSpinner message="Uploading file..." />
                      )}

                      <Button
                        variant="primary"
                        onClick={handleUpload}
                        disabled={!selectedFile || isUploading}
                      >
                        {isUploading ? "Uploading..." : "Upload File"}
                      </Button>
                    </div>
                  </Modal>
                )}
              </>
            )}

            {activeTab === "announcements" && (
              <div>
                <AnnouncementFeed
                  courseId={course.id}
                  refreshKey={announceRefreshKey}
                />

                {canManageMaterials && (
                  <Modal
                    title="Publish Announcement"
                    isOpen={isAnnounceOpen}
                    onClose={() => setIsAnnounceOpen(false)}
                  >
                    <div className="modal-form-stack">
                      <div className="form-field">
                        <label htmlFor="announceType">Category</label>
                        <select
                          id="announceType"
                          className="form-control"
                          value={announceType}
                          onChange={(e) =>
                            setAnnounceType(
                              e.target.value as "general" | "important" | "quiz"
                            )
                          }
                        >
                          <option value="general">General Announcement</option>
                          <option value="important">Important / Urgent</option>
                          <option value="quiz">Quiz / Exam</option>
                        </select>
                      </div>

                      <div className="form-field">
                        <label htmlFor="announceTitle">Title</label>
                        <input
                          id="announceTitle"
                          type="text"
                          className="form-control"
                          placeholder="e.g. Week 4 Lecture Notes Posted"
                          value={announceTitle}
                          onChange={(e) => setAnnounceTitle(e.target.value)}
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="announceContent">Message</label>
                        <textarea
                          id="announceContent"
                          className="form-control"
                          placeholder="Write your announcement for students..."
                          rows={4}
                          value={announceContent}
                          onChange={(e) => setAnnounceContent(e.target.value)}
                        />
                      </div>

                      <div className="form-actions" style={{ marginTop: "4px" }}>
                        <Button
                          variant="secondary"
                          onClick={() => setIsAnnounceOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="primary"
                          disabled={
                            !announceTitle.trim() ||
                            !announceContent.trim() ||
                            isPostingAnnounce
                          }
                          onClick={handlePostAnnouncement}
                        >
                          {isPostingAnnounce
                            ? "Publishing..."
                            : "Publish Announcement"}
                        </Button>
                      </div>
                    </div>
                  </Modal>
                )}
              </div>
            )}

            {activeTab === "quizzes" && (
              <CourseQuizzesTab
                courseId={course.id}
                canManage={canManageMaterials}
              />
            )}

            {activeTab === "participants" && (
              <Card
                title="Participants"
                subtitle={`${course.enrolledCount} enrolled ${course.enrolledCount === 1 ? "student" : "students"}`}
              >
                <div className="participants-instructor-box">
                  <span className="participant-role-label">
                    Course Instructor
                  </span>
                  <strong>{course.doctor?.fullName || "Unassigned"}</strong>
                  {course.doctor?.email && (
                    <span className="participant-email">
                      {course.doctor.email}
                    </span>
                  )}
                </div>

                {canManageMaterials ? (
                  rosterLoading ? (
                    <LoadingSpinner message="Loading enrolled roster..." />
                  ) : rosterError ? (
                    <div className="alert alert-error">{rosterError}</div>
                  ) : roster && roster.students.length === 0 ? (
                    <div className="empty-state">
                      <p>No students are currently enrolled in this course.</p>
                    </div>
                  ) : roster ? (
                    <div className="data-table-wrapper">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Student Number</th>
                            <th>Email</th>
                            <th>Department</th>
                          </tr>
                        </thead>
                        <tbody>
                          {roster.students.map((student) => (
                            <tr key={student.enrollmentId}>
                              <td>
                                <strong>{student.fullName}</strong>
                              </td>
                              <td>{student.studentNumber || "—"}</td>
                              <td>{student.email}</td>
                              <td>{student.department || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null
                ) : (
                  <p className="participants-student-note">
                    There are currently{" "}
                    <strong>{course.enrolledCount}</strong> enrolled students in
                    this course section.
                  </p>
                )}
              </Card>
            )}

            {activeTab === "assignments" && role === "DOCTOR" && (
              <DoctorAssignments courseId={course.id} />
            )}

            {activeTab === "assignments" && role === "STUDENT" && (
              <StudentAssignments courseId={course.id} />
            )}

            {activeTab === "gradebook" && canManageMaterials && (
              <CourseGradebookTab courseId={course.id} />
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
}

export default CourseDetailsPage;
