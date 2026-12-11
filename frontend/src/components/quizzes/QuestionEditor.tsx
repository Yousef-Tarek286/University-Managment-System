import { useState } from "react";
import axios from "axios";
import Button from "../layout/common/Button";
import { AppIcon } from "../layout/common/AppIcon";
import { uploadQuestionAttachment } from "../../services/questionBankService";
import { QuestionAttachmentPreview } from "./QuestionAttachmentPreview";
import type {
  BankQuestion,
  QuestionCategory,
  QuestionPayload,
  QuestionType,
} from "../../types/quiz";

interface QuestionEditorProps {
  courseId: number;
  categories: QuestionCategory[];
  initialQuestion?: BankQuestion | null;
  submitLabel?: string;
  onSave: (payload: QuestionPayload) => Promise<void>;
  onCancel: () => void;
}

interface EditableOption {
  optionText: string;
  isCorrect: boolean;
  matchText: string;
  feedback: string;
}

interface EditableBlank {
  acceptedText: string;
  caseSensitive: boolean;
}

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  MCQ_SINGLE: "Multiple Choice (Single Answer)",
  MCQ_MULTI: "Multiple Choice (Multiple Answers)",
  TRUE_FALSE: "True / False",
  SHORT_ANSWER: "Short Answer",
  NUMERICAL: "Numerical Answer",
  ESSAY: "Essay (Manual Grading)",
  MATCHING: "Matching Pairs",
  FILL_BLANK: "Fill in the Blanks",
};

function buildInitialOptions(q?: BankQuestion | null): EditableOption[] {
  if (q && q.options && q.options.length > 0) {
    return q.options.map((o) => ({
      optionText: o.optionText,
      isCorrect: Boolean(o.isCorrect),
      matchText: o.matchText || "",
      feedback: o.feedback || "",
    }));
  }
  return [
    { optionText: "", isCorrect: true, matchText: "", feedback: "" },
    { optionText: "", isCorrect: false, matchText: "", feedback: "" },
  ];
}

function buildInitialBlanks(q?: BankQuestion | null): EditableBlank[] {
  if (q?.config?.blanks && q.config.blanks.length > 0) {
    return q.config.blanks.map((b) => ({
      acceptedText: (b.acceptedAnswers || []).join(", "),
      caseSensitive: Boolean(b.caseSensitive),
    }));
  }
  return [{ acceptedText: "", caseSensitive: false }];
}

