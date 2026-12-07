import { useEffect, useState } from "react";
import axios from "axios";
import Card from "../layout/common/Card";
import Button from "../layout/common/Button";
import Modal from "../layout/common/Modal";
import LoadingSpinner from "../layout/common/LoadingSpinner";
import {
  createCourseQuiz,
  getCourseQuizzes,
  submitQuizAttempt,
} from "../../services/quizService";
import type {
  QuestionType,
  Quiz,
  QuizSubmitResult,
} from "../../types/quiz";
import "./CourseQuizzesTab.css";

interface CourseQuizzesTabProps {
  courseId: number;
  canManage: boolean;
}

interface DraftQuestion {
  questionText: string;
  questionType: QuestionType;
  marks: number;
  options: Array<{ optionText: string; isCorrect: boolean }>;
}

function createEmptyQuestion(): DraftQuestion {
  return {
    questionText: "",
    questionType: "MCQ",
    marks: 5,
    options: [
      { optionText: "", isCorrect: true },
      { optionText: "", isCorrect: false },
    ],
  };
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.message || fallback;
  }
  return err instanceof Error ? err.message : fallback;
}

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function CourseQuizzesTab({
  courseId,
  canManage,
}: CourseQuizzesTabProps) {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Doctor Quiz Builder state
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("15");
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    createEmptyQuestion(),
  ]);
  const [creating, setCreating] = useState(false);
  const [builderError, setBuilderError] = useState<string | null>(null);

  // Student Quiz Taker state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [attemptError, setAttemptError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<QuizSubmitResult | null>(
    null
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    getCourseQuizzes(courseId)
      .then((data) => {
        if (!cancelled) {
          setQuizzes(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Failed to load quizzes."));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [courseId]);

  useEffect(() => {
    if (!activeQuiz || submitResult || remainingSeconds <= 0) return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuiz, submitResult, remainingSeconds]);

  const handleQuestionChange = (
    idx: number,
    patch: Partial<DraftQuestion>
  ) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  };

  const handleTypeChange = (idx: number, nextType: QuestionType) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== idx) return q;
        if (nextType === "TRUE_FALSE") {
          return {
            ...q,
            questionType: "TRUE_FALSE",
            options: [
              { optionText: "True", isCorrect: true },
              { optionText: "False", isCorrect: false },
            ],
          };
        }
        return {
          ...q,
          questionType: "MCQ",
          options: [
            { optionText: "", isCorrect: true },
            { optionText: "", isCorrect: false },
          ],
        };
      })
    );
  };

  const handleOptionChange = (
    qIdx: number,
    oIdx: number,
    optionText: string
  ) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i !== qIdx
          ? q
          : {
              ...q,
              options: q.options.map((opt, j) =>
                j === oIdx ? { ...opt, optionText } : opt
              ),
            }
      )
    );
  };

  const handleMarkCorrect = (qIdx: number, oIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i !== qIdx
          ? q
          : {
              ...q,
              options: q.options.map((opt, j) => ({
                ...opt,
                isCorrect: j === oIdx,
              })),
            }
      )
    );
  };

  const handleAddOption = (qIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i !== qIdx
          ? q
          : {
              ...q,
              options: [...q.options, { optionText: "", isCorrect: false }],
            }
      )
    );
  };

  const handleCreateQuiz = async () => {
    setBuilderError(null);
    setCreating(true);
    try {
      const created = await createCourseQuiz(courseId, {
        title,
        description,
        durationMinutes: Number(durationMinutes),
        status: "PUBLISHED",
        questions,
      });
      setQuizzes((prev) => [created, ...prev]);
      setIsBuilderOpen(false);
      setTitle("");
      setDescription("");
      setDurationMinutes("15");
      setQuestions([createEmptyQuestion()]);
      setFeedback({
        type: "success",
        text: `Quiz "${created.title}" published.`,
      });
    } catch (err) {
      setBuilderError(getErrorMessage(err, "Failed to create quiz."));
    } finally {
      setCreating(false);
    }
  };

  const openQuizTaker = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setAnswers({});
    setAttemptError(null);
    setSubmitResult(null);
    setRemainingSeconds(quiz.durationMinutes * 60);
  };

  const handleSubmitAttempt = async () => {
    if (!activeQuiz) return;
    setAttemptError(null);
    setSubmitting(true);

    try {
      const payload = activeQuiz.questions.map((q) => ({
        questionId: q.id,
        selectedOptionId: answers[q.id] ?? null,
      }));
      const result = await submitQuizAttempt(activeQuiz.id, payload);
      setSubmitResult(result);
      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === activeQuiz.id
            ? {
                ...q,
                myAttempt: {
                  id: result.attemptId,
                  score: result.score,
                  status: "GRADED",
                  submittedAt: result.submittedAt,
                },
              }
            : q
        )
      );
    } catch (err) {
      setAttemptError(getErrorMessage(err, "Failed to submit quiz."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="quizzes-tab">
      {feedback && (
        <div
          className={`alert ${
            feedback.type === "success" ? "alert-success" : "alert-error"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <Card
        title="Course Quizzes"
        subtitle={
          canManage
            ? "Create and publish auto-graded quizzes for your enrolled students."
            : "Complete available quizzes within their scheduled window."
        }
        actions={
          canManage ? (
            <Button variant="primary" onClick={() => setIsBuilderOpen(true)}>
              Create Quiz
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
                ? "No quizzes created yet. Click Create Quiz to add one."
                : "No quizzes have been published for this course yet."}
            </p>
          </div>
        ) : (
          <div className="quiz-list">
            {quizzes.map((quiz) => (
              <article key={quiz.id} className="quiz-item">
                <div className="quiz-item-main">
                  <div className="quiz-item-badges">
                    <span
                      className={`badge badge-pill ${
                        quiz.status === "PUBLISHED"
                          ? "badge-success"
                          : "badge-neutral"
                      }`}
                    >
                      {quiz.status}
                    </span>
                    <span className="badge badge-neutral">
                      {quiz.durationMinutes} min
                    </span>
                    <span className="badge badge-code">
                      {quiz.totalMarks} pts
                    </span>
                    <span className="badge badge-neutral">
                      {quiz.questions.length}{" "}
                      {quiz.questions.length === 1 ? "question" : "questions"}
                    </span>
                  </div>

                  <h4 className="quiz-item-title">{quiz.title}</h4>
                  {quiz.description && (
                    <p className="quiz-item-desc">{quiz.description}</p>
                  )}
                </div>

                <div className="quiz-item-actions">
                  {canManage ? (
                    <span className="badge badge-neutral">
                      {quiz.attemptCount ?? 0}{" "}
                      {(quiz.attemptCount ?? 0) === 1 ? "attempt" : "attempts"}
                    </span>
                  ) : quiz.myAttempt ? (
                    <div className="quiz-score-pill">
                      <span className="badge badge-success">
                        Score: {quiz.myAttempt.score ?? 0} / {quiz.totalMarks}
                      </span>
                    </div>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => openQuizTaker(quiz)}
                    >
                      Start Quiz
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      {/* Doctor Quiz Builder Modal */}
      {canManage && (
        <Modal
          size="lg"
          title="Create Quiz"
          isOpen={isBuilderOpen}
          onClose={() => setIsBuilderOpen(false)}
        >
          <div className="quiz-builder">
            {builderError && (
              <div className="alert alert-error">{builderError}</div>
            )}

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="quizTitle">Quiz Title</label>
                <input
                  id="quizTitle"
                  type="text"
                  className="form-control"
                  placeholder="e.g. Week 4 Quick Quiz"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="quizDuration">Duration (minutes)</label>
                <input
                  id="quizDuration"
                  type="number"
                  min={1}
                  className="form-control"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                />
              </div>

              <div className="form-field full-width">
                <label htmlFor="quizDesc">Description (optional)</label>
                <input
                  id="quizDesc"
                  type="text"
                  className="form-control"
                  placeholder="Topics covered or instructions"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>

            <div className="builder-questions">
              {questions.map((q, qIdx) => (
                <div key={qIdx} className="builder-question-box">
                  <div className="builder-question-header">
                    <strong>Question {qIdx + 1}</strong>
                    <div className="builder-question-controls">
                      <select
                        className="form-control"
                        value={q.questionType}
                        onChange={(e) =>
                          handleTypeChange(qIdx, e.target.value as QuestionType)
                        }
                      >
                        <option value="MCQ">Multiple Choice</option>
                        <option value="TRUE_FALSE">True / False</option>
                      </select>

                      <input
                        type="number"
                        min={1}
                        className="form-control marks-input"
                        value={q.marks}
                        onChange={(e) =>
                          handleQuestionChange(qIdx, {
                            marks: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        aria-label="Question marks"
                      />

                      {questions.length > 1 && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() =>
                            setQuestions((prev) =>
                              prev.filter((_, i) => i !== qIdx)
                            )
                          }
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>

                  <input
                    type="text"
                    className="form-control"
                    placeholder="Enter question text..."
                    value={q.questionText}
                    onChange={(e) =>
                      handleQuestionChange(qIdx, {
                        questionText: e.target.value,
                      })
                    }
                  />

                  <div className="builder-options">
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className="builder-option-row">
                        <input
                          type="radio"
                          name={`correct-q-${qIdx}`}
                          checked={opt.isCorrect}
                          onChange={() => handleMarkCorrect(qIdx, oIdx)}
                          title="Mark as correct answer"
                        />
                        <input
                          type="text"
                          className="form-control"
                          placeholder={`Option ${oIdx + 1}`}
                          value={opt.optionText}
                          disabled={q.questionType === "TRUE_FALSE"}
                          onChange={(e) =>
                            handleOptionChange(qIdx, oIdx, e.target.value)
                          }
                        />
                      </div>
                    ))}

                    {q.questionType === "MCQ" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleAddOption(qIdx)}
                      >
                        + Add Option
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="builder-footer">
              <Button
                variant="secondary"
                onClick={() =>
                  setQuestions((prev) => [...prev, createEmptyQuestion()])
                }
              >
                + Add Question
              </Button>
              <Button
                variant="primary"
                disabled={creating}
                onClick={handleCreateQuiz}
              >
                {creating ? "Publishing..." : "Publish Quiz"}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Student Interactive Quiz Taker Modal */}
      {activeQuiz && (
        <Modal
          size="lg"
          title={activeQuiz.title}
          isOpen={Boolean(activeQuiz)}
          onClose={() => setActiveQuiz(null)}
        >
          {submitResult ? (
            <div className="quiz-result-box">
              <span className="badge badge-success badge-pill">
                Submitted &amp; Auto-Graded
              </span>
              <h3 className="quiz-result-score">
                {submitResult.score} / {submitResult.totalMarks} (
                {submitResult.percentage}%)
              </h3>
              <p>
                You answered <strong>{submitResult.correctCount}</strong> out of{" "}
                <strong>{submitResult.totalQuestions}</strong> questions
                correctly.
              </p>
              <Button variant="primary" onClick={() => setActiveQuiz(null)}>
                Done
              </Button>
            </div>
          ) : (
            <div className="quiz-taker">
              <div className="quiz-taker-bar">
                <span>
                  Answered {Object.keys(answers).length} /{" "}
                  {activeQuiz.questions.length}
                </span>
                <span className="badge badge-brass">
                  Time left: {formatSeconds(remainingSeconds)}
                </span>
              </div>

              {attemptError && (
                <div className="alert alert-error">{attemptError}</div>
              )}

              <div className="quiz-taker-questions">
                {activeQuiz.questions.map((q, idx) => (
                  <div key={q.id} className="taker-question-card">
                    <div className="taker-question-head">
                      <strong>
                        {idx + 1}. {q.questionText}
                      </strong>
                      <span className="badge badge-neutral">{q.marks} pts</span>
                    </div>

                    <div className="taker-options">
                      {q.options.map((opt) => (
                        <label key={opt.id} className="taker-option-label">
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            checked={answers[q.id] === opt.id}
                            onChange={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [q.id]: opt.id,
                              }))
                            }
                          />
                          <span>{opt.optionText}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="form-actions">
                <Button
                  variant="secondary"
                  onClick={() => setActiveQuiz(null)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleSubmitAttempt}
                  disabled={submitting}
                >
                  {submitting ? "Submitting..." : "Submit Quiz"}
                </Button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
