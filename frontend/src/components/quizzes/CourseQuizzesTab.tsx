import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Card from "../layout/common/Card";
import Button from "../layout/common/Button";
import LoadingSpinner from "../layout/common/LoadingSpinner";
import { AppIcon } from "../layout/common/AppIcon";
import {
  deleteQuiz,
  getCourseQuizGrades,
  getCourseQuizzes,
  startQuizAttempt,
  startQuizPreview,
  updateQuizStatus,
} from "../../services/quizService";
import { QuizBuilderModal } from "./QuizBuilderModal";
import { QuestionBankPanel } from "./QuestionBankPanel";
import { QuizReportsView } from "./QuizReportsView";
import type { Quiz, QuizStatus } from "../../types/quiz";
import "./CourseQuizzesTab.css";

interface CourseQuizzesTabProps {
  courseId: number;
  canManage: boolean;
}

type DoctorSubView = "quizzes" | "bank" | "gradebook";
type StudentSubView = "quizzes" | "grades";

interface StaffGradebook {
  quizzes: Array<{ id: number; title: string; totalMarks: number }>;
  rows: Array<{
    student: {
      id: number;
      fullName: string;
      email: string;
      studentNumber: string | null;
    };
    quizScores: Record<number, number | null>;
    earnedTotal: number;
    possibleTotal: number;
    averagePercentage: number | null;
  }>;
}

interface StudentGradesData {
  items: Array<{
    quizId: number;
    quizTitle: string;
    totalMarks: number;
    passingGrade: number | null;
    gradingMethod: string;
    attemptsTaken: number;
    finalScore: number | null;
    percentage: number | null;
  }>;
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.message || fallback;
  }
  return err instanceof Error ? err.message : fallback;
}

