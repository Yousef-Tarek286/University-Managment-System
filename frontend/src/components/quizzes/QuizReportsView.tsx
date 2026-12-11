import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import Card from "../layout/common/Card";
import Button from "../layout/common/Button";
import LoadingSpinner from "../layout/common/LoadingSpinner";
import { AppIcon } from "../layout/common/AppIcon";
import {
  downloadQuizResultsCsv,
  getQuizAnalytics,
  getQuizAttemptsReport,
  regradeQuizAttempts,
  releaseQuizResults,
} from "../../services/quizService";
import { AttemptGradingModal } from "./AttemptGradingModal";
import type { QuizAnalytics, QuizReportAttemptRow } from "../../types/quiz";

interface QuizReportsViewProps {
  quizId: number;
  quizTitle: string;
  onBack: () => void;
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export function QuizReportsView({
  quizId,
  quizTitle,
  onBack,
}: QuizReportsViewProps) {
  const [analytics, setAnalytics] = useState<QuizAnalytics | null>(null);
  const [attempts, setAttempts] = useState<QuizReportAttemptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [studentFilter, setStudentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [regrading, setRegrading] = useState(false);
  const [gradingAttemptId, setGradingAttemptId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, attemptsRes] = await Promise.all([
        getQuizAnalytics(quizId),
        getQuizAttemptsReport(quizId, {
          student: studentFilter.trim() || undefined,
          status: statusFilter,
          page,
          limit: 15,
        }),
      ]);
      setAnalytics(analyticsRes);
      setAttempts(attemptsRes.items);
      setTotalPages(attemptsRes.pagination.totalPages);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to load quiz reports."
        : "Failed to load quiz reports.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [quizId, studentFilter, statusFilter, page]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadData();
    });
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  const handleRegrade = async () => {
    setRegrading(true);
    setError(null);
    try {
      const res = await regradeQuizAttempts(quizId);
      setFeedback(`Regraded ${res.regradedCount} attempt(s).`);
      await loadData();
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to regrade attempts."
        : "Failed to regrade attempts.";
      setError(msg);
    } finally {
      setRegrading(false);
    }
  };

  const handleReleaseAll = async () => {
    setError(null);
    try {
      await releaseQuizResults(quizId, true);
      setFeedback("All quiz results released to students.");
      await loadData();
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to release results."
        : "Failed to release results.";
      setError(msg);
    }
  };

  const handleExportCsv = async () => {
    try {
      await downloadQuizResultsCsv(quizId);
    } catch {
      setError("Failed to export CSV.");
    }
  };

