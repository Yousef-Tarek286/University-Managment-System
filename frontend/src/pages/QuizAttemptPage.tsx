import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import Button from "../components/layout/common/Button";
import Modal from "../components/layout/common/Modal";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { AppIcon } from "../components/layout/common/AppIcon";
import { QuestionRenderer } from "../components/quizzes/QuestionRenderer";
import { useAuth } from "../context/AuthContext";
import {
  autosaveAttempt,
  getAttemptState,
  submitAttempt,
} from "../services/quizService";
import type {
  AttemptState,
  AttemptTakingQuestion,
  SavedAnswerValue,
} from "../types/quiz";
import "./QuizAttemptPage.css";

function formatClock(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function isQuestionAnswered(
  q: AttemptTakingQuestion,
  ans?: SavedAnswerValue
): boolean {
  if (!ans) return false;
  if (q.questionType === "MCQ_SINGLE" || q.questionType === "TRUE_FALSE") {
    return Boolean(ans.selectedOptionId);
  }
  if (q.questionType === "MCQ_MULTI") {
    return (ans.answerJson?.selectedOptionIds?.length ?? 0) > 0;
  }
  if (q.questionType === "MATCHING") {
    const m = ans.answerJson?.matches || {};
    return Object.values(m).some((v) => Boolean(v && v.trim()));
  }
  if (q.questionType === "FILL_BLANK") {
    const b = ans.answerJson?.blanks || [];
    return b.some((v) => Boolean(v && v.trim()));
  }
  return Boolean(ans.answerText && ans.answerText.trim().length > 0);
}

export default function QuizAttemptPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const parsedAttemptId = Number(attemptId);
  const navigate = useNavigate();
  const { user } = useAuth();

  const role =
    user?.role === "DOCTOR" || user?.role === "ADMIN" ? user.role : "STUDENT";
  const username = user?.fullName || "Student";

  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [questions, setQuestions] = useState<AttemptTakingQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, SavedAnswerValue>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<number>>(new Set());
  const [currentIdx, setCurrentIdx] = useState(0);
  const [layoutMode, setLayoutMode] = useState<"single" | "all">("single");

  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">(
    "idle"
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const answersRef = useRef(answers);
  const autoSubmittedRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    let cancelled = false;
    if (!Number.isInteger(parsedAttemptId) || parsedAttemptId <= 0) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setError("Invalid attempt ID.");
          setLoading(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }

    getAttemptState(parsedAttemptId)
      .then((data) => {
        if (cancelled) return;
        if (data.status !== "IN_PROGRESS") {
          navigate(`/attempts/${parsedAttemptId}/review`, { replace: true });
          return;
        }
        setAttempt(data);
        const qs = data.questions || [];
        setQuestions(qs);
        setAnswers(data.answers || {});
        setFlaggedIds(new Set(qs.filter((q) => q.isFlagged).map((q) => q.id)));
        setCurrentIdx(
          Math.min(Math.max(0, data.currentQuestionIndex || 0), Math.max(0, qs.length - 1))
        );
        setRemainingSeconds(data.remainingSeconds ?? 0);
        if (data.quizSettings?.questionsPerPage === 0) {
          setLayoutMode("all");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = axios.isAxiosError(err)
          ? err.response?.data?.message || "Failed to load quiz attempt."
          : "Failed to load quiz attempt.";
        setError(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [parsedAttemptId, navigate]);

  const performFinalSubmit = useCallback(async () => {
    if (submitting || autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    setSubmitting(true);
    setConfirmOpen(false);
    try {
      const payload = Object.values(answersRef.current);
      await submitAttempt(parsedAttemptId, payload);
      navigate(`/attempts/${parsedAttemptId}/review`, { replace: true });
    } catch (err) {
      autoSubmittedRef.current = false;
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to submit quiz."
        : "Failed to submit quiz.";
      setError(msg);
      setSubmitting(false);
    }
  }, [parsedAttemptId, navigate, submitting]);

  // Countdown timer with automatic submission on expiration
  useEffect(() => {
    if (!attempt || attempt.status !== "IN_PROGRESS") return;
    if (remainingSeconds <= 0) {
      const submitTimer = window.setTimeout(() => {
        performFinalSubmit();
      }, 0);
      return () => window.clearTimeout(submitTimer);
    }
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [attempt, remainingSeconds, performFinalSubmit]);

  const triggerAutosave = useCallback(
    async (
      nextAnswers?: SavedAnswerValue[],
      nextFlags?: Array<{ questionId: number; isFlagged: boolean }>,
      nextIdx?: number
    ) => {
      setSaveStatus("saving");
      try {
        await autosaveAttempt(parsedAttemptId, {
          answers: nextAnswers,
          flags: nextFlags,
          currentQuestionIndex: nextIdx,
        });
        setSaveStatus("saved");
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 409) {
          navigate(`/attempts/${parsedAttemptId}/review`, { replace: true });
        }
        setSaveStatus("idle");
      }
    },
    [parsedAttemptId, navigate]
  );

  const handleAnswerChange = (qId: number, value: SavedAnswerValue) => {
    setAnswers((prev) => ({ ...prev, [qId]: value }));
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      triggerAutosave([value]);
    }, 500);
  };

  const handleToggleFlag = (qId: number) => {
    const nextFlagged = !flaggedIds.has(qId);
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (nextFlagged) next.add(qId);
      else next.delete(qId);
      return next;
    });
    triggerAutosave(undefined, [{ questionId: qId, isFlagged: nextFlagged }]);
  };

  const allowBack = attempt?.quizSettings?.allowBackNavigation !== false;

  const goToQuestion = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    if (!allowBack && nextIdx < currentIdx) return;
    setCurrentIdx(nextIdx);
    triggerAutosave(undefined, undefined, nextIdx);
  };

  const stats = useMemo(() => {
    const answeredCount = questions.filter((q) =>
      isQuestionAnswered(q, answers[q.id])
    ).length;
    const unansweredCount = questions.length - answeredCount;
    const flaggedCount = flaggedIds.size;
    return { answeredCount, unansweredCount, flaggedCount };
  }, [questions, answers, flaggedIds]);

  const progressPct =
    questions.length > 0
      ? Math.round((stats.answeredCount / questions.length) * 100)
      : 0;

  return (
    <MainLayout role={role} username={username}>
      <div className="page-container">
        {loading ? (
          <LoadingSpinner message="Preparing your quiz attempt..." />
        ) : error && !attempt ? (
          <Card title="Unable to Open Attempt">
            <div className="alert alert-error" style={{ marginBottom: 16 }}>
              {error}
            </div>
            <Button variant="secondary" onClick={() => navigate(-1)}>
              Go Back
            </Button>
          </Card>
        ) : attempt ? (
          <div className="quiz-attempt-shell">
            {/* Top sticky header bar */}
            <div className="attempt-header-bar">
              <div>
                <div className="attempt-title-row">
                  <h1 className="page-title" style={{ margin: 0 }}>
                    {attempt.quizSettings?.title}
                  </h1>
                  {attempt.isPreview && (
                    <span className="badge badge-warning">Doctor Preview</span>
                  )}
                </div>
                <p className="attempt-subtitle">
                  Attempt #{attempt.attemptNumber} · {questions.length} Questions ·{" "}
                  {attempt.maxScore} Marks
                </p>
              </div>

              <div className="attempt-header-controls">
                <div
                  className={`attempt-timer ${
                    remainingSeconds <= 120 ? "timer-urgent" : ""
                  }`}
                >
                  <AppIcon name="clock" size={16} />
                  <span>{formatClock(remainingSeconds)}</span>
                </div>

                <span className="attempt-save-pill">
                  {saveStatus === "saving"
                    ? "Saving..."
                    : saveStatus === "saved"
                      ? "All changes saved"
                      : "Autosave active"}
                </span>

                {allowBack && (
                  <div className="layout-toggle-group">
                    <button
                      type="button"
                      className={`layout-toggle-btn ${layoutMode === "single" ? "active" : ""}`}
                      onClick={() => setLayoutMode("single")}
                    >
                      One per page
                    </button>
                    <button
                      type="button"
                      className={`layout-toggle-btn ${layoutMode === "all" ? "active" : ""}`}
                      onClick={() => setLayoutMode("all")}
                    >
                      All questions
                    </button>
                  </div>
                )}
              </div>
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            {attempt.quizSettings?.instructions && (
              <div className="attempt-instructions-banner">
                <strong>Instructions:</strong> {attempt.quizSettings.instructions}
              </div>
            )}

            {/* Progress bar */}
            <div className="attempt-progress-wrap">
              <div className="attempt-progress-meta">
                <span>
                  Progress: {stats.answeredCount} of {questions.length} answered (
                  {progressPct}%)
                </span>
                {stats.flaggedCount > 0 && (
                  <span>{stats.flaggedCount} flagged for review</span>
                )}
              </div>
              <div className="attempt-progress-track">
                <div
                  className="attempt-progress-fill"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="attempt-workspace-grid">
              {/* Main question stage */}
              <div className="attempt-main-stage">
                {(layoutMode === "single"
                  ? [questions[currentIdx]].filter(Boolean)
                  : questions
                ).map((q, localIdx) => {
                  const realIdx = layoutMode === "single" ? currentIdx : localIdx;
                  const isFlagged = flaggedIds.has(q.id);
                  return (
                    <Card
                      key={q.id}
                      title={
                        q.title
                          ? `Question ${realIdx + 1}: ${q.title}`
                          : `Question ${realIdx + 1}`
                      }
                      subtitle={`${q.marks} ${q.marks === 1 ? "mark" : "marks"}`}
                      actions={
                        <Button
                          variant={isFlagged ? "primary" : "secondary"}
                          size="sm"
                          onClick={() => handleToggleFlag(q.id)}
                        >
                          <AppIcon name="flag" size={14} />
                          {isFlagged ? "Flagged" : "Flag"}
                        </Button>
                      }
                    >
                      <QuestionRenderer
                        question={q}
                        answer={answers[q.id]}
                        onChange={(val) => handleAnswerChange(q.id, val)}
                      />
                    </Card>
                  );
                })}

                <div className="attempt-stage-footer">
                  {layoutMode === "single" ? (
                    <div className="attempt-nav-buttons">
                      <Button
                        variant="secondary"
                        disabled={!allowBack || currentIdx === 0}
                        onClick={() => goToQuestion(currentIdx - 1)}
                      >
                        ← Previous
                      </Button>
                      {currentIdx < questions.length - 1 ? (
                        <Button
                          variant="primary"
                          onClick={() => goToQuestion(currentIdx + 1)}
                        >
                          Next Question →
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          onClick={() => setConfirmOpen(true)}
                        >
                          Finish &amp; Submit Quiz
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="attempt-nav-buttons">
                      <Button
                        variant="secondary"
                        onClick={() =>
                          triggerAutosave(Object.values(answersRef.current))
                        }
                      >
                        Save Progress
                      </Button>
                      <Button
                        variant="primary"
                        onClick={() => setConfirmOpen(true)}
                      >
                        Finish &amp; Submit Quiz
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Navigation Panel */}
              <aside className="attempt-nav-panel">
                <Card title="Quiz Navigation" subtitle="Jump to question">
                  <div className="nav-grid">
                    {questions.map((q, idx) => {
                      const answered = isQuestionAnswered(q, answers[q.id]);
                      const flagged = flaggedIds.has(q.id);
                      const isCurrent =
                        layoutMode === "single" && idx === currentIdx;
                      const lockedBack = !allowBack && idx < currentIdx;

                      return (
                        <button
                          key={q.id}
                          type="button"
                          disabled={lockedBack}
                          onClick={() => {
                            if (layoutMode === "all") setLayoutMode("single");
                            goToQuestion(idx);
                          }}
                          className={[
                            "nav-tile",
                            answered ? "answered" : "unanswered",
                            flagged ? "flagged" : "",
                            isCurrent ? "current" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          title={`Question ${idx + 1}${flagged ? " (Flagged)" : ""}`}
                        >
                          <span>{idx + 1}</span>
                          {flagged && <span className="nav-flag-dot" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="nav-legend">
                    <div className="legend-item">
                      <span className="legend-dot answered" /> Answered (
                      {stats.answeredCount})
                    </div>
                    <div className="legend-item">
                      <span className="legend-dot unanswered" /> Unanswered (
                      {stats.unansweredCount})
                    </div>
                    <div className="legend-item">
                      <span className="legend-dot flagged" /> Flagged (
                      {stats.flaggedCount})
                    </div>
                  </div>

                  {!allowBack && (
                    <p className="nav-sequential-note">
                      Sequential mode: backward navigation is disabled by your
                      instructor.
                    </p>
                  )}

                  <Button
                    variant="primary"
                    className="nav-submit-btn"
                    onClick={() => setConfirmOpen(true)}
                  >
                    Submit Attempt
                  </Button>
                </Card>
              </aside>
            </div>

            <Modal
              title="Confirm Quiz Submission"
              isOpen={confirmOpen}
              onClose={() => setConfirmOpen(false)}
            >
              <div className="submit-confirm-body">
                <p>
                  Once submitted, you cannot change your answers for this
                  attempt.
                </p>
                <div className="submit-summary-grid">
                  <div className="summary-stat">
                    <strong>{stats.answeredCount}</strong>
                    <span>Answered</span>
                  </div>
                  <div className="summary-stat">
                    <strong>{stats.unansweredCount}</strong>
                    <span>Unanswered</span>
                  </div>
                  <div className="summary-stat">
                    <strong>{stats.flaggedCount}</strong>
                    <span>Flagged</span>
                  </div>
                </div>
                {stats.unansweredCount > 0 && (
                  <div className="alert alert-warning">
                    You still have {stats.unansweredCount} unanswered question(s).
                  </div>
                )}
                <div className="form-actions">
                  <Button
                    variant="secondary"
                    onClick={() => setConfirmOpen(false)}
                  >
                    Return to Attempt
                  </Button>
                  <Button
                    variant="primary"
                    disabled={submitting}
                    onClick={performFinalSubmit}
                  >
                    {submitting ? "Submitting..." : "Confirm & Submit"}
                  </Button>
                </div>
              </div>
            </Modal>
          </div>
        ) : null}
      </div>
    </MainLayout>
  );
}
