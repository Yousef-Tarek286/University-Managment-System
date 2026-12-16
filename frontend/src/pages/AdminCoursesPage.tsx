import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import Modal from "../components/layout/common/Modal";
import Button from "../components/layout/common/Button";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { SingleSlotPicker } from "../components/schedule/SessionScheduleBuilder";
import { serializeScheduleSlots, type ScheduleSlot } from "../utils/schedule";
import { useAuth } from "../context/AuthContext";
import {
  archiveCourse,
  assignCourseDoctor,
  createCourse,
  createSemester,
  getAdminSemesters,
  getAllCourses,
  getDoctors,
  getRooms,
  toggleSemesterStatus,
  type AdminSemester,
  type RoomOption,
} from "../services/adminService";
import type { Course, CourseDoctor } from "../types/course";
import "./AdminCoursesPage.css";

type UserRole = "STUDENT" | "DOCTOR" | "ADMIN";

interface ScheduledCourse extends Course {
  sessionType?: string;
  sectionNumber?: string | null;
  daysOfWeek?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  room?: string | null;
}

interface DraftSection {
  lectureSlot: ScheduleSlot;
  doctorId: string;
  capacity: string;
  includeLab: boolean;
  labSlot: ScheduleSlot;
  labDoctorId: string;
  includeTut: boolean;
  tutSlot: ScheduleSlot;
  tutDoctorId: string;
}

function createEmptyDraftSection(
  defaultCapacity = "30",
  defaultDoctorId = ""
): DraftSection {
  return {
    lectureSlot: { day: "Sun", startTime: "08:30", endTime: "10:30", room: "" },
    doctorId: defaultDoctorId,
    capacity: defaultCapacity,
    includeLab: false,
    labSlot: { day: "Mon", startTime: "10:30", endTime: "12:30", room: "" },
    labDoctorId: defaultDoctorId,
    includeTut: false,
    tutSlot: { day: "Wed", startTime: "12:30", endTime: "13:30", room: "" },
    tutDoctorId: defaultDoctorId,
  };
}

function slotsOverlap(a: ScheduleSlot, b: ScheduleSlot): boolean {
  return (
    a.day === b.day && a.startTime < b.endTime && a.endTime > b.startTime
  );
}

function validateSectionNoOverlap(
  sec: DraftSection,
  sectionLabel: string
): string | null {
  if (sec.includeLab && slotsOverlap(sec.lectureSlot, sec.labSlot)) {
    return `${sectionLabel}: Lecture and Lab cannot overlap on ${sec.lectureSlot.day}.`;
  }
  if (sec.includeTut && slotsOverlap(sec.lectureSlot, sec.tutSlot)) {
    return `${sectionLabel}: Lecture and Tutorial cannot overlap on ${sec.lectureSlot.day}.`;
  }
  if (
    sec.includeLab &&
    sec.includeTut &&
    slotsOverlap(sec.labSlot, sec.tutSlot)
  ) {
    return `${sectionLabel}: Lab and Tutorial cannot overlap on ${sec.labSlot.day}.`;
  }
  return null;
}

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

function getBaseCourseCode(code: string): string {
  return code.replace(/-(SEC|LAB|TUT)[A-Za-z0-9-]*$/i, "");
}

function getNextSectionNumber(
  courses: ScheduledCourse[],
  baseCode: string,
  sessionType: "Lecture" | "Lab" | "Tutorial"
): number {
  const normalizedBase = baseCode.trim().toUpperCase();
  const matching = courses.filter(
    (c) =>
      getBaseCourseCode(c.courseCode.toUpperCase()) === normalizedBase &&
      (c.sessionType || "Lecture") === sessionType
  );

  if (matching.length === 0) return 1;

  let maxNum = 0;
  for (const item of matching) {
    const parsed = Number.parseInt(String(item.sectionNumber || ""), 10);
    if (Number.isFinite(parsed) && parsed > maxNum) {
      maxNum = parsed;
    }
  }

  return Math.max(maxNum, matching.length) + 1;
}

