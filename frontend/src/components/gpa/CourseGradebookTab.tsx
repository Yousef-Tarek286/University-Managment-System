import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import Card from "../layout/common/Card";
import Button from "../layout/common/Button";
import LoadingSpinner from "../layout/common/LoadingSpinner";
import {
  getCourseGradebook,
  publishAllCourseGrades,
  saveStudentCourseGrade,
} from "../../services/gpaService";
import type { CourseGradebookResponse, GradingScaleBand } from "../../types/gpa";

function previewGrade(raw: string, scale: GradingScaleBand[]) {
  const num = Number(raw);
  if (raw.trim() === "" || !Number.isFinite(num) || num < 0 || num > 100) {
    return null;
  }
  const sorted = [...scale].sort((a, b) => b.minScore - a.minScore);
  for (const b of sorted) {
    if (num >= b.minScore && num <= b.maxScore + 0.0001) {
      return { letter: b.letter, points: b.points };
    }
  }
  for (const b of sorted) {
    if (num >= b.minScore) {
      return { letter: b.letter, points: b.points };
    }
  }
  const last = sorted[sorted.length - 1];
  return last ? { letter: last.letter, points: last.points } : null;
}

interface CourseGradebookTabProps {
  courseId: number;
}

export function CourseGradebookTab({ courseId }: CourseGradebookTabProps) {
  const [gradebook, setGradebook] = useState<CourseGradebookResponse | null>(null);
  const [draftInputs, setDraftInputs] = useState<Record<number, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [publishingAll, setPublishingAll] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadGradebook = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getCourseGradebook(courseId);
      setGradebook(data);
      const nextDrafts: Record<number, string> = {};
      const nextNotes: Record<number, string> = {};
      for (const s of data.students) {
        nextDrafts[s.studentId] =
          s.finalNumericalGrade !== null && s.finalNumericalGrade !== undefined
            ? String(s.finalNumericalGrade)
            : s.suggestedPercentage !== null
              ? String(Math.round(s.suggestedPercentage * 100) / 100)
              : "";
        nextNotes[s.studentId] = s.gradeNotes || "";
      }
      setDraftInputs(nextDrafts);
      setNoteInputs(nextNotes);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to load course gradebook."
        : "Failed to load course gradebook.";
      setStatus({ type: "error", text: msg });
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadGradebook();
  }, [loadGradebook]);

  const handleSave = async (studentId: number, publish: boolean) => {
    const raw = draftInputs[studentId] ?? "";
    const num = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(num) || num < 0 || num > 100) {
      setStatus({ type: "error", text: "Please enter a valid grade between 0 and 100." });
      return;
    }

    setSavingId(studentId);
    setStatus(null);
    try {
      const res = await saveStudentCourseGrade(courseId, studentId, {
        numericalGrade: num,
        publish,
        notes: noteInputs[studentId] || undefined,
      });
      setStatus({ type: "success", text: res.message });
      await loadGradebook();
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to save grade."
        : "Failed to save grade.";
      setStatus({ type: "error", text: msg });
    } finally {
      setSavingId(null);
    }
  };

  const handlePublishAll = async () => {
    setPublishingAll(true);
    setStatus(null);
    try {
      const res = await publishAllCourseGrades(courseId);
      setStatus({ type: "success", text: res.message });
      await loadGradebook();
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to publish draft grades."
        : "Failed to publish draft grades.";
      setStatus({ type: "error", text: msg });
    } finally {
      setPublishingAll(false);
    }
  };

  if (loading) return <LoadingSpinner message="Loading gradebook..." />;

  const draftCount = gradebook
    ? gradebook.students.filter((s) => !s.isGradePublished && s.finalNumericalGrade !== null).length
    : 0;

  return (
    <Card
      title="Course Gradebook"
      subtitle={
        gradebook
          ? `Credit Hours: ${gradebook.course.creditHours} · Enter final grades (0–100). Students only see officially published grades.`
          : "Manage final course grades."
      }
      actions={
        draftCount > 0 ? (
          <Button
            variant="primary"
            size="sm"
            onClick={handlePublishAll}
            disabled={publishingAll}
          >
            {publishingAll ? "Publishing..." : `Publish ${draftCount} Draft(s)`}
          </Button>
        ) : undefined
      }
    >
      {status && (
        <div
          className={`alert ${status.type === "success" ? "alert-success" : "alert-error"}`}
          style={{ marginBottom: 14 }}
        >
          {status.text}
        </div>
      )}

      {!gradebook || gradebook.students.length === 0 ? (
        <div className="empty-state">
          <p>No enrolled students found in this course.</p>
        </div>
      ) : (
        <div className="data-table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Quiz/Assign Avg</th>
                <th>Final Grade (0–100)</th>
                <th>Preview</th>
                <th>Status</th>
                <th>Note</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {gradebook.students.map((student) => {
                const raw = draftInputs[student.studentId] ?? "";
                const preview = previewGrade(raw, gradebook.policy.gradingScale);
                const isBusy = savingId === student.studentId;
                return (
                  <tr key={student.enrollmentId}>
                    <td>
                      <strong>{student.fullName}</strong>
                      <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                        {student.studentNumber || student.email}
                      </div>
                    </td>
                    <td>
                      {student.suggestedPercentage !== null
                        ? `${student.suggestedPercentage}%`
                        : "—"}
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        className="form-control"
                        style={{ width: 92 }}
                        value={raw}
                        onChange={(e) =>
                          setDraftInputs((prev) => ({
                            ...prev,
                            [student.studentId]: e.target.value,
                          }))
                        }
                        aria-label={`Final grade for ${student.fullName}`}
                      />
                    </td>
                    <td>
                      {preview ? (
                        <span className="gpa-grade-badge">
                          {preview.letter} ({preview.points.toFixed(1)})
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {student.isGradePublished ? (
                        <span className="standing-pill success">Published</span>
                      ) : student.finalNumericalGrade !== null ? (
                        <span className="standing-pill warning">Draft</span>
                      ) : (
                        <span className="standing-pill neutral">Not graded</span>
                      )}
                    </td>
                    <td>
                      <input
                        type="text"
                        className="form-control"
                        style={{ minWidth: 130 }}
                        placeholder="Optional note"
                        value={noteInputs[student.studentId] ?? ""}
                        onChange={(e) =>
                          setNoteInputs((prev) => ({
                            ...prev,
                            [student.studentId]: e.target.value,
                          }))
                        }
                      />
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleSave(student.studentId, false)}
                        >
                          Save Draft
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleSave(student.studentId, true)}
                        >
                          {student.isGradePublished ? "Update" : "Publish"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default CourseGradebookTab;
