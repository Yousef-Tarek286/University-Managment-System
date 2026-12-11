import { useEffect, useState } from "react";
import axios from "axios";
import Modal from "../layout/common/Modal";
import Button from "../layout/common/Button";
import { AppIcon } from "../layout/common/AppIcon";
import {
  addQuestionsToQuiz,
  createCourseQuiz,
  getQuizById,
  removeQuizQuestion,
  updateQuiz,
  updateQuizQuestionsOrder,
} from "../../services/quizService";
import {
  listBankQuestions,
  listQuestionCategories,
} from "../../services/questionBankService";
import { QuestionEditor } from "./QuestionEditor";
import type {
  BankQuestion,
  GradingMethod,
  QuestionCategory,
  QuestionPayload,
  Quiz,
  QuizStatus,
  ReviewVisibility,
} from "../../types/quiz";

interface QuizBuilderModalProps {
  courseId: number;
  isOpen: boolean;
  editingQuiz: Quiz | null;
  onClose: () => void;
  onSaved: (quiz: Quiz, isNew: boolean) => void;
}

function toDatetimeLocal(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultEndDatetimeLocal(): string {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return toDatetimeLocal(d.toISOString());
}

export function QuizBuilderModal({
  courseId,
  isOpen,
  editingQuiz,
  onClose,
  onSaved,
}: QuizBuilderModalProps) {
  const [step, setStep] = useState<"settings" | "questions">("settings");
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(editingQuiz);

  // Settings fields
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("20");
  const [startDate, setStartDate] = useState(() => toDatetimeLocal());
  const [endDate, setEndDate] = useState(() => defaultEndDatetimeLocal());
  const [status, setStatus] = useState<QuizStatus>("DRAFT");
  const [maxAttempts, setMaxAttempts] = useState("1");
  const [passingGrade, setPassingGrade] = useState("");
  const [gradingMethod, setGradingMethod] = useState<GradingMethod>("HIGHEST");
  const [questionsPerPage, setQuestionsPerPage] = useState("1");
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [allowBackNavigation, setAllowBackNavigation] = useState(true);
  const [showScoreWhen, setShowScoreWhen] =
    useState<ReviewVisibility>("IMMEDIATE");
  const [showCorrectAnswersWhen, setShowCorrectAnswersWhen] =
    useState<ReviewVisibility>("AFTER_CLOSE");
  const [showFeedbackWhen, setShowFeedbackWhen] =
    useState<ReviewVisibility>("AFTER_SUBMIT");

  // Questions composition state
  const [categories, setCategories] = useState<QuestionCategory[]>([]);
  const [bankQuestions, setBankQuestions] = useState<BankQuestion[]>([]);
  const [selectedBankIds, setSelectedBankIds] = useState<number[]>([]);
  const [subMode, setSubMode] = useState<
    "list" | "new-question" | "pick-bank" | "add-random"
  >("list");
  const [randomCatId, setRandomCatId] = useState("");
  const [randomCount, setRandomCount] = useState("2");
  const [randomMarks, setRandomMarks] = useState("2");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setError(null);
      setSubMode("list");
      setSelectedBankIds([]);
      listQuestionCategories(courseId).then(setCategories).catch(() => {});
      listBankQuestions(courseId, { limit: 100 })
        .then((res) => {
          if (!cancelled) setBankQuestions(res.items);
        })
        .catch(() => {});

      if (editingQuiz) {
        setActiveQuiz(editingQuiz);
        setTitle(editingQuiz.title);
        setDescription(editingQuiz.description || "");
        setInstructions(editingQuiz.instructions || "");
        setDurationMinutes(String(editingQuiz.durationMinutes));
        setStartDate(toDatetimeLocal(editingQuiz.startDate));
        setEndDate(toDatetimeLocal(editingQuiz.endDate));
        setStatus(editingQuiz.status);
        setMaxAttempts(String(editingQuiz.maxAttempts ?? 1));
        setPassingGrade(
          editingQuiz.passingGrade !== null &&
            editingQuiz.passingGrade !== undefined
            ? String(editingQuiz.passingGrade)
            : ""
        );
        setGradingMethod(editingQuiz.gradingMethod || "HIGHEST");
        setQuestionsPerPage(String(editingQuiz.questionsPerPage ?? 1));
        setShuffleQuestions(Boolean(editingQuiz.shuffleQuestions));
        setShuffleOptions(Boolean(editingQuiz.shuffleOptions));
        setAllowBackNavigation(editingQuiz.allowBackNavigation !== false);
        setShowScoreWhen(editingQuiz.showScoreWhen || "IMMEDIATE");
        setShowCorrectAnswersWhen(
          editingQuiz.showCorrectAnswersWhen || "AFTER_CLOSE"
        );
        setShowFeedbackWhen(editingQuiz.showFeedbackWhen || "AFTER_SUBMIT");
        setStep("settings");
        getQuizById(editingQuiz.id)
          .then((q) => {
            if (!cancelled) setActiveQuiz(q);
          })
          .catch(() => {});
      } else {
        setActiveQuiz(null);
        setTitle("");
        setDescription("");
        setInstructions("");
        setDurationMinutes("20");
        setStartDate(toDatetimeLocal());
        setEndDate(defaultEndDatetimeLocal());
        setStatus("DRAFT");
        setMaxAttempts("1");
        setPassingGrade("");
        setGradingMethod("HIGHEST");
        setQuestionsPerPage("1");
        setShuffleQuestions(false);
        setShuffleOptions(false);
        setAllowBackNavigation(true);
        setShowScoreWhen("IMMEDIATE");
        setShowCorrectAnswersWhen("AFTER_CLOSE");
        setShowFeedbackWhen("AFTER_SUBMIT");
        setStep("settings");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, editingQuiz, courseId]);

  const handleSaveSettings = async (targetStatus?: QuizStatus) => {
    setError(null);
    const chosenStatus = targetStatus ?? status;
    if (!title.trim()) {
      setError("Quiz title is required.");
      return;
    }
    if (
      passingGrade !== "" &&
      activeQuiz &&
      activeQuiz.totalMarks > 0 &&
      Number(passingGrade) > activeQuiz.totalMarks
    ) {
      setError(
        `Passing score (${passingGrade}) cannot exceed the quiz total marks (${activeQuiz.totalMarks}).`
      );
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      instructions: instructions.trim() || null,
      durationMinutes: Number(durationMinutes),
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
      status: chosenStatus,
      maxAttempts: Number(maxAttempts),
      passingGrade: passingGrade !== "" ? Number(passingGrade) : null,
      gradingMethod,
      questionsPerPage: Number(questionsPerPage),
      shuffleQuestions,
      shuffleOptions,
      allowBackNavigation,
      showScoreWhen,
      showCorrectAnswersWhen,
      showFeedbackWhen,
    };

    setSaving(true);
    try {
      if (activeQuiz) {
        const updated = await updateQuiz(activeQuiz.id, payload);
        setActiveQuiz(updated);
        onSaved(updated, false);
        if (targetStatus) onClose();
      } else {
        // Always create as DRAFT first so doctor can compose questions if empty
        const created = await createCourseQuiz(courseId, {
          ...payload,
          status: "DRAFT",
          questions: [],
        });
        setActiveQuiz(created);
        setStatus(created.status);
        setStep("questions");
        onSaved(created, true);
      }
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to save quiz settings."
        : "Failed to save quiz settings.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleAddNewQuestion = async (qPayload: QuestionPayload) => {
    if (!activeQuiz) return;
    const updated = await addQuestionsToQuiz(activeQuiz.id, [
      {
        inlineQuestion: qPayload as unknown as Record<string, unknown>,
        marks: qPayload.defaultMarks,
      },
    ]);
    setActiveQuiz(updated);
    setSubMode("list");
    onSaved(updated, false);
    listBankQuestions(courseId, { limit: 100 })
      .then((res) => setBankQuestions(res.items))
      .catch(() => {});
  };

  const handleAddSelectedBank = async () => {
    if (!activeQuiz || selectedBankIds.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await addQuestionsToQuiz(
        activeQuiz.id,
        selectedBankIds.map((id) => ({ questionId: id }))
      );
      setActiveQuiz(updated);
      setSelectedBankIds([]);
      setSubMode("list");
      onSaved(updated, false);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to add questions."
        : "Failed to add questions.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleAddRandomSlot = async () => {
    if (!activeQuiz || !randomCatId) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await addQuestionsToQuiz(activeQuiz.id, [
        {
          isRandom: true,
          randomCategoryId: Number(randomCatId),
          randomCount: Number(randomCount) || 1,
          marks: Number(randomMarks) || 1,
        },
      ]);
      setActiveQuiz(updated);
      setSubMode("list");
      onSaved(updated, false);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to add random category slot."
        : "Failed to add random category slot.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleMoveSlot = async (idx: number, dir: -1 | 1) => {
    if (!activeQuiz?.quizQuestions) return;
    const slots = [...activeQuiz.quizQuestions].sort(
      (a, b) => a.orderIndex - b.orderIndex
    );
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= slots.length) return;
    [slots[idx], slots[swapIdx]] = [slots[swapIdx], slots[idx]];
    try {
      const updated = await updateQuizQuestionsOrder(
        activeQuiz.id,
        slots.map((s, i) => ({
          quizQuestionId: s.id,
          orderIndex: i,
          marks: s.marks,
        }))
      );
      setActiveQuiz(updated);
      onSaved(updated, false);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to reorder."
        : "Failed to reorder.";
      setError(msg);
    }
  };

  const handleUpdateSlotMarks = async (quizQuestionId: number, marks: number) => {
    if (!activeQuiz?.quizQuestions || !Number.isFinite(marks) || marks <= 0) return;
    const slots = [...activeQuiz.quizQuestions].sort(
      (a, b) => a.orderIndex - b.orderIndex
    );
    const updated = await updateQuizQuestionsOrder(
      activeQuiz.id,
      slots.map((s, i) => ({
        quizQuestionId: s.id,
        orderIndex: i,
        marks: s.id === quizQuestionId ? marks : s.marks,
      }))
    );
    setActiveQuiz(updated);
    onSaved(updated, false);
  };

  const handleRemoveSlot = async (quizQuestionId: number) => {
    if (!activeQuiz) return;
    try {
      const updated = await removeQuizQuestion(activeQuiz.id, quizQuestionId);
      setActiveQuiz(updated);
      onSaved(updated, false);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to remove question."
        : "Failed to remove question.";
      setError(msg);
    }
  };

  const orderedSlots = [...(activeQuiz?.quizQuestions || [])].sort(
    (a, b) => a.orderIndex - b.orderIndex
  );

  return (
    <Modal
      title={activeQuiz ? `Manage Quiz: ${activeQuiz.title}` : "Create New Quiz"}
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
    >
      <div className="quiz-builder-modal">
        <div className="qb-tabs">
          <button
            type="button"
            className={`qb-tab ${step === "settings" ? "active" : ""}`}
            onClick={() => setStep("settings")}
          >
            1. Quiz Settings &amp; Policies
          </button>
          <button
            type="button"
            className={`qb-tab ${step === "questions" ? "active" : ""}`}
            disabled={!activeQuiz}
            onClick={() => setStep("questions")}
          >
            2. Questions ({orderedSlots.length} items · {activeQuiz?.totalMarks ?? 0} pts)
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {step === "settings" && (
          <div className="qb-settings-form">
            <div className="qe-grid-2">
              <div className="form-field">
                <label htmlFor="qb-title">Quiz Title</label>
                <input
                  id="qb-title"
                  className="form-control"
                  placeholder="e.g. Midterm Assessment"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="qb-duration">Time Limit (Minutes)</label>
                <input
                  id="qb-duration"
                  type="number"
                  min="1"
                  className="form-control"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                />
              </div>
            </div>

            <div className="qe-grid-2">
              <div className="form-field">
                <label htmlFor="qb-start">Opens At</label>
                <input
                  id="qb-start"
                  type="datetime-local"
                  className="form-control"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="qb-end">Closes At</label>
                <input
                  id="qb-end"
                  type="datetime-local"
                  className="form-control"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="qe-grid-2">
              <div className="form-field">
                <label htmlFor="qb-desc">Short Description</label>
                <input
                  id="qb-desc"
                  className="form-control"
                  placeholder="Brief overview shown in quiz list..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="qb-pass">Passing Score (Optional)</label>
                <input
                  id="qb-pass"
                  type="number"
                  min="0"
                  max={activeQuiz && activeQuiz.totalMarks > 0 ? activeQuiz.totalMarks : undefined}
                  step="0.5"
                  className="form-control"
                  placeholder="e.g. 10"
                  value={passingGrade}
                  onChange={(e) => setPassingGrade(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="qb-instr">Student Instructions (Shown before starting)</label>
              <textarea
                id="qb-instr"
                rows={2}
                className="form-control"
                placeholder="Rules, calculator policy, or notes for students..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </div>

            <div className="qe-grid-3">
              <div className="form-field">
                <label htmlFor="qb-attempts">Allowed Attempts (0 = Unlimited)</label>
                <input
                  id="qb-attempts"
                  type="number"
                  min="0"
                  className="form-control"
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="qb-grading-method">Attempt Grading Policy</label>
                <select
                  id="qb-grading-method"
                  className="form-control"
                  value={gradingMethod}
                  onChange={(e) =>
                    setGradingMethod(e.target.value as GradingMethod)
                  }
                >
                  <option value="HIGHEST">Highest Attempt</option>
                  <option value="AVERAGE">Average of Attempts</option>
                  <option value="FIRST">First Attempt</option>
                  <option value="LAST">Latest Attempt</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="qb-layout">Default Page Layout</label>
                <select
                  id="qb-layout"
                  className="form-control"
                  value={questionsPerPage}
                  onChange={(e) => setQuestionsPerPage(e.target.value)}
                >
                  <option value="1">One question per page</option>
                  <option value="0">All questions on one page</option>
                </select>
              </div>
            </div>

            <div className="qe-grid-3">
              <div className="form-field">
                <label htmlFor="qb-vis-score">Show Score</label>
                <select
                  id="qb-vis-score"
                  className="form-control"
                  value={showScoreWhen}
                  onChange={(e) =>
                    setShowScoreWhen(e.target.value as ReviewVisibility)
                  }
                >
                  <option value="IMMEDIATE">Immediately after submit</option>
                  <option value="AFTER_SUBMIT">After submit</option>
                  <option value="AFTER_CLOSE">After quiz closes</option>
                  <option value="MANUAL_RELEASE">When manually released</option>
                  <option value="NEVER">Never</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="qb-vis-ans">Show Correct Answers</label>
                <select
                  id="qb-vis-ans"
                  className="form-control"
                  value={showCorrectAnswersWhen}
                  onChange={(e) =>
                    setShowCorrectAnswersWhen(e.target.value as ReviewVisibility)
                  }
                >
                  <option value="IMMEDIATE">Immediately after submit</option>
                  <option value="AFTER_SUBMIT">After submit</option>
                  <option value="AFTER_CLOSE">After quiz closes</option>
                  <option value="MANUAL_RELEASE">When manually released</option>
                  <option value="NEVER">Never</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="qb-vis-fb">Show Feedback</label>
                <select
                  id="qb-vis-fb"
                  className="form-control"
                  value={showFeedbackWhen}
                  onChange={(e) =>
                    setShowFeedbackWhen(e.target.value as ReviewVisibility)
                  }
                >
                  <option value="IMMEDIATE">Immediately after submit</option>
                  <option value="AFTER_SUBMIT">After submit</option>
                  <option value="AFTER_CLOSE">After quiz closes</option>
                  <option value="MANUAL_RELEASE">When manually released</option>
                  <option value="NEVER">Never</option>
                </select>
              </div>
            </div>

            <div className="qb-toggles-row">
              <label className="qe-checkbox">
                <input
                  type="checkbox"
                  checked={shuffleQuestions}
                  onChange={(e) => setShuffleQuestions(e.target.checked)}
                />
                Shuffle question order
              </label>
              <label className="qe-checkbox">
                <input
                  type="checkbox"
                  checked={shuffleOptions}
                  onChange={(e) => setShuffleOptions(e.target.checked)}
                />
                Shuffle answer options
              </label>
              <label className="qe-checkbox">
                <input
                  type="checkbox"
                  checked={allowBackNavigation}
                  onChange={(e) => setAllowBackNavigation(e.target.checked)}
                />
                Allow backward navigation
              </label>
            </div>

            <div className="builder-footer">
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <div className="qb-action-group">
                {activeQuiz ? (
                  <>
                    <Button
                      variant="secondary"
                      disabled={saving}
                      onClick={() => handleSaveSettings()}
                    >
                      Save Settings
                    </Button>
                    {activeQuiz.status !== "PUBLISHED" && (
                      <Button
                        variant="primary"
                        disabled={saving || orderedSlots.length === 0}
                        onClick={() => handleSaveSettings("PUBLISHED")}
                      >
                        Save &amp; Publish
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      onClick={() => setStep("questions")}
                    >
                      Edit Questions →
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="primary"
                    disabled={saving}
                    onClick={() => handleSaveSettings("DRAFT")}
                  >
                    {saving ? "Creating Draft..." : "Save Draft & Add Questions →"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {step === "questions" && activeQuiz && (
          <div className="qb-questions-pane">
            {subMode === "list" && (
              <>
                <div className="qb-q-toolbar">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setSubMode("new-question")}
                  >
                    <AppIcon name="plus" size={14} /> New Question
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSubMode("pick-bank")}
                  >
                    Add from Question Bank
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSubMode("add-random")}
                  >
                    Add Random Category Slot
                  </Button>
                </div>

                {orderedSlots.length === 0 ? (
                  <div className="empty-state">
                    <p>
                      No questions added yet. Add a new question, pick from the
                      Question Bank, or add a random category draw.
                    </p>
                  </div>
                ) : (
                  <div className="qb-slot-list">
                    {orderedSlots.map((slot, idx) => (
                      <div key={slot.id} className="qb-slot-item">
                        <div className="qb-slot-info">
                          <div className="quiz-item-badges">
                            <span className="badge badge-neutral">
                              #{idx + 1}
                            </span>
                            {slot.isRandom ? (
                              <span className="badge badge-code">
                                RANDOM ({slot.randomCount} from{" "}
                                {slot.randomCategory?.name || "Category"})
                              </span>
                            ) : (
                              <span className="badge badge-code">
                                {slot.question?.questionType}
                              </span>
                            )}
                          </div>
                          <p className="qb-slot-text">
                            {slot.isRandom
                              ? `Randomly draws ${slot.randomCount} question(s) per student attempt from "${slot.randomCategory?.name || "Category"}"`
                              : slot.question?.questionText}
                          </p>
                        </div>

                        <div className="qb-slot-controls">
                          <label className="qb-marks-label">
                            Pts:
                            <input
                              type="number"
                              min="0.5"
                              step="0.5"
                              className="form-control marks-input"
                              defaultValue={slot.marks}
                              onBlur={(e) =>
                                handleUpdateSlotMarks(
                                  slot.id,
                                  Number(e.target.value)
                                )
                              }
                            />
                          </label>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={idx === 0}
                            onClick={() => handleMoveSlot(idx, -1)}
                          >
                            ↑
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={idx === orderedSlots.length - 1}
                            onClick={() => handleMoveSlot(idx, 1)}
                          >
                            ↓
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleRemoveSlot(slot.id)}
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="builder-footer">
                  <Button
                    variant="secondary"
                    onClick={() => setStep("settings")}
                  >
                    ← Back to Settings
                  </Button>
                  <div className="qb-action-group">
                    <Button variant="secondary" onClick={onClose}>
                      Done (Keep {activeQuiz.status})
                    </Button>
                    {activeQuiz.status !== "PUBLISHED" && (
                      <Button
                        variant="primary"
                        disabled={saving || orderedSlots.length === 0}
                        onClick={() => handleSaveSettings("PUBLISHED")}
                      >
                        Publish Quiz
                      </Button>
                    )}
                  </div>
                </div>
              </>
            )}

            {subMode === "new-question" && (
              <QuestionEditor
                courseId={courseId}
                categories={categories}
                submitLabel="Save & Add to Quiz"
                onSave={handleAddNewQuestion}
                onCancel={() => setSubMode("list")}
              />
            )}

            {subMode === "pick-bank" && (
              <div className="qb-bank-picker">
                <div className="qe-section-head">
                  <strong>Select Questions from Course Bank</strong>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSubMode("list")}
                  >
                    Back
                  </Button>
                </div>
                {bankQuestions.length === 0 ? (
                  <p>No questions in the Question Bank yet.</p>
                ) : (
                  <div className="qb-slot-list">
                    {bankQuestions.map((bq) => {
                      const alreadyIn = orderedSlots.some(
                        (s) => s.questionId === bq.id
                      );
                      const checked = selectedBankIds.includes(bq.id);
                      return (
                        <label key={bq.id} className="qb-picker-row">
                          <input
                            type="checkbox"
                            disabled={alreadyIn}
                            checked={checked || alreadyIn}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedBankIds((prev) => [...prev, bq.id]);
                              } else {
                                setSelectedBankIds((prev) =>
                                  prev.filter((id) => id !== bq.id)
                                );
                              }
                            }}
                          />
                          <div style={{ flex: 1 }}>
                            <div className="quiz-item-badges">
                              <span className="badge badge-code">
                                {bq.questionType}
                              </span>
                              <span className="badge badge-neutral">
                                {bq.defaultMarks} pts
                              </span>
                              {bq.category && (
                                <span className="badge badge-neutral">
                                  {bq.category.name}
                                </span>
                              )}
                              {alreadyIn && (
                                <span className="badge badge-success">
                                  Already in quiz
                                </span>
                              )}
                            </div>
                            <div>{bq.questionText}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
                <div className="form-actions">
                  <Button variant="secondary" onClick={() => setSubMode("list")}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    disabled={saving || selectedBankIds.length === 0}
                    onClick={handleAddSelectedBank}
                  >
                    Add Selected ({selectedBankIds.length})
                  </Button>
                </div>
              </div>
            )}

            {subMode === "add-random" && (
              <div className="qe-section">
                <strong>Draw Random Questions from Category</strong>
                <div className="qe-grid-3">
                  <div className="form-field">
                    <label htmlFor="rand-cat">Category</label>
                    <select
                      id="rand-cat"
                      className="form-control"
                      value={randomCatId}
                      onChange={(e) => setRandomCatId(e.target.value)}
                    >
                      <option value="">Select category...</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name} ({cat._count?.questions ?? 0} available)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="rand-cnt">Number to Draw</label>
                    <input
                      id="rand-cnt"
                      type="number"
                      min="1"
                      className="form-control"
                      value={randomCount}
                      onChange={(e) => setRandomCount(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="rand-marks">Marks per Question</label>
                    <input
                      id="rand-marks"
                      type="number"
                      min="0.5"
                      step="0.5"
                      className="form-control"
                      value={randomMarks}
                      onChange={(e) => setRandomMarks(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-actions">
                  <Button variant="secondary" onClick={() => setSubMode("list")}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    disabled={saving || !randomCatId}
                    onClick={handleAddRandomSlot}
                  >
                    Add Random Slot
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