export function AdminCoursesPage() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const username = user?.fullName || "Guest";

  const [courses, setCourses] = useState<ScheduledCourse[]>([]);
  const [semesters, setSemesters] = useState<AdminSemester[]>([]);
  const [doctors, setDoctors] = useState<CourseDoctor[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Add Course form state
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [description, setDescription] = useState("");
  const [draftSections, setDraftSections] = useState<DraftSection[]>([
    createEmptyDraftSection("30"),
  ]);
  const [submittingCourse, setSubmittingCourse] = useState(false);

  // Add Section Modal state
  const [sectionModalCourse, setSectionModalCourse] =
    useState<ScheduledCourse | null>(null);
  const [modalDraft, setModalDraft] = useState<DraftSection>(
    createEmptyDraftSection("30")
  );
  const [submittingSection, setSubmittingSection] = useState(false);

  // Add Semester form state
  const [semesterName, setSemesterName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [submittingSemester, setSubmittingSemester] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [coursesData, semestersData, doctorsData, roomsData] =
        await Promise.all([
          getAllCourses(),
          getAdminSemesters(),
          getDoctors(),
          getRooms(),
        ]);
      setCourses(coursesData as ScheduledCourse[]);
      setSemesters(semestersData);
      setDoctors(doctorsData);
      setRooms(roomsData);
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
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (role === "ADMIN") {
        loadData();
      } else {
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [role]);

  const updateDraftSection = (index: number, patch: Partial<DraftSection>) => {
    setDraftSections((prev) =>
      prev.map((sec, idx) => (idx === index ? { ...sec, ...patch } : sec))
    );
  };

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const cleanCode = courseCode.trim().toUpperCase();
    const previewLecStart = getNextSectionNumber(courses, cleanCode, "Lecture");
    for (let i = 0; i < draftSections.length; i++) {
      const overlapErr = validateSectionNoOverlap(
        draftSections[i],
        `Section #${previewLecStart + i}`
      );
      if (overlapErr) {
        setBanner({ type: "error", text: overlapErr });
        return;
      }
    }

    try {
      setSubmittingCourse(true);
      const createdList: ScheduledCourse[] = [];
      let nextLec = previewLecStart;
      let nextLab = getNextSectionNumber(courses, cleanCode, "Lab");
      let nextTut = getNextSectionNumber(courses, cleanCode, "Tutorial");

      for (const sec of draftSections) {
        const secNum = String(nextLec);
        const lecCode =
          nextLec === 1 ? cleanCode : `${cleanCode}-SEC${secNum}`;
        const lecSchedule = serializeScheduleSlots([sec.lectureSlot]);

        const createdLec = await createCourse({
          courseCode: lecCode,
          courseName,
          capacity: Number(sec.capacity) || 30,
          description: description || undefined,
          semesterId: semesterId ? Number(semesterId) : null,
          doctorId: sec.doctorId ? Number(sec.doctorId) : null,
          sessionType: "Lecture",
          sectionNumber: secNum,
          ...lecSchedule,
        });
        createdList.push(createdLec as ScheduledCourse);
        nextLec += 1;

        if (sec.includeLab) {
          const labNum = String(nextLab);
          const labSchedule = serializeScheduleSlots([sec.labSlot]);
          const labDoc = sec.labDoctorId || sec.doctorId;
          const createdLab = await createCourse({
            courseCode: `${cleanCode}-LAB${labNum}`,
            courseName: `${courseName} (Lab)`,
            capacity: Number(sec.capacity) || 30,
            description: description || undefined,
            semesterId: semesterId ? Number(semesterId) : null,
            doctorId: labDoc ? Number(labDoc) : null,
            sessionType: "Lab",
            sectionNumber: labNum,
            ...labSchedule,
          });
          createdList.push(createdLab as ScheduledCourse);
          nextLab += 1;
        }

        if (sec.includeTut) {
          const tutNum = String(nextTut);
          const tutSchedule = serializeScheduleSlots([sec.tutSlot]);
          const tutDoc = sec.tutDoctorId || sec.doctorId;
          const createdTut = await createCourse({
            courseCode: `${cleanCode}-TUT${tutNum}`,
            courseName: `${courseName} (Tutorial)`,
            capacity: Number(sec.capacity) || 30,
            description: description || undefined,
            semesterId: semesterId ? Number(semesterId) : null,
            doctorId: tutDoc ? Number(tutDoc) : null,
            sessionType: "Tutorial",
            sectionNumber: tutNum,
            ...tutSchedule,
          });
          createdList.push(createdTut as ScheduledCourse);
          nextTut += 1;
        }
      }

      setCourses((prev) => [...createdList, ...prev]);
      setCourseCode("");
      setCourseName("");
      setSemesterId("");
      setDescription("");
      setDraftSections([createEmptyDraftSection("30")]);
      setBanner({
        type: "success",
        text: `Course ${cleanCode} created with ${draftSections.length} ${
          draftSections.length === 1 ? "section" : "sections"
        }.`,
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

  const openSectionModal = (course: ScheduledCourse) => {
    setSectionModalCourse(course);
    setModalDraft(
      createEmptyDraftSection(
        String(course.capacity || 30),
        course.doctor?.id ? String(course.doctor.id) : ""
      )
    );
  };

  const modalBaseCode = sectionModalCourse
    ? getBaseCourseCode(sectionModalCourse.courseCode)
    : "";
  const nextLectureSec = sectionModalCourse
    ? getNextSectionNumber(courses, modalBaseCode, "Lecture")
    : 1;
  const nextLabSec = sectionModalCourse
    ? getNextSectionNumber(courses, modalBaseCode, "Lab")
    : 1;
  const nextTutSec = sectionModalCourse
    ? getNextSectionNumber(courses, modalBaseCode, "Tutorial")
    : 1;

  const handleAddSectionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sectionModalCourse) return;
    setBanner(null);

    const overlapErr = validateSectionNoOverlap(
      modalDraft,
      `Section #${nextLectureSec}`
    );
    if (overlapErr) {
      setBanner({ type: "error", text: overlapErr });
      return;
    }

    const cleanBaseName = sectionModalCourse.courseName.replace(
      /\s*\((Lab|Tutorial)\)$/i,
      ""
    );

    try {
      setSubmittingSection(true);
      const createdSections: ScheduledCourse[] = [];

      const lecSchedule = serializeScheduleSlots([modalDraft.lectureSlot]);
      const lec = await createCourse({
        courseCode: `${modalBaseCode}-SEC${nextLectureSec}`,
        courseName: cleanBaseName,
        capacity: Number(modalDraft.capacity) || sectionModalCourse.capacity,
        description: sectionModalCourse.description || undefined,
        semesterId: sectionModalCourse.semester?.id ?? null,
        doctorId: modalDraft.doctorId ? Number(modalDraft.doctorId) : null,
        sessionType: "Lecture",
        sectionNumber: String(nextLectureSec),
        ...lecSchedule,
      });
      createdSections.push(lec as ScheduledCourse);

      if (modalDraft.includeLab) {
        const labSchedule = serializeScheduleSlots([modalDraft.labSlot]);
        const labDoc = modalDraft.labDoctorId || modalDraft.doctorId;
        const lab = await createCourse({
          courseCode: `${modalBaseCode}-LAB${nextLabSec}`,
          courseName: `${cleanBaseName} (Lab)`,
          capacity: Number(modalDraft.capacity) || sectionModalCourse.capacity,
          description: sectionModalCourse.description || undefined,
          semesterId: sectionModalCourse.semester?.id ?? null,
          doctorId: labDoc ? Number(labDoc) : null,
          sessionType: "Lab",
          sectionNumber: String(nextLabSec),
          ...labSchedule,
        });
        createdSections.push(lab as ScheduledCourse);
      }

      if (modalDraft.includeTut) {
        const tutSchedule = serializeScheduleSlots([modalDraft.tutSlot]);
        const tutDoc = modalDraft.tutDoctorId || modalDraft.doctorId;
        const tut = await createCourse({
          courseCode: `${modalBaseCode}-TUT${nextTutSec}`,
          courseName: `${cleanBaseName} (Tutorial)`,
          capacity: Number(modalDraft.capacity) || sectionModalCourse.capacity,
          description: sectionModalCourse.description || undefined,
          semesterId: sectionModalCourse.semester?.id ?? null,
          doctorId: tutDoc ? Number(tutDoc) : null,
          sessionType: "Tutorial",
          sectionNumber: String(nextTutSec),
          ...tutSchedule,
        });
        createdSections.push(tut as ScheduledCourse);
      }

      setCourses((prev) => [...createdSections, ...prev]);
      setSectionModalCourse(null);
      setBanner({
        type: "success",
        text: `Added Section #${nextLectureSec} for ${modalBaseCode}.`,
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

  const handleArchiveCourse = async (course: ScheduledCourse) => {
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

  const [updatingDoctorCourseId, setUpdatingDoctorCourseId] = useState<
    number | null
  >(null);

  const handleAssignDoctor = async (
    course: ScheduledCourse,
    nextDoctorId: string
  ) => {
    setBanner(null);
    setUpdatingDoctorCourseId(course.id);
    try {
      const parsedId = nextDoctorId ? Number(nextDoctorId) : null;
      const updated = await assignCourseDoctor(course.id, parsedId);
      setCourses((prev) =>
        prev.map((c) =>
          c.id === course.id ? { ...c, doctor: updated.doctor } : c
        )
      );
      setBanner({
        type: "success",
        text: updated.doctor
          ? `Assigned ${updated.doctor.fullName} to ${course.courseCode}.`
          : `Unassigned instructor from ${course.courseCode}.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: getErrorMessage(err, "Failed to update course instructor."),
      });
    } finally {
      setUpdatingDoctorCourseId(null);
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

  // Compute running auto-incremented numbers for draft sections
  const previewBase = courseCode.trim().toUpperCase();
  const baseLecStart = previewBase
    ? getNextSectionNumber(courses, previewBase, "Lecture")
    : 1;
  const baseLabStart = previewBase
    ? getNextSectionNumber(courses, previewBase, "Lab")
    : 1;
  const baseTutStart = previewBase
    ? getNextSectionNumber(courses, previewBase, "Tutorial")
    : 1;

  let labCounter = baseLabStart;
  let tutCounter = baseTutStart;

  return (
    <MainLayout role={role} username={username}>
      <div className="page-container">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">Course &amp; Semester Management</h1>
            <p className="page-subtitle">
              Create courses, add sections with dedicated timings and rooms,
              manage semesters, and archive past offerings.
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
                  subtitle="Each section has one timing and room. Use Add Section to create additional sections."
                >
                  <form onSubmit={handleCreateCourse} className="course-create-form">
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

                    <div className="draft-sections-header">
                      <h3>Sections</h3>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setDraftSections((prev) => [
                            ...prev,
                            createEmptyDraftSection("30"),
                          ])
                        }
                      >
                        + Add Section
                      </Button>
                    </div>

                    <div className="draft-sections-list">
                      {draftSections.map((sec, idx) => {
                        const lecNum = baseLecStart + idx;
                        const assignedLabNum = sec.includeLab ? labCounter++ : null;
                        const assignedTutNum = sec.includeTut ? tutCounter++ : null;

                        return (
                          <div key={idx} className="section-card-box">
                            <div className="section-card-top">
                              <div className="section-card-title-group">
                                <span className="badge badge-code">
                                  Lecture #{lecNum}
                                </span>
                                <div className="subsession-cap">
                                  <label htmlFor={`cap-${idx}`}>Capacity</label>
                                  <input
                                    id={`cap-${idx}`}
                                    type="number"
                                    min={1}
                                    className="form-control"
                                    value={sec.capacity}
                                    onChange={(e) =>
                                      updateDraftSection(idx, {
                                        capacity: e.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="subsession-doctor">
                                  <label htmlFor={`doc-${idx}`}>Instructor</label>
                                  <select
                                    id={`doc-${idx}`}
                                    className="form-control"
                                    value={sec.doctorId}
                                    onChange={(e) =>
                                      updateDraftSection(idx, {
                                        doctorId: e.target.value,
                                      })
                                    }
                                  >
                                    <option value="">Unassigned</option>
                                    {doctors.map((d) => (
                                      <option key={d.id} value={d.id}>
                                        {d.fullName}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>

                              <div className="section-card-toggles">
                                <label className="subsession-checkbox">
                                  <input
                                    type="checkbox"
                                    checked={sec.includeLab}
                                    onChange={(e) =>
                                      updateDraftSection(idx, {
                                        includeLab: e.target.checked,
                                      })
                                    }
                                  />
                                  <span>Include Lab</span>
                                </label>

                                <label className="subsession-checkbox">
                                  <input
                                    type="checkbox"
                                    checked={sec.includeTut}
                                    onChange={(e) =>
                                      updateDraftSection(idx, {
                                        includeTut: e.target.checked,
                                      })
                                    }
                                  />
                                  <span>Include Tutorial</span>
                                </label>

                                {draftSections.length > 1 && (
                                  <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    onClick={() =>
                                      setDraftSections((prev) =>
                                        prev.filter((_, i) => i !== idx)
                                      )
                                    }
                                  >
                                    Remove
                                  </Button>
                                )}
                              </div>
                            </div>

                            <SingleSlotPicker
                              slot={sec.lectureSlot}
                              rooms={rooms}
                              onChange={(next) =>
                                updateDraftSection(idx, { lectureSlot: next })
                              }
                            />

                            {sec.includeLab && (
                              <div className="subsession-panel">
                                <div className="subsession-panel-head">
                                  <span className="badge badge-neutral">
                                    Lab #{assignedLabNum}
                                  </span>
                                  <div className="subsession-doctor">
                                    <label htmlFor={`lab-doc-${idx}`}>Instructor</label>
                                    <select
                                      id={`lab-doc-${idx}`}
                                      className="form-control"
                                      value={sec.labDoctorId}
                                      onChange={(e) =>
                                        updateDraftSection(idx, {
                                          labDoctorId: e.target.value,
                                        })
                                      }
                                    >
                                      <option value="">Same as Lecture / Unassigned</option>
                                      {doctors.map((d) => (
                                        <option key={d.id} value={d.id}>
                                          {d.fullName}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                                <SingleSlotPicker
                                  slot={sec.labSlot}
                                  rooms={rooms}
                                  onChange={(next) =>
                                    updateDraftSection(idx, { labSlot: next })
                                  }
                                />
                              </div>
                            )}

                            {sec.includeTut && (
                              <div className="subsession-panel">
                                <div className="subsession-panel-head">
                                  <span className="badge badge-neutral">
                                    Tutorial #{assignedTutNum}
                                  </span>
                                  <div className="subsession-doctor">
                                    <label htmlFor={`tut-doc-${idx}`}>Instructor</label>
                                    <select
                                      id={`tut-doc-${idx}`}
                                      className="form-control"
                                      value={sec.tutDoctorId}
                                      onChange={(e) =>
                                        updateDraftSection(idx, {
                                          tutDoctorId: e.target.value,
                                        })
                                      }
                                    >
                                      <option value="">Same as Lecture / Unassigned</option>
                                      {doctors.map((d) => (
                                        <option key={d.id} value={d.id}>
                                          {d.fullName}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                                <SingleSlotPicker
                                  slot={sec.tutSlot}
                                  rooms={rooms}
                                  onChange={(next) =>
                                    updateDraftSection(idx, { tutSlot: next })
                                  }
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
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
                  subtitle={`${courses.length} total courses & sections configured`}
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
                            <th>Course &amp; Section</th>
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
                                  {course.sectionNumber
                                    ? ` — ${course.sessionType || "Lecture"} #${course.sectionNumber}`
                                    : ""}
                                </Link>
                              </td>
                              <td>
                                {course.status === "ACTIVE" ? (
                                  <select
                                    className="form-control instructor-inline-select"
                                    aria-label={`Instructor for ${course.courseCode}`}
                                    value={
                                      course.doctor?.id
                                        ? String(course.doctor.id)
                                        : ""
                                    }
                                    disabled={
                                      updatingDoctorCourseId === course.id
                                    }
                                    onChange={(e) =>
                                      handleAssignDoctor(course, e.target.value)
                                    }
                                  >
                                    <option value="">Unassigned</option>
                                    {doctors.map((d) => (
                                      <option key={d.id} value={d.id}>
                                        {d.fullName}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  course.doctor?.fullName || "Unassigned"
                                )}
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
                                  <div className="table-action-row">
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => openSectionModal(course)}
                                    >
                                      + Add Section
                                    </Button>
                                    <Button
                                      variant="danger"
                                      size="sm"
                                      onClick={() => handleArchiveCourse(course)}
                                    >
                                      {course.sessionType === "Lab" ||
                                      course.sessionType === "Tutorial"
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
                  subtitle="Define academic terms (courses automatically inherit semester start & end dates)."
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
        size="lg"
        title={`Add Section — ${modalBaseCode} (Lecture #${nextLectureSec})`}
        isOpen={Boolean(sectionModalCourse)}
        onClose={() => setSectionModalCourse(null)}
      >
        <form onSubmit={handleAddSectionSubmit} className="section-modal-form">
          <div className="section-card-box">
            <div className="section-card-top">
              <div className="section-card-title-group">
                <span className="badge badge-code">
                  Lecture #{nextLectureSec}
                </span>
                <div className="subsession-cap">
                  <label htmlFor="secCapacity">Capacity</label>
                  <input
                    id="secCapacity"
                    type="number"
                    min={1}
                    className="form-control"
                    value={modalDraft.capacity}
                    onChange={(e) =>
                      setModalDraft((prev) => ({
                        ...prev,
                        capacity: e.target.value,
                      }))
                    }
                    required
                  />
                </div>
                <div className="subsession-doctor">
                  <label htmlFor="modalDoc">Instructor</label>
                  <select
                    id="modalDoc"
                    className="form-control"
                    value={modalDraft.doctorId}
                    onChange={(e) =>
                      setModalDraft((prev) => ({
                        ...prev,
                        doctorId: e.target.value,
                      }))
                    }
                  >
                    <option value="">Unassigned</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="section-card-toggles">
                <label className="subsession-checkbox">
                  <input
                    type="checkbox"
                    checked={modalDraft.includeLab}
                    onChange={(e) =>
                      setModalDraft((prev) => ({
                        ...prev,
                        includeLab: e.target.checked,
                      }))
                    }
                  />
                  <span>Include Lab (#{nextLabSec})</span>
                </label>

                <label className="subsession-checkbox">
                  <input
                    type="checkbox"
                    checked={modalDraft.includeTut}
                    onChange={(e) =>
                      setModalDraft((prev) => ({
                        ...prev,
                        includeTut: e.target.checked,
                      }))
                    }
                  />
                  <span>Include Tutorial (#{nextTutSec})</span>
                </label>
              </div>
            </div>

            <SingleSlotPicker
              slot={modalDraft.lectureSlot}
              rooms={rooms}
              onChange={(next) =>
                setModalDraft((prev) => ({ ...prev, lectureSlot: next }))
              }
            />

            {modalDraft.includeLab && (
              <div className="subsession-panel">
                <div className="subsession-panel-head">
                  <span className="badge badge-neutral">Lab #{nextLabSec}</span>
                </div>
                <SingleSlotPicker
                  slot={modalDraft.labSlot}
                  rooms={rooms}
                  onChange={(next) =>
                    setModalDraft((prev) => ({ ...prev, labSlot: next }))
                  }
                />
              </div>
            )}

            {modalDraft.includeTut && (
              <div className="subsession-panel">
                <div className="subsession-panel-head">
                  <span className="badge badge-neutral">
                    Tutorial #{nextTutSec}
                  </span>
                </div>
                <SingleSlotPicker
                  slot={modalDraft.tutSlot}
                  rooms={rooms}
                  onChange={(next) =>
                    setModalDraft((prev) => ({ ...prev, tutSlot: next }))
                  }
                />
              </div>
            )}
          </div>

          <div className="form-actions">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSectionModalCourse(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={submittingSection}
            >
              {submittingSection ? "Saving..." : "Save Section"}
            </Button>
          </div>
        </form>
      </Modal>
    </MainLayout>
  );
}

export default AdminCoursesPage;
