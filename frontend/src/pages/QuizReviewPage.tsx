import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import Button from "../components/layout/common/Button";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { AppIcon } from "../components/layout/common/AppIcon";
import { QuestionAttachmentPreview } from "../components/quizzes/QuestionAttachmentPreview";
import { useAuth } from "../context/AuthContext";
import { getAttemptReview } from "../services/quizService";
import type { AttemptReview, AttemptReviewQuestion } from "../types/quiz";
import "./QuizReviewPage.css";

function formatTimeTaken(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

function renderAnswerDetails(
  q: AttemptReviewQuestion,
  canShowAnswers: boolean,
  canShowFeedback: boolean
) {
  const ans = q.studentAnswer;

  if (
    q.questionType === "MCQ_SINGLE" ||
    q.questionType === "TRUE_FALSE" ||
    q.questionType === "MCQ_MULTI"
  ) {
    const selectedIds = new Set<number>(
      q.questionType === "MCQ_MULTI"
        ? ans?.answerJson?.selectedOptionIds || []
        : ans?.selectedOptionId
          ? [ans.selectedOptionId]
          : []
    );

    return (
      <div className="review-options-list">
        {q.options.map((opt) => {
          const isChosen = selectedIds.has(opt.id);
          const isCorrect = canShowAnswers && opt.isCorrect === true;
          const isWrongChosen = canShowAnswers && isChosen && opt.isCorrect === false;

          return (
            <div
              key={opt.id}
              className={[
                "review-option-row",
                isChosen ? "chosen" : "",
                isCorrect ? "correct" : "",
                isWrongChosen ? "wrong" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div className="review-option-main">
                <span>
                  {isChosen ? "✓ Your choice: " : ""}
                  {opt.optionText}
                </span>
                {isCorrect && (
                  <span className="badge badge-success">Correct</span>
                )}
              </div>
              {canShowFeedback && opt.feedback && (
                <div className="review-option-feedback">{opt.feedback}</div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (q.questionType === "MATCHING") {
    const matches = ans?.answerJson?.matches || {};
    return (
      <div className="review-options-list">
        {q.options.map((opt) => {
          const chosen = matches[String(opt.id)] || "—";
          const expected = canShowAnswers ? opt.matchText : null;
          const ok = expected ? chosen === expected : false;
          return (
            <div
              key={opt.id}
              className={`review-option-row ${
                canShowAnswers ? (ok ? "correct" : "wrong") : ""
              }`}
            >
              <div>
                <strong>{opt.optionText}</strong> → {chosen}
              </div>
              {expected && (
                <span className="review-expected">Expected: {expected}</span>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (q.questionType === "FILL_BLANK") {
    const blanks = ans?.answerJson?.blanks || [];
    const expectedBlanks = q.correctSummary?.blanks || [];
    return (
      <div className="review-options-list">
        {(blanks.length > 0 ? blanks : ["—"]).map((val, idx) => (
          <div key={idx} className="review-option-row">
            <span>
              <strong>Blank {idx + 1}:</strong> {val || <em>Unanswered</em>}
            </span>
            {canShowAnswers && expectedBlanks[idx] && (
              <span className="review-expected">
                Accepted: {expectedBlanks[idx].acceptedAnswers.join(" / ")}
              </span>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="review-text-box">
      <div>
        <strong>Your Answer:</strong>{" "}
        {ans?.answerText ? ans.answerText : <em>Unanswered</em>}
      </div>
      {canShowAnswers && q.correctSummary?.acceptedAnswers && (
        <div className="review-expected" style={{ marginTop: 6 }}>
          Accepted: {q.correctSummary.acceptedAnswers.join(" / ")}
        </div>
      )}
      {canShowAnswers && q.correctSummary?.correctValue !== undefined && (
        <div className="review-expected" style={{ marginTop: 6 }}>
          Correct Value: {q.correctSummary.correctValue} (±
          {q.correctSummary.tolerance ?? 0}
          {q.correctSummary.unit ? ` ${q.correctSummary.unit}` : ""})
        </div>
      )}
    </div>
  );
}

export default function QuizReviewPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const parsedAttemptId = Number(attemptId);
  const navigate = useNavigate();
  const { user } = useAuth();

  const role =
    user?.role === "DOCTOR" || user?.role === "ADMIN" ? user.role : "STUDENT";
  const username = user?.fullName || "User";

  const [review, setReview] = useState<AttemptReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

    getAttemptReview(parsedAttemptId)
      .then((data) => {
        if (!cancelled) setReview(data);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = axios.isAxiosError(err)
          ? err.response?.data?.message || "Failed to load quiz review."
          : "Failed to load quiz review.";
        setError(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [parsedAttemptId]);

  return (
    <MainLayout role={role} username={username}>
      <div className="page-container">
        {loading ? (
          <LoadingSpinner message="Loading quiz results..." />
        ) : error || !review ? (
          <Card title="Review Unavailable">
            <div className="alert alert-error" style={{ marginBottom: 14 }}>
              {error || "Attempt review not found."}
            </div>
            <Button variant="secondary" onClick={() => navigate(-1)}>
              Back
            </Button>
          </Card>
        ) : (
          <div className="quiz-review-shell">
            <div className="review-top-row">
              <Link
                to={`/courses/${review.courseId}`}
                className="back-breadcrumb-link"
              >
                <AppIcon name="arrow-left" size={15} />
                Back to Course Quizzes
              </Link>
              {review.isPreview && (
                <span className="badge badge-warning">Doctor Preview Attempt</span>
              )}
            </div>

            <Card
              title={`${review.quizTitle} — Attempt #${review.attemptNumber} Summary`}
              subtitle={
                review.submittedAt
                  ? `Submitted on ${new Date(review.submittedAt).toLocaleString()}`
                  : undefined
              }
            >
              <div className="review-kpi-grid">
                <div className="review-kpi-box">
                  <span className="metric-label">Status</span>
                  <strong className="review-kpi-val">{review.status}</strong>
                </div>
                <div className="review-kpi-box">
                  <span className="metric-label">Score</span>
                  <strong className="review-kpi-val">
                    {review.visibility.canShowScore && review.score !== null
                      ? `${review.score} / ${review.maxScore} (${review.percentage ?? 0}%)`
                      : "Pending Release"}
                  </strong>
                </div>
                <div className="review-kpi-box">
                  <span className="metric-label">Time Taken</span>
                  <strong className="review-kpi-val">
                    {formatTimeTaken(review.timeTakenSeconds)}
                  </strong>
                </div>
                {review.passed !== null && (
                  <div className="review-kpi-box">
                    <span className="metric-label">Outcome</span>
                    <strong
                      className={`review-kpi-val ${
                        review.passed ? "text-pass" : "text-fail"
                      }`}
                    >
                      {review.passed ? "Passed" : "Did Not Pass"}
                    </strong>
                  </div>
                )}
              </div>

              {review.status === "PENDING_GRADING" && (
                <div className="alert alert-warning" style={{ marginTop: 14 }}>
                  This attempt includes essay question(s) awaiting manual
                  instructor grading. Your final score will update once graded.
                </div>
              )}

              {!review.visibility.canShowAnswers && (
                <div className="alert alert-info" style={{ marginTop: 14 }}>
                  Correct answers are currently hidden according to the
                  instructor&apos;s review settings.
                </div>
              )}
            </Card>

            <div className="review-questions-list">
              {review.questions.map((q, idx) => (
                <Card
                  key={q.questionId}
                  title={`Question ${idx + 1}${q.title ? `: ${q.title}` : ""}`}
                  subtitle={`${q.questionType} · Max ${q.marks} marks`}
                  actions={
                    review.visibility.canShowScore &&
                    q.studentAnswer?.awardedMarks !== undefined ? (
                      <span
                        className={`badge ${
                          q.studentAnswer.isCorrect === true
                            ? "badge-success"
                            : q.studentAnswer.isCorrect === null
                              ? "badge-warning"
                              : q.studentAnswer.awardedMarks > 0
                                ? "badge-code"
                                : "badge-danger"
                        }`}
                      >
                        {q.studentAnswer.awardedMarks} / {q.marks} pts
                      </span>
                    ) : undefined
                  }
                >
                  <p className="taker-question-prompt">{q.questionText}</p>
                  <QuestionAttachmentPreview
                    questionId={q.questionId}
                    attachmentUrl={q.attachmentUrl}
                    attachmentName={q.attachmentName}
                  />

                  <div style={{ marginTop: 12 }}>
                    {renderAnswerDetails(
                      q,
                      review.visibility.canShowAnswers,
                      review.visibility.canShowFeedback
                    )}
                  </div>

                  {review.visibility.canShowFeedback &&
                    q.studentAnswer?.graderFeedback && (
                      <div className="review-feedback-box">
                        <strong>Instructor Comment:</strong>{" "}
                        {q.studentAnswer.graderFeedback}
                      </div>
                    )}

                  {review.visibility.canShowFeedback && q.generalFeedback && (
                    <div className="review-feedback-box">
                      <strong>Explanation:</strong> {q.generalFeedback}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