export function QuestionEditor({
  courseId,
  categories,
  initialQuestion,
  submitLabel = "Save Question",
  onSave,
  onCancel,
}: QuestionEditorProps) {
  const [questionType, setQuestionType] = useState<QuestionType>(
    initialQuestion?.questionType || "MCQ_SINGLE"
  );
  const [categoryId, setCategoryId] = useState<string>(
    initialQuestion?.categoryId ? String(initialQuestion.categoryId) : ""
  );
  const [title, setTitle] = useState(initialQuestion?.title || "");
  const [questionText, setQuestionText] = useState(
    initialQuestion?.questionText || ""
  );
  const [defaultMarks, setDefaultMarks] = useState(
    String(initialQuestion?.defaultMarks ?? 2)
  );
  const [generalFeedback, setGeneralFeedback] = useState(
    initialQuestion?.generalFeedback || ""
  );
  const [attachmentUrl, setAttachmentUrl] = useState(
    initialQuestion?.attachmentUrl || ""
  );
  const [attachmentName, setAttachmentName] = useState(
    initialQuestion?.attachmentName || ""
  );
  const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState<string | null>(
    null
  );
  const [uploadingFile, setUploadingFile] = useState(false);

  const [options, setOptions] = useState<EditableOption[]>(() =>
    buildInitialOptions(initialQuestion)
  );
  const [allowPartialCredit, setAllowPartialCredit] = useState<boolean>(
    initialQuestion?.config?.allowPartialCredit ?? true
  );
  const [caseSensitive, setCaseSensitive] = useState<boolean>(
    initialQuestion?.config?.caseSensitive ?? false
  );
  const [trimWhitespace, setTrimWhitespace] = useState<boolean>(
    initialQuestion?.config?.trimWhitespace ?? true
  );
  const [correctValue, setCorrectValue] = useState<string>(
    initialQuestion?.config?.correctValue !== undefined
      ? String(initialQuestion.config.correctValue)
      : ""
  );
  const [tolerance, setTolerance] = useState<string>(
    initialQuestion?.config?.tolerance !== undefined
      ? String(initialQuestion.config.tolerance)
      : "0"
  );
  const [unit, setUnit] = useState<string>(initialQuestion?.config?.unit || "");
  const [minWords, setMinWords] = useState<string>(
    initialQuestion?.config?.minWords ? String(initialQuestion.config.minWords) : ""
  );
  const [maxWords, setMaxWords] = useState<string>(
    initialQuestion?.config?.maxWords ? String(initialQuestion.config.maxWords) : ""
  );
  const [rubric, setRubric] = useState<string>(
    initialQuestion?.config?.rubric || ""
  );
  const [blanks, setBlanks] = useState<EditableBlank[]>(() =>
    buildInitialBlanks(initialQuestion)
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTypeChange = (nextType: QuestionType) => {
    setQuestionType(nextType);
    setError(null);
    if (nextType === "TRUE_FALSE") {
      setOptions([
        { optionText: "True", isCorrect: true, matchText: "", feedback: "" },
        { optionText: "False", isCorrect: false, matchText: "", feedback: "" },
      ]);
    } else if (nextType === "MCQ_SINGLE" || nextType === "MCQ_MULTI") {
      if (options.length < 2) {
        setOptions([
          { optionText: "", isCorrect: true, matchText: "", feedback: "" },
          { optionText: "", isCorrect: false, matchText: "", feedback: "" },
        ]);
      }
    } else if (nextType === "SHORT_ANSWER") {
      if (options.length === 0) {
        setOptions([
          { optionText: "", isCorrect: true, matchText: "", feedback: "" },
        ]);
      }
    } else if (nextType === "MATCHING") {
      if (options.length < 2) {
        setOptions([
          { optionText: "", isCorrect: true, matchText: "", feedback: "" },
          { optionText: "", isCorrect: true, matchText: "", feedback: "" },
        ]);
      }
    }
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setUploadingFile(true);
    setError(null);
    try {
      const res = await uploadQuestionAttachment(courseId, file);
      setAttachmentUrl(res.attachmentUrl);
      setAttachmentName(res.attachmentName);
      setAttachmentPreviewUrl(res.previewUrl);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to upload attachment"
        : "Failed to upload attachment";
      setError(msg);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    const marks = Number(defaultMarks);
    if (!questionText.trim()) {
      setError("Question text is required.");
      return;
    }
    if (!Number.isFinite(marks) || marks <= 0) {
      setError("Marks must be greater than 0.");
      return;
    }

    const payload: QuestionPayload = {
      categoryId: categoryId ? Number(categoryId) : null,
      title: title.trim() || null,
      questionText: questionText.trim(),
      questionType,
      defaultMarks: marks,
      attachmentUrl: attachmentUrl.trim() || null,
      attachmentName: attachmentName.trim() || null,
      generalFeedback: generalFeedback.trim() || null,
    };

    if (questionType === "MCQ_SINGLE" || questionType === "TRUE_FALSE") {
      payload.options = options.map((o) => ({
        optionText: o.optionText,
        isCorrect: o.isCorrect,
        feedback: o.feedback || null,
      }));
    } else if (questionType === "MCQ_MULTI") {
      payload.options = options.map((o) => ({
        optionText: o.optionText,
        isCorrect: o.isCorrect,
        feedback: o.feedback || null,
      }));
      payload.config = { allowPartialCredit };
    } else if (questionType === "SHORT_ANSWER") {
      payload.options = options
        .filter((o) => o.optionText.trim())
        .map((o) => ({
          optionText: o.optionText.trim(),
          isCorrect: true,
          feedback: o.feedback || null,
        }));
      payload.config = { caseSensitive, trimWhitespace };
    } else if (questionType === "NUMERICAL") {
      const num = Number(correctValue);
      if (!Number.isFinite(num)) {
        setError("Numerical answer requires a valid number.");
        return;
      }
      payload.config = {
        correctValue: num,
        tolerance: Number(tolerance) || 0,
        unit: unit.trim() || null,
      };
    } else if (questionType === "ESSAY") {
      payload.config = {
        minWords: minWords ? Number(minWords) : null,
        maxWords: maxWords ? Number(maxWords) : null,
        rubric: rubric.trim() || null,
      };
    } else if (questionType === "MATCHING") {
      payload.options = options.map((o) => ({
        optionText: o.optionText,
        matchText: o.matchText,
        isCorrect: true,
        feedback: o.feedback || null,
      }));
    } else if (questionType === "FILL_BLANK") {
      payload.config = {
        allowPartialCredit,
        blanks: blanks.map((b, idx) => ({
          index: idx + 1,
          acceptedAnswers: b.acceptedText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          caseSensitive: b.caseSensitive,
        })),
      };
    }

    setSaving(true);
    try {
      await onSave(payload);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to save question."
        : err instanceof Error
          ? err.message
          : "Failed to save question.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="question-editor">
      {error && <div className="alert alert-error">{error}</div>}

      <div className="qe-grid-2">
        <div className="form-field">
          <label htmlFor="qe-type">Question Type</label>
          <select
            id="qe-type"
            className="form-control"
            value={questionType}
            onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
          >
            {Object.entries(QUESTION_TYPE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="qe-category">Category (Question Bank)</label>
          <select
            id="qe-category"
            className="form-control"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">Uncategorized</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="qe-grid-2">
        <div className="form-field">
          <label htmlFor="qe-title">Short Title (Optional)</label>
          <input
            id="qe-title"
            className="form-control"
            placeholder="e.g. Week 3 Normalization Check"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="qe-marks">Default Marks</label>
          <input
            id="qe-marks"
            type="number"
            min="0.5"
            step="0.5"
            className="form-control"
            value={defaultMarks}
            onChange={(e) => setDefaultMarks(e.target.value)}
          />
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="qe-text">
          Question Text
          {questionType === "FILL_BLANK" && (
            <span className="qe-hint">
              {" "}
              (Use {"{{1}}"}, {"{{2}}"}, etc. to mark blanks in your prompt)
            </span>
          )}
        </label>
        <textarea
          id="qe-text"
          rows={3}
          className="form-control"
          placeholder={
            questionType === "FILL_BLANK"
              ? "Example: HTTP uses port {{1}} and HTTPS uses port {{2}}."
              : "Enter the question prompt..."
          }
          value={questionText}
          onChange={(e) => setQuestionText(e.target.value)}
        />
      </div>

      <div className="qe-attachment-row">
        <div className="form-field" style={{ flex: 1 }}>
          <label htmlFor="qe-attach-url">Image / Attachment URL (Optional)</label>
          <input
            id="qe-attach-url"
            className="form-control"
            placeholder="https://... or upload a file"
            value={attachmentUrl}
            onChange={(e) => {
              setAttachmentUrl(e.target.value);
              setAttachmentPreviewUrl(null);
            }}
          />
        </div>
        <label className="btn btn-secondary btn-sm" style={{ alignSelf: "flex-end" }}>
          <AppIcon name="upload" size={14} />
          {uploadingFile ? "Uploading..." : "Upload Image/PDF"}
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.gif,.webp,.pdf"
            style={{ display: "none" }}
            disabled={uploadingFile}
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
          />
        </label>
        {attachmentUrl && (
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setAttachmentUrl("");
              setAttachmentName("");
              setAttachmentPreviewUrl(null);
            }}
          >
            Clear
          </Button>
        )}
      </div>

      {(attachmentUrl || attachmentPreviewUrl) && (
        <QuestionAttachmentPreview
          questionId={initialQuestion?.id}
          attachmentUrl={attachmentUrl}
          attachmentName={attachmentName}
          directPreviewUrl={attachmentPreviewUrl}
        />
      )}

      {/* Type-specific Answer Config */}
      {(questionType === "MCQ_SINGLE" ||
        questionType === "MCQ_MULTI" ||
        questionType === "TRUE_FALSE") && (
        <div className="qe-section">
          <div className="qe-section-head">
            <strong>
              Options{" "}
              {questionType === "MCQ_MULTI"
                ? "(check all correct answers)"
                : "(select one correct answer)"}
            </strong>
            {questionType === "MCQ_MULTI" && (
              <label className="qe-checkbox">
                <input
                  type="checkbox"
                  checked={allowPartialCredit}
                  onChange={(e) => setAllowPartialCredit(e.target.checked)}
                />
                Allow partial credit
              </label>
            )}
          </div>

          {options.map((opt, idx) => (
            <div key={idx} className="qe-option-card">
              <div className="qe-option-main">
                <input
                  type={questionType === "MCQ_MULTI" ? "checkbox" : "radio"}
                  name="qe-correct"
                  checked={opt.isCorrect}
                  onChange={() => {
                    if (questionType === "MCQ_MULTI") {
                      setOptions((prev) =>
                        prev.map((o, i) =>
                          i === idx ? { ...o, isCorrect: !o.isCorrect } : o
                        )
                      );
                    } else {
                      setOptions((prev) =>
                        prev.map((o, i) => ({ ...o, isCorrect: i === idx }))
                      );
                    }
                  }}
                />
                <input
                  className="form-control"
                  placeholder={`Option ${idx + 1}`}
                  value={opt.optionText}
                  disabled={questionType === "TRUE_FALSE"}
                  onChange={(e) =>
                    setOptions((prev) =>
                      prev.map((o, i) =>
                        i === idx ? { ...o, optionText: e.target.value } : o
                      )
                    )
                  }
                />
                {questionType !== "TRUE_FALSE" && options.length > 2 && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() =>
                      setOptions((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    Remove
                  </Button>
                )}
              </div>
              <input
                className="form-control qe-feedback-input"
                placeholder="Option-specific feedback (optional)"
                value={opt.feedback}
                onChange={(e) =>
                  setOptions((prev) =>
                    prev.map((o, i) =>
                      i === idx ? { ...o, feedback: e.target.value } : o
                    )
                  )
                }
              />
            </div>
          ))}

          {questionType !== "TRUE_FALSE" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setOptions((prev) => [
                  ...prev,
                  { optionText: "", isCorrect: false, matchText: "", feedback: "" },
                ])
              }
            >
              <AppIcon name="plus" size={14} /> Add Option
            </Button>
          )}
        </div>
      )}

      {questionType === "SHORT_ANSWER" && (
        <div className="qe-section">
          <div className="qe-section-head">
            <strong>Accepted Short Answers</strong>
            <div className="qe-inline-checks">
              <label className="qe-checkbox">
                <input
                  type="checkbox"
                  checked={caseSensitive}
                  onChange={(e) => setCaseSensitive(e.target.checked)}
                />
                Case sensitive
              </label>
              <label className="qe-checkbox">
                <input
                  type="checkbox"
                  checked={trimWhitespace}
                  onChange={(e) => setTrimWhitespace(e.target.checked)}
                />
                Trim spaces
              </label>
            </div>
          </div>

          {options.map((opt, idx) => (
            <div key={idx} className="qe-option-main">
              <input
                className="form-control"
                placeholder={`Accepted answer ${idx + 1}`}
                value={opt.optionText}
                onChange={(e) =>
                  setOptions((prev) =>
                    prev.map((o, i) =>
                      i === idx ? { ...o, optionText: e.target.value } : o
                    )
                  )
                }
              />
              {options.length > 1 && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    setOptions((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setOptions((prev) => [
                ...prev,
                { optionText: "", isCorrect: true, matchText: "", feedback: "" },
              ])
            }
          >
            <AppIcon name="plus" size={14} /> Add Accepted Variant
          </Button>
        </div>
      )}

      {questionType === "NUMERICAL" && (
        <div className="qe-section">
          <strong>Numerical Answer &amp; Tolerance</strong>
          <div className="qe-grid-3">
            <div className="form-field">
              <label htmlFor="qe-num-val">Correct Value</label>
              <input
                id="qe-num-val"
                type="number"
                step="any"
                className="form-control"
                value={correctValue}
                onChange={(e) => setCorrectValue(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="qe-num-tol">Accepted Tolerance (±)</label>
              <input
                id="qe-num-tol"
                type="number"
                min="0"
                step="any"
                className="form-control"
                value={tolerance}
                onChange={(e) => setTolerance(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="qe-num-unit">Unit (Optional)</label>
              <input
                id="qe-num-unit"
                className="form-control"
                placeholder="e.g. ms, kg, %"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {questionType === "ESSAY" && (
        <div className="qe-section">
          <strong>Essay Guidelines &amp; Manual Grading Rubric</strong>
          <div className="qe-grid-2">
            <div className="form-field">
              <label htmlFor="qe-min-words">Min Words (Optional)</label>
              <input
                id="qe-min-words"
                type="number"
                min="0"
                className="form-control"
                value={minWords}
                onChange={(e) => setMinWords(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="qe-max-words">Max Words (Optional)</label>
              <input
                id="qe-max-words"
                type="number"
                min="1"
                className="form-control"
                value={maxWords}
                onChange={(e) => setMaxWords(e.target.value)}
              />
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="qe-rubric">Instructor Grading Rubric (Hidden from students)</label>
            <textarea
              id="qe-rubric"
              rows={2}
              className="form-control"
              placeholder="Key points expected in a full-credit essay..."
              value={rubric}
              onChange={(e) => setRubric(e.target.value)}
            />
          </div>
        </div>
      )}

      {questionType === "MATCHING" && (
        <div className="qe-section">
          <strong>Prompt &amp; Matching Answer Pairs</strong>
          {options.map((opt, idx) => (
            <div key={idx} className="qe-option-main">
              <input
                className="form-control"
                placeholder={`Prompt ${idx + 1}`}
                value={opt.optionText}
                onChange={(e) =>
                  setOptions((prev) =>
                    prev.map((o, i) =>
                      i === idx ? { ...o, optionText: e.target.value } : o
                    )
                  )
                }
              />
              <span className="qe-match-arrow">→</span>
              <input
                className="form-control"
                placeholder={`Match ${idx + 1}`}
                value={opt.matchText}
                onChange={(e) =>
                  setOptions((prev) =>
                    prev.map((o, i) =>
                      i === idx ? { ...o, matchText: e.target.value } : o
                    )
                  )
                }
              />
              {options.length > 2 && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    setOptions((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setOptions((prev) => [
                ...prev,
                { optionText: "", isCorrect: true, matchText: "", feedback: "" },
              ])
            }
          >
            <AppIcon name="plus" size={14} /> Add Pair
          </Button>
        </div>
      )}

      {questionType === "FILL_BLANK" && (
        <div className="qe-section">
          <div className="qe-section-head">
            <strong>Blanks (comma-separate multiple accepted answers)</strong>
            <label className="qe-checkbox">
              <input
                type="checkbox"
                checked={allowPartialCredit}
                onChange={(e) => setAllowPartialCredit(e.target.checked)}
              />
              Allow partial credit
            </label>
          </div>
          {blanks.map((blank, idx) => (
            <div key={idx} className="qe-option-main">
              <span className="badge badge-neutral">Blank {idx + 1}</span>
              <input
                className="form-control"
                placeholder="Accepted answers separated by commas (e.g. 80, port 80)"
                value={blank.acceptedText}
                onChange={(e) =>
                  setBlanks((prev) =>
                    prev.map((b, i) =>
                      i === idx ? { ...b, acceptedText: e.target.value } : b
                    )
                  )
                }
              />
              <label className="qe-checkbox">
                <input
                  type="checkbox"
                  checked={blank.caseSensitive}
                  onChange={(e) =>
                    setBlanks((prev) =>
                      prev.map((b, i) =>
                        i === idx
                          ? { ...b, caseSensitive: e.target.checked }
                          : b
                      )
                    )
                  }
                />
                Case sensitive
              </label>
              {blanks.length > 1 && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    setBlanks((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setBlanks((prev) => [
                ...prev,
                { acceptedText: "", caseSensitive: false },
              ])
            }
          >
            <AppIcon name="plus" size={14} /> Add Blank
          </Button>
        </div>
      )}

      <div className="form-field">
        <label htmlFor="qe-gen-feedback">General Explanation / Feedback (Optional)</label>
        <textarea
          id="qe-gen-feedback"
          rows={2}
          className="form-control"
          placeholder="Shown to students during review according to quiz settings..."
          value={generalFeedback}
          onChange={(e) => setGeneralFeedback(e.target.value)}
        />
      </div>

      <div className="form-actions">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" disabled={saving} onClick={handleSubmit}>
          {saving ? "Saving..." : submitLabel}
        </Button>
      </div>
    </div>
  );
}