  return (
    <div className="quiz-reports-view">
      <div className="reports-topbar">
        <Button variant="secondary" size="sm" onClick={onBack}>
          <AppIcon name="arrow-left" size={14} /> Back to Quizzes
        </Button>

        <div className="reports-actions">
          <Button
            variant="secondary"
            size="sm"
            disabled={regrading}
            onClick={handleRegrade}
          >
            {regrading ? "Regrading..." : "Regrade Objective Questions"}
          </Button>
          <Button variant="secondary" size="sm" onClick={handleReleaseAll}>
            Release All Results
          </Button>
          <Button variant="primary" size="sm" onClick={handleExportCsv}>
            <AppIcon name="download" size={14} /> Export CSV
          </Button>
        </div>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {analytics && (
        <div className="reports-kpi-grid">
          <div className="metric-card">
            <span className="metric-label">Completed Attempts</span>
            <span className="metric-value accent-navy">
              {analytics.summary.completedAttempts}
            </span>
            <p className="metric-note">
              {analytics.summary.uniqueStudents} unique student(s)
            </p>
          </div>
          <div className="metric-card">
            <span className="metric-label">Average Score</span>
            <span className="metric-value accent-success">
              {analytics.summary.avgScore} / {analytics.quiz.totalMarks}
            </span>
            <p className="metric-note">
              {analytics.summary.avgPercentage}% mean percentage
            </p>
          </div>
          <div className="metric-card">
            <span className="metric-label">Pending Manual Grading</span>
            <span className="metric-value accent-brass">
              {analytics.summary.pendingGradingAttempts}
            </span>
            <p className="metric-note">
              Avg time: {formatDuration(analytics.summary.avgTimeSeconds)}
            </p>
          </div>
        </div>
      )}

      <Card
        title={`Student Attempts — ${quizTitle}`}
        subtitle="Filter attempts, grade essays, or inspect individual answers"
      >
        <div className="qbank-filters">
          <input
            className="form-control"
            placeholder="Filter by student name, number, or email..."
            value={studentFilter}
            onChange={(e) => {
              setStudentFilter(e.target.value);
              setPage(1);
            }}
          />
          <select
            className="form-control"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Statuses</option>
            <option value="GRADED">Graded</option>
            <option value="PENDING_GRADING">Pending Grading</option>
            <option value="EXPIRED">Expired / Auto-Submitted</option>
            <option value="IN_PROGRESS">In Progress</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading attempts..." />
        ) : attempts.length === 0 ? (
          <div className="empty-state">
            <p>No attempts recorded matching the filter.</p>
          </div>
        ) : (
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Attempt</th>
                  <th>Status</th>
                  <th>Answered</th>
                  <th>Score</th>
                  <th>Time Taken</th>
                  <th>Submitted</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <strong>{a.student.fullName}</strong>
                      <div className="table-subtext">
                        {a.student.studentNumber || a.student.email}
                      </div>
                    </td>
                    <td>#{a.attemptNumber}</td>
                    <td>
                      <span
                        className={`badge ${
                          a.status === "GRADED"
                            ? "badge-success"
                            : a.status === "PENDING_GRADING"
                              ? "badge-warning"
                              : "badge-neutral"
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td>
                      {a.answeredCount} / {a.totalQuestions}
                    </td>
                    <td>
                      {a.score !== null ? (
                        <strong>
                          {a.score} / {a.maxScore} ({a.percentage ?? 0}%)
                        </strong>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{formatDuration(a.timeTakenSeconds)}</td>
                    <td>
                      {a.submittedAt
                        ? new Date(a.submittedAt).toLocaleString()
                        : "In progress"}
                    </td>
                    <td>
                      {a.status !== "IN_PROGRESS" && (
                        <Button
                          variant={
                            a.status === "PENDING_GRADING"
                              ? "primary"
                              : "secondary"
                          }
                          size="sm"
                          onClick={() => setGradingAttemptId(a.id)}
                        >
                          {a.status === "PENDING_GRADING"
                            ? "Grade Essay"
                            : "Review / Grade"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="qbank-pagination">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <span>
              Page {page} of {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </Card>

      {analytics && analytics.questionAnalytics.length > 0 && (
        <Card
          title="Question-Level Performance"
          subtitle="Accuracy, average marks, and unanswered rate across completed attempts"
        >
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Type</th>
                  <th>Attempts</th>
                  <th>Correct Rate</th>
                  <th>Avg Marks</th>
                  <th>Unanswered</th>
                </tr>
              </thead>
              <tbody>
                {analytics.questionAnalytics.map((qa) => (
                  <tr key={qa.questionId}>
                    <td className="q-analytics-text">{qa.questionText}</td>
                    <td>
                      <span className="badge badge-code">{qa.questionType}</span>
                    </td>
                    <td>{qa.appearances}</td>
                    <td>{qa.correctRate}%</td>
                    <td>
                      {qa.averageMarks} / {qa.maxMarks}
                    </td>
                    <td>
                      {qa.unansweredCount} ({qa.unansweredRate}%)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <AttemptGradingModal
        attemptId={gradingAttemptId}
        isOpen={gradingAttemptId !== null}
        onClose={() => setGradingAttemptId(null)}
        onGraded={loadData}
      />
    </div>
  );
}
