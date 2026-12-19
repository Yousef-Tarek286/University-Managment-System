import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import Button from "../components/layout/common/Button";
import Modal from "../components/layout/common/Modal";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import {
  getAdminStudentGpaDetail,
  getAdminStudentsPerformance,
  getGpaPolicy,
  recalculateAllGrades,
  saveStudentCourseGrade,
  updateGpaPolicy,
} from "../services/gpaService";
import type {
  AdminStudentDetailReport,
  AdminStudentPerformanceRow,
  GpaPolicy,
  RepeatPolicy,
} from "../types/gpa";
import "./GpaPage.css";

const ALL_STATUSES = ["ENROLLED", "COMPLETED", "DROPPED"];

function AdminGpaSettingsPage() {
  const { user } = useAuth();
  const username = user?.fullName || "Admin";

  const [tab, setTab] = useState<"policy" | "students">("policy");
  const [policy, setPolicy] = useState<GpaPolicy | null>(null);
  const [students, setStudents] = useState<AdminStudentPerformanceRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [detailModal, setDetailModal] = useState<AdminStudentDetailReport | null>(null);
  const [overrideGrades, setOverrideGrades] = useState<Record<number, string>>({});
  const [overrideNotes, setOverrideNotes] = useState<Record<number, string>>({});
  const [overridingId, setOverridingId] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [p, s] = await Promise.all([
        getGpaPolicy(),
        getAdminStudentsPerformance(""),
      ]);
      setPolicy(p);
      setStudents(s);
    } catch {
      setStatus({ type: "error", text: "Failed to load GPA settings." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSearchStudents = async () => {
    try {
      const data = await getAdminStudentsPerformance(search);
      setStudents(data);
    } catch {
      setStatus({ type: "error", text: "Failed to search students." });
    }
  };

  const handleSavePolicy = async () => {
    if (!policy) return;
    setSaving(true);
    setStatus(null);
    try {
      const updated = await updateGpaPolicy(policy);
      setPolicy(updated);
      setStatus({
        type: "success",
        text: "GPA policy saved and logged in Audit Logs. Click 'Recalculate All Grades' to refresh stored letter grades.",
      });
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to save GPA policy."
        : "Failed to save GPA policy.";
      setStatus({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleRecalculate = async () => {
    setRecalculating(true);
    setStatus(null);
    try {
      const res = await recalculateAllGrades();
      setStatus({
        type: "success",
        text: `Recalculated ${res.scanned} graded enrollment(s); ${res.updatedCount} updated.`,
      });
      await handleSearchStudents();
    } catch {
      setStatus({ type: "error", text: "Failed to recalculate grades." });
    } finally {
      setRecalculating(false);
    }
  };

  const openStudentDetail = async (studentId: number) => {
    try {
      const detail = await getAdminStudentGpaDetail(studentId);
      setDetailModal(detail);
      const gradesMap: Record<number, string> = {};
      const notesMap: Record<number, string> = {};
      for (const sem of detail.semesters) {
        for (const c of sem.courses) {
          gradesMap[c.enrollmentId] =
            c.numericalGrade !== null ? String(c.numericalGrade) : "";
          notesMap[c.enrollmentId] = "";
        }
      }
      setOverrideGrades(gradesMap);
      setOverrideNotes(notesMap);
    } catch {
      setStatus({ type: "error", text: "Failed to load student transcript." });
    }
  };

  const handleOverrideGrade = async (courseId: number, enrollmentId: number, studentId: number) => {
    const raw = overrideGrades[enrollmentId] ?? "";
    const num = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(num) || num < 0 || num > 100) {
      setStatus({ type: "error", text: "Enter a valid numerical grade between 0 and 100." });
      return;
    }
    setOverridingId(enrollmentId);
    try {
      await saveStudentCourseGrade(courseId, studentId, {
        numericalGrade: num,
        publish: true,
        notes: overrideNotes[enrollmentId] || "Admin grade override",
      });
      await openStudentDetail(studentId);
      await handleSearchStudents();
      setStatus({ type: "success", text: "Grade updated and recorded in Audit Logs." });
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to update grade."
        : "Failed to update grade.";
      setStatus({ type: "error", text: msg });
    } finally {
      setOverridingId(null);
    }
  };

  const toggleStatus = (s: string) => {
    if (!policy) return;
    const exists = policy.includedStatuses.includes(s);
    const next = exists
      ? policy.includedStatuses.filter((item) => item !== s)
      : [...policy.includedStatuses, s];
    setPolicy({ ...policy, includedStatuses: next });
  };

  return (
    <MainLayout role="ADMIN" username={username}>
      <div className="page-container gpa-page">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">GPA Settings &amp; Academic Standing</h1>
            <p className="page-subtitle">
              Configure grading scales, standing thresholds, repeat policies, and
              review or correct student grades (all changes are audited).
            </p>
          </div>
          <div className="page-header-actions">
            <Button
              variant="secondary"
              onClick={handleRecalculate}
              disabled={recalculating || loading}
            >
              {recalculating ? "Recalculating..." : "Recalculate All Grades"}
            </Button>
          </div>
        </header>

        {status && (
          <div
            className={`alert ${status.type === "success" ? "alert-success" : "alert-error"}`}
          >
            {status.text}
          </div>
        )}

        <div className="tabs-bar" style={{ display: "flex", gap: 8 }}>
          <Button
            variant={tab === "policy" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setTab("policy")}
          >
            Grading Policy &amp; Scale
          </Button>
          <Button
            variant={tab === "students" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setTab("students")}
          >
            Student Performance
          </Button>
        </div>

        {loading || !policy ? (
          <LoadingSpinner message="Loading GPA configuration..." />
        ) : tab === "policy" ? (
          <>
            <Card
              title="Academic Rules & Policies"
              subtitle="Control how GPA, repeated attempts, failed courses, and enrollment statuses are calculated."
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 16,
                  marginBottom: 18,
                }}
              >
                <div className="form-field">
                  <label htmlFor="minPassingGrade">Minimum Passing Grade (%)</label>
                  <input
                    id="minPassingGrade"
                    type="number"
                    min={0}
                    max={100}
                    className="form-control"
                    value={policy.minPassingGrade}
                    onChange={(e) =>
                      setPolicy({ ...policy, minPassingGrade: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="repeatPolicy">Repeated Course Policy</label>
                  <select
                    id="repeatPolicy"
                    className="form-control"
                    value={policy.repeatPolicy}
                    onChange={(e) =>
                      setPolicy({
                        ...policy,
                        repeatPolicy: e.target.value as RepeatPolicy,
                      })
                    }
                  >
                    <option value="REPLACE_LATEST">Replace with Latest Attempt</option>
                    <option value="REPLACE_HIGHEST">Replace with Highest Attempt</option>
                    <option value="COUNT_BOTH">Count All Attempts</option>
                  </select>
                </div>

                <div className="form-field">
                  <label>Include Failed Courses in GPA</label>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
                    <input
                      type="checkbox"
                      checked={policy.includeFailedInGpa}
                      onChange={(e) =>
                        setPolicy({ ...policy, includeFailedInGpa: e.target.checked })
                      }
                    />
                    Count failed courses (0.0 pts) in denominator
                  </label>
                </div>

                <div className="form-field">
                  <label>Included Enrollment Statuses</label>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
                    {ALL_STATUSES.map((s) => (
                      <label key={s} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        <input
                          type="checkbox"
                          checked={policy.includedStatuses.includes(s)}
                          onChange={() => toggleStatus(s)}
                        />
                        {s}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            <Card
              title="Grading Scale"
              subtitle="Map numerical score ranges (0–100) to letter grades and 4.0 grade points."
              actions={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setPolicy({
                      ...policy,
                      gradingScale: [
                        ...policy.gradingScale,
                        { letter: "NEW", minScore: 0, maxScore: 0, points: 0 },
                      ],
                    })
                  }
                >
                  Add Band
                </Button>
              }
            >
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Letter</th>
                      <th>Min Score</th>
                      <th>Max Score</th>
                      <th>Grade Points</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {policy.gradingScale.map((band, idx) => (
                      <tr key={idx}>
                        <td>
                          <input
                            type="text"
                            className="form-control"
                            style={{ width: 80 }}
                            value={band.letter}
                            onChange={(e) => {
                              const next = [...policy.gradingScale];
                              next[idx] = { ...band, letter: e.target.value };
                              setPolicy({ ...policy, gradingScale: next });
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="form-control"
                            style={{ width: 95 }}
                            value={band.minScore}
                            onChange={(e) => {
                              const next = [...policy.gradingScale];
                              next[idx] = { ...band, minScore: Number(e.target.value) };
                              setPolicy({ ...policy, gradingScale: next });
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="form-control"
                            style={{ width: 95 }}
                            value={band.maxScore}
                            onChange={(e) => {
                              const next = [...policy.gradingScale];
                              next[idx] = { ...band, maxScore: Number(e.target.value) };
                              setPolicy({ ...policy, gradingScale: next });
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.1"
                            min={0}
                            max={4}
                            className="form-control"
                            style={{ width: 95 }}
                            value={band.points}
                            onChange={(e) => {
                              const next = [...policy.gradingScale];
                              next[idx] = { ...band, points: Number(e.target.value) };
                              setPolicy({ ...policy, gradingScale: next });
                            }}
                          />
                        </td>
                        <td>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={policy.gradingScale.length <= 1}
                            onClick={() =>
                              setPolicy({
                                ...policy,
                                gradingScale: policy.gradingScale.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            Remove
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card
              title="Academic Standing Thresholds"
              subtitle="Define CGPA cutoffs used to assign standing labels automatically."
            >
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Label</th>
                      <th>Minimum CGPA</th>
                      <th>Badge Tone</th>
                    </tr>
                  </thead>
                  <tbody>
                    {policy.standingThresholds.map((t, idx) => (
                      <tr key={idx}>
                        <td>
                          <input
                            type="text"
                            className="form-control"
                            value={t.label}
                            onChange={(e) => {
                              const next = [...policy.standingThresholds];
                              next[idx] = { ...t, label: e.target.value };
                              setPolicy({ ...policy, standingThresholds: next });
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.05"
                            min={0}
                            max={4}
                            className="form-control"
                            style={{ width: 100 }}
                            value={t.minGpa}
                            onChange={(e) => {
                              const next = [...policy.standingThresholds];
                              next[idx] = { ...t, minGpa: Number(e.target.value) };
                              setPolicy({ ...policy, standingThresholds: next });
                            }}
                          />
                        </td>
                        <td>
                          <select
                            className="form-control"
                            value={t.tone}
                            onChange={(e) => {
                              const next = [...policy.standingThresholds];
                              next[idx] = {
                                ...t,
                                tone: e.target.value as "success" | "info" | "warning" | "danger",
                              };
                              setPolicy({ ...policy, standingThresholds: next });
                            }}
                          >
                            <option value="success">Success (Green)</option>
                            <option value="info">Info (Blue)</option>
                            <option value="warning">Warning (Amber)</option>
                            <option value="danger">Danger (Red)</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ marginTop: 18, display: "flex", justifyContent: "flex-end" }}>
                <Button variant="primary" onClick={handleSavePolicy} disabled={saving}>
                  {saving ? "Saving..." : "Save GPA Policy"}
                </Button>
              </div>
            </Card>
          </>
        ) : (
          <Card
            title="Student Academic Performance"
            subtitle="Inspect students' CGPA and click 'Inspect / Edit' to correct published grades with full audit logging."
          >
            <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
              <input
                type="text"
                className="form-control"
                style={{ maxWidth: 320 }}
                placeholder="Search by name, email, or student ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearchStudents()}
              />
              <Button variant="secondary" size="sm" onClick={handleSearchStudents}>
                Search
              </Button>
            </div>

            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Department</th>
                    <th>Completed Credits</th>
                    <th>Sem GPA</th>
                    <th>CGPA</th>
                    <th>Standing</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {students.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", padding: 20 }}>
                        No students found.
                      </td>
                    </tr>
                  ) : (
                    students.map((s) => (
                      <tr key={s.studentId}>
                        <td>
                          <strong>{s.fullName}</strong>
                          <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                            {s.studentNumber || s.email}
                          </div>
                        </td>
                        <td>{s.department || "—"}</td>
                        <td>{s.totalCompletedCredits}</td>
                        <td>
                          {s.currentSemesterGpa !== null
                            ? s.currentSemesterGpa.toFixed(2)
                            : "—"}
                        </td>
                        <td>
                          <strong>
                            {s.cumulativeGpa !== null ? s.cumulativeGpa.toFixed(2) : "—"}
                          </strong>
                        </td>
                        <td>
                          <span className={`standing-pill ${s.academicStanding.tone}`}>
                            {s.academicStanding.label}
                          </span>
                        </td>
                        <td>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openStudentDetail(s.studentId)}
                          >
                            Inspect / Edit
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <Modal
          title={
            detailModal
              ? `${detailModal.student.fullName} — Transcript & Grade Override`
              : "Student Transcript"
          }
          isOpen={Boolean(detailModal)}
          onClose={() => setDetailModal(null)}
        >
          {detailModal && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
                <span>
                  CGPA:{" "}
                  <strong>
                    {detailModal.cumulativeGpa !== null
                      ? detailModal.cumulativeGpa.toFixed(2)
                      : "—"}
                  </strong>
                </span>
                <span>
                  Completed Credits: <strong>{detailModal.totalCompletedCredits}</strong>
                </span>
                <span className={`standing-pill ${detailModal.academicStanding.tone}`}>
                  {detailModal.academicStanding.label}
                </span>
              </div>

              {detailModal.semesters.length === 0 ? (
                <p>No enrolled courses found for this student.</p>
              ) : (
                detailModal.semesters.map((sem) => (
                  <div key={sem.semesterId ?? sem.semesterName}>
                    <h4 style={{ marginBottom: 8 }}>
                      {sem.semesterName} (Sem GPA:{" "}
                      {sem.semesterGpa !== null ? sem.semesterGpa.toFixed(2) : "—"})
                    </h4>
                    <div className="data-table-wrapper">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Course</th>
                            <th>Cr</th>
                            <th>Grade</th>
                            <th>Reason / Note</th>
                            <th>Override</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sem.courses.map((c) => (
                            <tr key={c.enrollmentId}>
                              <td>
                                <strong>{c.courseCode}</strong>
                                <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>
                                  {c.courseName}
                                </div>
                              </td>
                              <td>{c.creditHours}</td>
                              <td>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  className="form-control"
                                  style={{ width: 78 }}
                                  value={overrideGrades[c.enrollmentId] ?? ""}
                                  onChange={(e) =>
                                    setOverrideGrades((prev) => ({
                                      ...prev,
                                      [c.enrollmentId]: e.target.value,
                                    }))
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  type="text"
                                  className="form-control"
                                  placeholder="Audit reason"
                                  value={overrideNotes[c.enrollmentId] ?? ""}
                                  onChange={(e) =>
                                    setOverrideNotes((prev) => ({
                                      ...prev,
                                      [c.enrollmentId]: e.target.value,
                                    }))
                                  }
                                />
                              </td>
                              <td>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={overridingId === c.enrollmentId}
                                  onClick={() =>
                                    handleOverrideGrade(
                                      c.courseId,
                                      c.enrollmentId,
                                      detailModal.student.id
                                    )
                                  }
                                >
                                  Save &amp; Publish
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </Modal>
      </div>
    </MainLayout>
  );
}

export default AdminGpaSettingsPage;
