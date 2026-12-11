import { useEffect, useState } from "react";
import axios from "axios";
import Modal from "../layout/common/Modal";
import Button from "../layout/common/Button";
import LoadingSpinner from "../layout/common/LoadingSpinner";
import {
  getAttemptReview,
  gradeAttemptManually,
} from "../../services/quizService";
import type { AttemptReview, AttemptReviewQuestion } from "../../types/quiz";

interface AttemptGradingModalProps {
  attemptId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onGraded: () => void;
}

function renderStudentAnswerSummary(q: AttemptReviewQuestion) {
  const ans = q.studentAnswer;
  if (!ans) return <em>Unanswered</em>;

  if (q.questionType === "MCQ_SINGLE" || q.questionType === "TRUE_FALSE") {
    const selected = q.options.find((o) => o.id === ans.selectedOptionId);
    return selected ? selected.optionText : <em>Unanswered</em>;
  }

  if (q.questionType === "MCQ_MULTI") {
    const ids = ans.answerJson?.selectedOptionIds || [];
    const texts = q.options
      .filter((o) => ids.includes(o.id))
      .map((o) => o.optionText);
    return texts.length > 0 ? texts.join(", ") : <em>Unanswered</em>;
  }

  if (q.questionType === "MATCHING") {
    const matches = ans.answerJson?.matches || {};
    return (
      <ul className="grading-match-list">
        {q.options.map((opt) => (
          <li key={opt.id}>
            <strong>{opt.optionText}</strong> → {matches[String(opt.id)] || "—"} (Expected:{" "}
            {opt.matchText})
          </li>
        ))}
      </ul>
    );
  }

  if (q.questionType === "FILL_BLANK") {
    const blanks = ans.answerJson?.blanks || [];
    return blanks.length > 0 ? blanks.join(" | ") : <em>Unanswered</em>;
  }

  return ans.answerText ? (
    <div className="grading-essay-response">{ans.answerText}</div>
  ) : (
    <em>Unanswered</em>
  );
}

export function AttemptGradingModal({
  attemptId,
  isOpen,
  onClose,
  onGraded,
}: AttemptGradingModalProps) {
  const [review, setReview] = useState<AttemptReview | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [releaseOnSave, setReleaseOnSave] = useState(true);

  const [marksMap, setMarksMap] = useState<Record<number, string>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!isOpen || !attemptId) return;
    let cancelled = false;
    const run = async () => {
      await Promise.resolve();
      if (cancelled) return;
      setLoading(true);
      setError(null);
      try {
        const data = await getAttemptReview(attemptId);
        if (cancelled) return;
        setReview(data);
        setReleaseOnSave(data.isReleased);
        const m: Record<number, string> = {};
        const f: Record<number, string> = {};
        for (const q of data.questions) {
          m[q.questionId] = String(q.studentAnswer?.awardedMarks ?? 0);
          f[q.questionId] = q.studentAnswer?.graderFeedback || "";
        }
        setMarksMap(m);
        setFeedbackMap(f);
      } catch (err) {
        if (cancelled) return;
        const msg = axios.isAxiosError(err)
          ? err.response?.data?.message || "Failed to load attempt details."
          : "Failed to load attempt details.";
        setError(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [isOpen, attemptId]);

  const handleSaveGrades = async () => {
    if (!review || !attemptId) return;
    setSaving(true);
    setError(null);
    try {
      const grades = review.questions.map((q) => ({
        questionId: q.questionId,
        awardedMarks: Number(marksMap[q.questionId] ?? 0),
        graderFeedback: feedbackMap[q.questionId]?.trim() || undefined,
      }));
      await gradeAttemptManually(attemptId, grades, releaseOnSave);
      onGraded();
      onClose();
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to save grades."
        : "Failed to save grades.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={
        review
          ? `Grade Attempt #${review.attemptNumber} — ${review.student?.fullName || "Student"}`
          : "Grade Student Attempt"
      }
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
    >
      {loading ? (
        <LoadingSpinner message="Loading student answers..." />
      ) : error && !review ? (
        <div className="alert alert-error">{error}</div>
      ) : review ? (
        <div className="attempt-grading-body">
          {error && <div className="alert alert-error">{error}</div>}

          <div className="grading-meta-bar">
            <span>
              Status: <strong>{review.status}</strong>
            </span>
            <span>
              Current Score:{" "}
              <strong>
                {review.score ?? 0} / {review.maxScore}
              </strong>{" "}
              ({review.percentage ?? 0}%)
            </span>
            <label className="qe-checkbox">
              <input
                type="checkbox"
                checked={releaseOnSave}
                onChange={(e) => setReleaseOnSave(e.target.checked)}
              />
              Release result to student
            </label>
          </div>

          <div className="grading-questions-list">
            {review.questions.map((q, idx) => (
              <div key={q.questionId} className="grading-q-card">
                <div className="grading-q-head">
                  <div>
                    <span className="badge badge-neutral">Q{idx + 1}</span>{" "}
                    <span className="badge badge-code">{q.questionType}</span>
                  </div>
                  <span>Max: {q.marks} pts</span>
                </div>
                <p className="grading-q-prompt">{q.questionText}</p>

                <div className="grading-answer-box">
                  <span className="grading-answer-label">Student Answer:</span>
                  <div>{renderStudentAnswerSummary(q)}</div>
                </div>

                <div className="qe-grid-2" style={{ marginTop: 10 }}>
                  <div className="form-field">
                    <label>Awarded Marks (0 – {q.marks})</label>
                    <input
                      type="number"
                      min="0"
                      max={q.marks}
                      step="0.25"
                      className="form-control"
                      value={marksMap[q.questionId] ?? "0"}
                      onChange={(e) =>
                        setMarksMap((prev) => ({
                          ...prev,
                          [q.questionId]: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Instructor Feedback (Optional)</label>
                    <input
                      className="form-control"
                      placeholder="Comment for the student..."
                      value={feedbackMap[q.questionId] ?? ""}
                      onChange={(e) =>
                        setFeedbackMap((prev) => ({
                          ...prev,
                          [q.questionId]: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="form-actions">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={saving}
              onClick={handleSaveGrades}
            >
              {saving ? "Saving Grades..." : "Save Grades"}
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
