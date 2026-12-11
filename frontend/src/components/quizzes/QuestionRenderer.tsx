import { QuestionAttachmentPreview } from "./QuestionAttachmentPreview";
import type { AttemptTakingQuestion, SavedAnswerValue } from "../../types/quiz";

interface QuestionRendererProps {
  question: AttemptTakingQuestion;
  answer: SavedAnswerValue | undefined;
  onChange: (next: SavedAnswerValue) => void;
}

export function QuestionRenderer({
  question,
  answer,
  onChange,
}: QuestionRendererProps) {
  const qType = question.questionType;

  const renderFillBlankPrompt = () => {
    const blankCount = question.config?.blankCount || 1;
    const blanks =
      answer?.answerJson?.blanks && Array.isArray(answer.answerJson.blanks)
        ? answer.answerJson.blanks
        : Array(blankCount).fill("");

    const parts = question.questionText.split(/(\{\{\d+\}\})/g);
    const hasInlineTokens = parts.some((p) => /^\{\{\d+\}\}$/.test(p));

    const updateBlank = (idx: number, value: string) => {
      const nextBlanks = Array.from({ length: blankCount }, (_, i) =>
        i === idx ? value : blanks[i] || ""
      );
      onChange({
        questionId: question.id,
        answerJson: { blanks: nextBlanks },
      });
    };

    if (hasInlineTokens) {
      return (
        <div className="taker-fill-inline">
          {parts.map((part, i) => {
            const match = part.match(/^\{\{(\d+)\}\}$/);
            if (match) {
              const blankIdx = Math.max(0, Number(match[1]) - 1);
              return (
                <input
                  key={i}
                  type="text"
                  className="taker-inline-blank-input"
                  aria-label={`Blank ${blankIdx + 1}`}
                  placeholder={`Blank ${blankIdx + 1}`}
                  value={blanks[blankIdx] || ""}
                  onChange={(e) => updateBlank(blankIdx, e.target.value)}
                />
              );
            }
            return <span key={i}>{part}</span>;
          })}
        </div>
      );
    }

    return (
      <>
        <p className="taker-question-prompt">{question.questionText}</p>
        <div className="taker-blanks-stack">
          {Array.from({ length: blankCount }, (_, idx) => (
            <div key={idx} className="form-field">
              <label>Blank {idx + 1}</label>
              <input
                type="text"
                className="form-control"
                placeholder={`Enter answer for blank ${idx + 1}...`}
                value={blanks[idx] || ""}
                onChange={(e) => updateBlank(idx, e.target.value)}
              />
            </div>
          ))}
        </div>
      </>
    );
  };

  const countWords = (text: string) => {
    const trimmed = text.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  };

  return (
    <div className="taker-question-body">
      {qType !== "FILL_BLANK" && (
        <p className="taker-question-prompt">{question.questionText}</p>
      )}

      <QuestionAttachmentPreview
        questionId={question.id}
        attachmentUrl={question.attachmentUrl}
        attachmentName={question.attachmentName}
      />

      {(qType === "MCQ_SINGLE" || qType === "TRUE_FALSE") && (
        <div className="taker-options">
          {question.options.map((opt) => {
            const selected = answer?.selectedOptionId === opt.id;
            return (
              <label
                key={opt.id}
                className={`taker-option-label ${selected ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name={`q-${question.id}`}
                  checked={selected}
                  onChange={() =>
                    onChange({
                      questionId: question.id,
                      selectedOptionId: opt.id,
                    })
                  }
                />
                <span>{opt.optionText}</span>
              </label>
            );
          })}
        </div>
      )}

      {qType === "MCQ_MULTI" && (
        <div className="taker-options">
          <div className="taker-type-hint">Select all answers that apply.</div>
          {question.options.map((opt) => {
            const selectedIds = answer?.answerJson?.selectedOptionIds || [];
            const checked = selectedIds.includes(opt.id);
            return (
              <label
                key={opt.id}
                className={`taker-option-label ${checked ? "selected" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    const nextIds = e.target.checked
                      ? [...selectedIds, opt.id]
                      : selectedIds.filter((id) => id !== opt.id);
                    onChange({
                      questionId: question.id,
                      answerJson: { selectedOptionIds: nextIds },
                    });
                  }}
                />
                <span>{opt.optionText}</span>
              </label>
            );
          })}
        </div>
      )}

      {qType === "SHORT_ANSWER" && (
        <div className="form-field">
          <input
            type="text"
            className="form-control"
            placeholder="Type your concise answer..."
            value={answer?.answerText || ""}
            onChange={(e) =>
              onChange({
                questionId: question.id,
                answerText: e.target.value,
              })
            }
          />
        </div>
      )}

      {qType === "NUMERICAL" && (
        <div className="taker-numerical-row">
          <input
            type="number"
            step="any"
            className="form-control"
            placeholder="Enter numeric value..."
            value={answer?.answerText || ""}
            onChange={(e) =>
              onChange({
                questionId: question.id,
                answerText: e.target.value,
              })
            }
          />
          {question.config?.unit && (
            <span className="taker-unit-badge">{question.config.unit}</span>
          )}
        </div>
      )}

      {qType === "ESSAY" && (
        <div className="form-field">
          <textarea
            rows={7}
            className="form-control"
            placeholder="Write your response clearly..."
            value={answer?.answerText || ""}
            onChange={(e) =>
              onChange({
                questionId: question.id,
                answerText: e.target.value,
              })
            }
          />
          <div className="taker-essay-meta">
            <span>Words: {countWords(answer?.answerText || "")}</span>
            {question.config?.minWords !== null &&
              question.config?.minWords !== undefined && (
                <span>Min: {question.config.minWords}</span>
              )}
            {question.config?.maxWords !== null &&
              question.config?.maxWords !== undefined && (
                <span>Max: {question.config.maxWords}</span>
              )}
          </div>
        </div>
      )}

      {qType === "MATCHING" && (
        <div className="taker-matching-list">
          {question.options.map((promptOpt) => {
            const matches = answer?.answerJson?.matches || {};
            const currentVal = matches[String(promptOpt.id)] || "";
            return (
              <div
                key={promptOpt.id}
                className={`taker-matching-row ${currentVal ? "selected" : ""}`}
              >
                <div className="taker-matching-prompt">
                  {promptOpt.optionText}
                </div>
                <select
                  className="form-control"
                  value={currentVal}
                  onChange={(e) => {
                    onChange({
                      questionId: question.id,
                      answerJson: {
                        matches: {
                          ...matches,
                          [String(promptOpt.id)]: e.target.value,
                        },
                      },
                    });
                  }}
                >
                  <option value="">Choose match...</option>
                  {question.matchChoices.map((choice, cIdx) => (
                    <option key={cIdx} value={choice}>
                      {choice}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      )}

      {qType === "FILL_BLANK" && renderFillBlankPrompt()}
    </div>
  );
}