export function CourseQuizzesTab({
  courseId,
  canManage,
}: CourseQuizzesTabProps) {
  const navigate = useNavigate();

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [doctorView, setDoctorView] = useState<DoctorSubView>("quizzes");
  const [studentView, setStudentView] = useState<StudentSubView>("quizzes");

  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [reportQuiz, setReportQuiz] = useState<Quiz | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [startingQuizId, setStartingQuizId] = useState<number | null>(null);

  const [staffGradebook, setStaffGradebook] = useState<StaffGradebook | null>(
    null
  );
  const [studentGrades, setStudentGrades] = useState<StudentGradesData | null>(
    null
  );
  const [gradesLoading, setGradesLoading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCourseQuizzes(courseId);
      setQuizzes(data);
      setNowMs(Date.now());
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load quizzes."));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadQuizzes();
    });
    return () => {
      cancelled = true;
    };
  }, [loadQuizzes]);

  useEffect(() => {
    let cancelled = false;
    if (canManage && doctorView === "gradebook") {
      Promise.resolve().then(() => {
        if (!cancelled) setGradesLoading(true);
      });
      getCourseQuizGrades(courseId)
        .then((data) => {
          if (!cancelled) setStaffGradebook(data as StaffGradebook);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setGradesLoading(false);
        });
    } else if (!canManage && studentView === "grades") {
      Promise.resolve().then(() => {
        if (!cancelled) setGradesLoading(true);
      });
      getCourseQuizGrades(courseId)
        .then((data) => {
          if (!cancelled) setStudentGrades(data as StudentGradesData);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setGradesLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [canManage, doctorView, studentView, courseId]);

  const handleStatusChange = async (quizId: number, status: QuizStatus) => {
    setFeedback(null);
    try {
      const updated = await updateQuizStatus(quizId, status);
      setQuizzes((prev) => prev.map((q) => (q.id === quizId ? updated : q)));
      setFeedback({
        type: "success",
        text: `Quiz "${updated.title}" marked as ${status}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getErrorMessage(err, "Failed to update quiz status."),
      });
    }
  };

  const handleDeleteQuiz = async (quizId: number) => {
    setFeedback(null);
    try {
      await deleteQuiz(quizId);
      setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
      setConfirmDeleteId(null);
      setFeedback({ type: "success", text: "Quiz deleted." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getErrorMessage(err, "Failed to delete quiz."),
      });
    }
  };

  const handlePreviewQuiz = async (quizId: number) => {
    setStartingQuizId(quizId);
    try {
      const attempt = await startQuizPreview(quizId);
      navigate(`/attempts/${attempt.attemptId}`);
    } catch (err) {
      setFeedback({
        type: "error",
        text: getErrorMessage(err, "Unable to preview quiz."),
      });
    } finally {
      setStartingQuizId(null);
    }
  };

  const handleStartOrResume = async (quiz: Quiz) => {
    if (quiz.activeAttemptId) {
      navigate(`/attempts/${quiz.activeAttemptId}`);
      return;
    }
    setStartingQuizId(quiz.id);
    setFeedback(null);
    try {
      const attempt = await startQuizAttempt(quiz.id);
      navigate(`/attempts/${attempt.attemptId}`);
    } catch (err) {
      setFeedback({
        type: "error",
        text: getErrorMessage(err, "Unable to start quiz attempt."),
      });
    } finally {
      setStartingQuizId(null);
    }
  };

  if (canManage && reportQuiz) {
    return (
      <QuizReportsView
        quizId={reportQuiz.id}
        quizTitle={reportQuiz.title}
        onBack={() => {
          setReportQuiz(null);
          loadQuizzes();
        }}
      />
    );
  }

  return (
    <div className="quizzes-tab">
      {feedback && (
        <div className={`alert alert-${feedback.type}`}>{feedback.text}</div>
      )}

      {/* Sub-navigation bar */}
      <div className="quizzes-subnav">
        {canManage ? (
          <div className="quizzes-subnav-pills">
            <button
              type="button"
              className={`qbank-cat-pill ${doctorView === "quizzes" ? "active" : ""}`}
              onClick={() => setDoctorView("quizzes")}
            >
              Course Quizzes ({quizzes.length})
            </button>
            <button
              type="button"
              className={`qbank-cat-pill ${doctorView === "bank" ? "active" : ""}`}
              onClick={() => setDoctorView("bank")}
            >
              Question Bank
            </button>
            <button
              type="button"
              className={`qbank-cat-pill ${doctorView === "gradebook" ? "active" : ""}`}
              onClick={() => setDoctorView("gradebook")}
            >
              Quiz Gradebook
            </button>
          </div>
        ) : (
          <div className="quizzes-subnav-pills">
            <button
              type="button"
              className={`qbank-cat-pill ${studentView === "quizzes" ? "active" : ""}`}
              onClick={() => setStudentView("quizzes")}
            >
              Available Quizzes ({quizzes.length})
            </button>
            <button
              type="button"
              className={`qbank-cat-pill ${studentView === "grades" ? "active" : ""}`}
              onClick={() => setStudentView("grades")}
            >
              My Quiz Grades
            </button>
          </div>
        )}
      </div>

      {/* Doctor Question Bank */}
      {canManage && doctorView === "bank" && (
        <QuestionBankPanel courseId={courseId} />
      )}

      {/* Doctor Gradebook */}
      {canManage && doctorView === "gradebook" && (
        <Card
          title="Course Quiz Gradebook"
          subtitle="Aggregated student grades using each quiz's configured grading policy"
        >
          {gradesLoading ? (
            <LoadingSpinner message="Loading gradebook..." />
          ) : !staffGradebook || staffGradebook.rows.length === 0 ? (
            <div className="empty-state">
              <p>No enrolled students or published quizzes yet.</p>
            </div>
          ) : (
            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    {staffGradebook.quizzes.map((q) => (
                      <th key={q.id}>
                        {q.title} ({q.totalMarks})
                      </th>
                    ))}
                    <th>Total</th>
                    <th>Average %</th>
                  </tr>
                </thead>
                <tbody>
                  {staffGradebook.rows.map((row) => (
                    <tr key={row.student.id}>
                      <td>
                        <strong>{row.student.fullName}</strong>
                        <div className="table-subtext">
                          {row.student.studentNumber || row.student.email}
                        </div>
                      </td>
                      {staffGradebook.quizzes.map((q) => (
                        <td key={q.id}>
                          {row.quizScores[q.id] !== null &&
                          row.quizScores[q.id] !== undefined
                            ? row.quizScores[q.id]
                            : "—"}
                        </td>
                      ))}
                      <td>
                        <strong>
                          {row.earnedTotal} / {row.possibleTotal}
                        </strong>
                      </td>
                      <td>
                        {row.averagePercentage !== null
                          ? `${row.averagePercentage}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Student Grades Overview */}
      {!canManage && studentView === "grades" && (
        <Card
          title="My Quiz Grades"
          subtitle="Summary of your finalized quiz scores in this course"
        >
          {gradesLoading ? (
            <LoadingSpinner message="Loading quiz grades..." />
          ) : !studentGrades || studentGrades.items.length === 0 ? (
            <div className="empty-state">
              <p>No quizzes published for this course yet.</p>
            </div>
          ) : (
            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Quiz</th>
                    <th>Attempts Taken</th>
                    <th>Policy</th>
                    <th>Final Score</th>
                    <th>Percentage</th>
                  </tr>
                </thead>
                <tbody>
                  {studentGrades.items.map((item) => (
                    <tr key={item.quizId}>
                      <td>
                        <strong>{item.quizTitle}</strong>
                      </td>
                      <td>{item.attemptsTaken}</td>
                      <td>{item.gradingMethod}</td>
                      <td>
                        {item.finalScore !== null
                          ? `${item.finalScore} / ${item.totalMarks}`
                          : "Pending"}
                      </td>
                      <td>
                        {item.percentage !== null ? `${item.percentage}%` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Quizzes List (Doctor or Student) */}
      {((canManage && doctorView === "quizzes") ||
        (!canManage && studentView === "quizzes")) && (
        <Card
          title="Course Quizzes & Assessments"
          subtitle={
            canManage
              ? "Build quizzes from the Question Bank, preview, grade essays, and analyze results."
              : "Review quiz instructions, availability, attempt limits, and start assessments."
          }
          actions={
            canManage ? (
              <Button
                variant="primary"
                onClick={() => {
                  setEditingQuiz(null);
                  setBuilderOpen(true);
                }}
              >
                <AppIcon name="plus" size={15} /> Create Quiz
              </Button>
            ) : undefined
          }
        >
          {loading ? (
            <LoadingSpinner message="Loading quizzes..." />
          ) : error ? (
            <div className="alert alert-error">{error}</div>
          ) : quizzes.length === 0 ? (
            <div className="empty-state">
              <p>
                {canManage
                  ? "No quizzes created yet. Click Create Quiz to get started."
                  : "No quizzes have been published for this course yet."}
              </p>
            </div>
          ) : (
            <div className="quiz-list">
              {quizzes.map((quiz) => {
                const now = nowMs;
                const opensAt = new Date(quiz.startDate).getTime();
                const closesAt = new Date(quiz.endDate).getTime();
                const inWindow =
                  quiz.status === "PUBLISHED" &&
                  now >= opensAt &&
                  now <= closesAt;
                const canStartOrResume =
                  Boolean(quiz.activeAttemptId) ||
                  (inWindow &&
                    (quiz.attemptsRemaining === null ||
                      quiz.attemptsRemaining === undefined ||
                      quiz.attemptsRemaining > 0));

                const qCount =
                  quiz.questionCount ?? quiz.questions?.length ?? 0;

                return (
                  <div key={quiz.id} className="quiz-item">
                    <div className="quiz-item-main">
                      <div className="quiz-item-badges">
                        <span
                          className={`badge ${
                            quiz.status === "PUBLISHED"
                              ? "badge-success"
                              : quiz.status === "CLOSED"
                                ? "badge-danger"
                                : "badge-warning"
                          }`}
                        >
                          {quiz.status}
                        </span>
                        <span className="badge badge-code">
                          {quiz.durationMinutes} min
                        </span>
                        <span className="badge badge-neutral">
                          {qCount} {qCount === 1 ? "question" : "questions"} ·{" "}
                          {quiz.totalMarks} marks
                        </span>
                        <span className="badge badge-neutral">
                          {quiz.maxAttempts === 0
                            ? "Unlimited attempts"
                            : `${quiz.maxAttempts} max attempt(s)`}
                        </span>
                        <span className="badge badge-neutral">
                          Policy: {quiz.gradingMethod}
                        </span>
                        {canManage && quiz.attemptCount !== undefined && (
                          <span className="badge badge-neutral">
                            {quiz.attemptCount} student attempt(s)
                          </span>
                        )}
                      </div>

                      <h4 className="quiz-item-title">{quiz.title}</h4>
                      {quiz.description && (
                        <p className="quiz-item-desc">{quiz.description}</p>
                      )}
                      {quiz.instructions && (
                        <p className="quiz-item-instructions">
                          Instructions: {quiz.instructions}
                        </p>
                      )}
                      <div className="quiz-item-dates">
                        Opens: {new Date(quiz.startDate).toLocaleString()} ·
                        Closes: {new Date(quiz.endDate).toLocaleString()}
                      </div>

                      {/* Student attempt history */}
                      {!canManage && quiz.attempts && quiz.attempts.length > 0 && (
                        <div className="student-attempts-strip">
                          {quiz.attempts.map((att) => (
                            <div key={att.id} className="student-attempt-chip">
                              <span>
                                Attempt #{att.attemptNumber}:{" "}
                                <strong>
                                  {att.status === "IN_PROGRESS"
                                    ? "In Progress"
                                    : att.score !== null
                                      ? `${att.score}/${att.maxScore} (${att.percentage ?? 0}%)`
                                      : att.status}
                                </strong>
                              </span>
                              {att.canViewReview && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() =>
                                    navigate(`/attempts/${att.id}/review`)
                                  }
                                >
                                  Review
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="quiz-item-actions">
                      {canManage ? (
                        <div className="doctor-quiz-actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setEditingQuiz(quiz);
                              setBuilderOpen(true);
                            }}
                          >
                            <AppIcon name="edit" size={14} /> Edit
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={startingQuizId === quiz.id}
                            onClick={() => handlePreviewQuiz(quiz.id)}
                          >
                            <AppIcon name="eye" size={14} /> Preview
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setReportQuiz(quiz)}
                          >
                            <AppIcon name="chart" size={14} /> Reports &amp; Grading
                          </Button>
                          {quiz.status === "DRAFT" && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() =>
                                handleStatusChange(quiz.id, "PUBLISHED")
                              }
                            >
                              Publish
                            </Button>
                          )}
                          {quiz.status === "PUBLISHED" && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                handleStatusChange(quiz.id, "CLOSED")
                              }
                            >
                              Close
                            </Button>
                          )}
                          {quiz.status === "CLOSED" && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                handleStatusChange(quiz.id, "PUBLISHED")
                              }
                            >
                              Reopen
                            </Button>
                          )}
                          {confirmDeleteId === quiz.id ? (
                            <>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => handleDeleteQuiz(quiz.id)}
                              >
                                Confirm Delete
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => setConfirmDeleteId(quiz.id)}
                            >
                              <AppIcon name="trash" size={14} />
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div className="student-quiz-actions">
                          {quiz.aggregatedScore !== null &&
                            quiz.aggregatedScore !== undefined && (
                              <span className="badge badge-success">
                                Grade: {quiz.aggregatedScore} / {quiz.totalMarks}
                              </span>
                            )}
                          {canStartOrResume ? (
                            <Button
                              variant="primary"
                              disabled={startingQuizId === quiz.id}
                              onClick={() => handleStartOrResume(quiz)}
                            >
                              {startingQuizId === quiz.id
                                ? "Starting..."
                                : quiz.activeAttemptId
                                  ? "Resume Attempt"
                                  : (quiz.completedAttemptsCount ?? 0) > 0
                                    ? "Retake Quiz"
                                    : "Start Quiz"}
                            </Button>
                          ) : (
                            <span className="badge badge-neutral">
                              {now < opensAt
                                ? "Not Open Yet"
                                : now > closesAt || quiz.status === "CLOSED"
                                  ? "Closed"
                                  : "Attempts Exhausted"}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {canManage && (
        <QuizBuilderModal
          courseId={courseId}
          isOpen={builderOpen}
          editingQuiz={editingQuiz}
          onClose={() => {
            setBuilderOpen(false);
            setEditingQuiz(null);
          }}
          onSaved={(savedQuiz, isNew) => {
            setQuizzes((prev) =>
              isNew
                ? [savedQuiz, ...prev]
                : prev.map((q) => (q.id === savedQuiz.id ? savedQuiz : q))
            );
          }}
        />
      )}
    </div>
  );
}
