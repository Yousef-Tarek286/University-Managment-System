import AppError from "../utils/AppError.js";

export const QUESTION_TYPES = new Set([
  "MCQ_SINGLE",
  "MCQ_MULTI",
  "TRUE_FALSE",
  "SHORT_ANSWER",
  "NUMERICAL",
  "ESSAY",
  "MATCHING",
  "FILL_BLANK",
]);

export const GRADING_METHODS = new Set(["HIGHEST", "AVERAGE", "FIRST", "LAST"]);

export const REVIEW_VISIBILITY = new Set([
  "IMMEDIATE",
  "AFTER_SUBMIT",
  "AFTER_CLOSE",
  "MANUAL_RELEASE",
  "NEVER",
]);

export function normalizeQuestionType(rawType) {
  if (!rawType) return "MCQ_SINGLE";
  const upper = String(rawType).trim().toUpperCase();
  if (upper === "MCQ") return "MCQ_SINGLE";
  if (!QUESTION_TYPES.has(upper)) {
    throw new AppError(`Unsupported questionType: ${rawType}`, 400);
  }
  return upper;
}

function roundMarks(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Validates and normalizes a single question payload (for Question Bank or inline Quiz creation).
 */
export function validateQuestionInput(rawQuestion, indexLabel = "Question") {
  if (!rawQuestion || typeof rawQuestion !== "object") {
    throw new AppError(`${indexLabel} payload must be an object`, 400);
  }

  const questionText =
    typeof rawQuestion.questionText === "string"
      ? rawQuestion.questionText.trim()
      : "";
  if (!questionText) {
    throw new AppError(`${indexLabel} text is required`, 400);
  }

  const questionType = normalizeQuestionType(rawQuestion.questionType);
  const defaultMarks = Number(rawQuestion.defaultMarks ?? rawQuestion.marks ?? 1);
  if (!Number.isFinite(defaultMarks) || defaultMarks <= 0) {
    throw new AppError(`${indexLabel} marks must be greater than 0`, 400);
  }

  const title =
    typeof rawQuestion.title === "string" && rawQuestion.title.trim()
      ? rawQuestion.title.trim()
      : null;

  const generalFeedback =
    typeof rawQuestion.generalFeedback === "string" &&
    rawQuestion.generalFeedback.trim()
      ? rawQuestion.generalFeedback.trim()
      : null;

  const attachmentUrl =
    typeof rawQuestion.attachmentUrl === "string" &&
    rawQuestion.attachmentUrl.trim()
      ? rawQuestion.attachmentUrl.trim()
      : null;

  const attachmentName =
    typeof rawQuestion.attachmentName === "string" &&
    rawQuestion.attachmentName.trim()
      ? rawQuestion.attachmentName.trim()
      : null;

  const rawConfig =
    rawQuestion.config && typeof rawQuestion.config === "object"
      ? rawQuestion.config
      : {};

  let normalizedOptions = [];
  let normalizedConfig = null;

  if (questionType === "MCQ_SINGLE" || questionType === "TRUE_FALSE") {
    const rawOptions = Array.isArray(rawQuestion.options)
      ? rawQuestion.options
      : [];
    if (rawOptions.length < 2) {
      throw new AppError(`${indexLabel} must have at least 2 options`, 400);
    }

    normalizedOptions = rawOptions.map((opt, optIdx) => {
      const optionText =
        typeof opt?.optionText === "string" ? opt.optionText.trim() : "";
      if (!optionText) {
        throw new AppError(
          `${indexLabel}, Option ${optIdx + 1} text is required`,
          400
        );
      }
      return {
        optionText,
        isCorrect: Boolean(opt.isCorrect),
        matchText: null,
        fraction: opt.isCorrect ? 1 : 0,
        feedback:
          typeof opt.feedback === "string" && opt.feedback.trim()
            ? opt.feedback.trim()
            : null,
        orderIndex: optIdx,
      };
    });

    const correctCount = normalizedOptions.filter((o) => o.isCorrect).length;
    if (correctCount !== 1) {
      throw new AppError(
        `${indexLabel} (${questionType}) must have exactly one correct option`,
        400
      );
    }
  } else if (questionType === "MCQ_MULTI") {
    const rawOptions = Array.isArray(rawQuestion.options)
      ? rawQuestion.options
      : [];
    if (rawOptions.length < 2) {
      throw new AppError(`${indexLabel} must have at least 2 options`, 400);
    }

    normalizedOptions = rawOptions.map((opt, optIdx) => {
      const optionText =
        typeof opt?.optionText === "string" ? opt.optionText.trim() : "";
      if (!optionText) {
        throw new AppError(
          `${indexLabel}, Option ${optIdx + 1} text is required`,
          400
        );
      }
      return {
        optionText,
        isCorrect: Boolean(opt.isCorrect),
        matchText: null,
        fraction: opt.fraction !== undefined ? Number(opt.fraction) : null,
        feedback:
          typeof opt.feedback === "string" && opt.feedback.trim()
            ? opt.feedback.trim()
            : null,
        orderIndex: optIdx,
      };
    });

    if (!normalizedOptions.some((o) => o.isCorrect)) {
      throw new AppError(
        `${indexLabel} must have at least one correct option`,
        400
      );
    }

    normalizedConfig = {
      allowPartialCredit:
        rawConfig.allowPartialCredit !== undefined
          ? Boolean(rawConfig.allowPartialCredit)
          : true,
    };
  } else if (questionType === "SHORT_ANSWER") {
    const acceptedFromConfig = Array.isArray(rawConfig.acceptedAnswers)
      ? rawConfig.acceptedAnswers
          .map((item) => (typeof item === "string" ? item.trim() : ""))
          .filter(Boolean)
      : [];
    const rawOptions = Array.isArray(rawQuestion.options)
      ? rawQuestion.options
      : [];

    if (rawOptions.length > 0) {
      normalizedOptions = rawOptions.map((opt, optIdx) => {
        const optionText =
          typeof opt?.optionText === "string" ? opt.optionText.trim() : "";
        if (!optionText) {
          throw new AppError(
            `${indexLabel}, Accepted answer ${optIdx + 1} cannot be empty`,
            400
          );
        }
        return {
          optionText,
          isCorrect: true,
          matchText: null,
          fraction: 1,
          feedback:
            typeof opt.feedback === "string" && opt.feedback.trim()
              ? opt.feedback.trim()
              : null,
          orderIndex: optIdx,
        };
      });
    } else if (acceptedFromConfig.length > 0) {
      normalizedOptions = acceptedFromConfig.map((text, optIdx) => ({
        optionText: text,
        isCorrect: true,
        matchText: null,
        fraction: 1,
        feedback: null,
        orderIndex: optIdx,
      }));
    } else {
      throw new AppError(
        `${indexLabel} (SHORT_ANSWER) must define at least one accepted answer`,
        400
      );
    }

    normalizedConfig = {
      caseSensitive: Boolean(rawConfig.caseSensitive),
      trimWhitespace:
        rawConfig.trimWhitespace !== undefined
          ? Boolean(rawConfig.trimWhitespace)
          : true,
    };
  } else if (questionType === "NUMERICAL") {
    const correctValue = Number(rawConfig.correctValue);
    if (!Number.isFinite(correctValue)) {
      throw new AppError(
        `${indexLabel} (NUMERICAL) requires a valid numeric correctValue`,
        400
      );
    }
    const tolerance =
      rawConfig.tolerance !== undefined ? Number(rawConfig.tolerance) : 0;
    if (!Number.isFinite(tolerance) || tolerance < 0) {
      throw new AppError(
        `${indexLabel} (NUMERICAL) tolerance must be 0 or greater`,
        400
      );
    }
    const unit =
      typeof rawConfig.unit === "string" && rawConfig.unit.trim()
        ? rawConfig.unit.trim()
        : null;

    normalizedConfig = {
      correctValue,
      tolerance,
      unit,
    };
  } else if (questionType === "ESSAY") {
    const minWords =
      rawConfig.minWords !== undefined && rawConfig.minWords !== null && rawConfig.minWords !== ""
        ? Number(rawConfig.minWords)
        : null;
    const maxWords =
      rawConfig.maxWords !== undefined && rawConfig.maxWords !== null && rawConfig.maxWords !== ""
        ? Number(rawConfig.maxWords)
        : null;
    if (minWords !== null && (!Number.isInteger(minWords) || minWords < 0)) {
      throw new AppError(`${indexLabel} minWords must be a non-negative integer`, 400);
    }
    if (maxWords !== null && (!Number.isInteger(maxWords) || maxWords <= 0)) {
      throw new AppError(`${indexLabel} maxWords must be a positive integer`, 400);
    }
    if (minWords !== null && maxWords !== null && maxWords < minWords) {
      throw new AppError(`${indexLabel} maxWords cannot be less than minWords`, 400);
    }

    normalizedConfig = {
      minWords,
      maxWords,
      rubric:
        typeof rawConfig.rubric === "string" && rawConfig.rubric.trim()
          ? rawConfig.rubric.trim()
          : null,
    };
  } else if (questionType === "MATCHING") {
    const rawOptions = Array.isArray(rawQuestion.options)
      ? rawQuestion.options
      : [];
    if (rawOptions.length < 2) {
      throw new AppError(
        `${indexLabel} (MATCHING) must have at least 2 prompt/match pairs`,
        400
      );
    }

    normalizedOptions = rawOptions.map((opt, optIdx) => {
      const optionText =
        typeof opt?.optionText === "string" ? opt.optionText.trim() : "";
      const matchText =
        typeof opt?.matchText === "string" ? opt.matchText.trim() : "";
      if (!optionText || !matchText) {
        throw new AppError(
          `${indexLabel}, Pair ${optIdx + 1} requires both prompt and matching answer`,
          400
        );
      }
      return {
        optionText,
        isCorrect: true,
        matchText,
        fraction: null,
        feedback:
          typeof opt.feedback === "string" && opt.feedback.trim()
            ? opt.feedback.trim()
            : null,
        orderIndex: optIdx,
      };
    });
  } else if (questionType === "FILL_BLANK") {
    const rawBlanks = Array.isArray(rawConfig.blanks) ? rawConfig.blanks : [];
    if (rawBlanks.length === 0) {
      throw new AppError(
        `${indexLabel} (FILL_BLANK) must define at least one blank`,
        400
      );
    }

    const blanks = rawBlanks.map((blank, bIdx) => {
      const acceptedAnswers = Array.isArray(blank?.acceptedAnswers)
        ? blank.acceptedAnswers
            .map((a) => (typeof a === "string" ? a.trim() : ""))
            .filter(Boolean)
        : [];
      if (acceptedAnswers.length === 0) {
        throw new AppError(
          `${indexLabel}, Blank ${bIdx + 1} requires at least one accepted answer`,
          400
        );
      }
      return {
        index: bIdx + 1,
        acceptedAnswers,
        caseSensitive: Boolean(blank?.caseSensitive),
      };
    });

    normalizedConfig = {
      blanks,
      allowPartialCredit:
        rawConfig.allowPartialCredit !== undefined
          ? Boolean(rawConfig.allowPartialCredit)
          : true,
    };
  }

  return {
    title,
    questionText,
    questionType,
    defaultMarks,
    attachmentUrl,
    attachmentName,
    generalFeedback,
    config: normalizedConfig,
    options: normalizedOptions,
  };
}

/**
 * Grades a single question against a student answer object.
 * Never trusts scores or correctness flags from the client.
 */
export function gradeSingleQuestion(question, studentAnswer, maxMarksOverride = null) {
  const maxMarks = Number(
    maxMarksOverride ?? question.marks ?? question.defaultMarks ?? 1
  );
  const qType = normalizeQuestionType(question.questionType);
  const options = Array.isArray(question.options) ? question.options : [];
  const config =
    question.config && typeof question.config === "object" ? question.config : {};

  if (!studentAnswer) {
    if (qType === "ESSAY") {
      return {
        selectedOptionId: null,
        answerText: null,
        answerJson: null,
        isCorrect: null,
        awardedMarks: 0,
        needsManualGrading: true,
      };
    }
    return {
      selectedOptionId: null,
      answerText: null,
      answerJson: null,
      isCorrect: false,
      awardedMarks: 0,
      needsManualGrading: false,
    };
  }

  if (qType === "MCQ_SINGLE" || qType === "TRUE_FALSE") {
    const selectedOptionId = Number(
      studentAnswer.selectedOptionId ??
        studentAnswer.answerJson?.selectedOptionId ??
        0
    );
    const matched = options.find((o) => o.id === selectedOptionId) || null;
    const isCorrect = Boolean(matched?.isCorrect);
    return {
      selectedOptionId: matched ? matched.id : null,
      answerText: null,
      answerJson: null,
      isCorrect,
      awardedMarks: isCorrect ? maxMarks : 0,
      needsManualGrading: false,
    };
  }

  if (qType === "MCQ_MULTI") {
    const rawIds = Array.isArray(studentAnswer.selectedOptionIds)
      ? studentAnswer.selectedOptionIds
      : Array.isArray(studentAnswer.answerJson?.selectedOptionIds)
        ? studentAnswer.answerJson.selectedOptionIds
        : [];
    const validIds = new Set(options.map((o) => o.id));
    const selectedSet = new Set(
      rawIds.map((id) => Number(id)).filter((id) => validIds.has(id))
    );
    const correctIds = new Set(options.filter((o) => o.isCorrect).map((o) => o.id));

    let correctSelected = 0;
    let wrongSelected = 0;
    for (const id of selectedSet) {
      if (correctIds.has(id)) correctSelected += 1;
      else wrongSelected += 1;
    }

    const allowPartialCredit = config.allowPartialCredit !== false;
    const exactMatch =
      correctIds.size > 0 &&
      selectedSet.size === correctIds.size &&
      correctSelected === correctIds.size;

    let awardedMarks = 0;
    if (exactMatch) {
      awardedMarks = maxMarks;
    } else if (allowPartialCredit && correctIds.size > 0) {
      const fraction = Math.max(
        0,
        (correctSelected - wrongSelected) / correctIds.size
      );
      awardedMarks = roundMarks(maxMarks * fraction);
    }

    return {
      selectedOptionId: null,
      answerText: null,
      answerJson: { selectedOptionIds: Array.from(selectedSet) },
      isCorrect: exactMatch,
      awardedMarks,
      needsManualGrading: false,
    };
  }

  if (qType === "SHORT_ANSWER") {
    const rawText =
      typeof studentAnswer.answerText === "string"
        ? studentAnswer.answerText
        : "";
    const trimWhitespace = config.trimWhitespace !== false;
    const caseSensitive = Boolean(config.caseSensitive);

    const normalize = (val) => {
      let v = trimWhitespace ? val.trim() : val;
      if (!caseSensitive) v = v.toLowerCase();
      return v;
    };

    const normalizedInput = normalize(rawText);
    const acceptedList = options
      .filter((o) => o.isCorrect)
      .map((o) => normalize(o.optionText));

    const isCorrect =
      normalizedInput.length > 0 && acceptedList.includes(normalizedInput);

    return {
      selectedOptionId: null,
      answerText: rawText,
      answerJson: null,
      isCorrect,
      awardedMarks: isCorrect ? maxMarks : 0,
      needsManualGrading: false,
    };
  }

  if (qType === "NUMERICAL") {
    const rawText =
      studentAnswer.answerText !== undefined && studentAnswer.answerText !== null
        ? String(studentAnswer.answerText).trim()
        : "";
    const numericVal = rawText === "" ? NaN : Number(rawText);
    const target = Number(config.correctValue);
    const tolerance = Math.abs(Number(config.tolerance ?? 0));

    const isCorrect =
      Number.isFinite(numericVal) &&
      Number.isFinite(target) &&
      Math.abs(numericVal - target) <= tolerance + 1e-9;

    return {
      selectedOptionId: null,
      answerText: rawText || null,
      answerJson: null,
      isCorrect,
      awardedMarks: isCorrect ? maxMarks : 0,
      needsManualGrading: false,
    };
  }

  if (qType === "ESSAY") {
    const rawText =
      typeof studentAnswer.answerText === "string"
        ? studentAnswer.answerText
        : "";
    // Preserve existing manual grade if already graded during a regrade pass
    const alreadyManuallyGraded =
      studentAnswer.gradedAt !== undefined && studentAnswer.gradedAt !== null;

    if (alreadyManuallyGraded) {
      const preservedMarks = Math.min(
        maxMarks,
        Math.max(0, Number(studentAnswer.awardedMarks ?? 0))
      );
      return {
        selectedOptionId: null,
        answerText: rawText,
        answerJson: null,
        isCorrect: studentAnswer.isCorrect ?? preservedMarks >= maxMarks,
        awardedMarks: preservedMarks,
        needsManualGrading: false,
      };
    }

    return {
      selectedOptionId: null,
      answerText: rawText,
      answerJson: null,
      isCorrect: null,
      awardedMarks: 0,
      needsManualGrading: true,
    };
  }

  if (qType === "MATCHING") {
    const submittedMatches =
      studentAnswer.answerJson?.matches &&
      typeof studentAnswer.answerJson.matches === "object"
        ? studentAnswer.answerJson.matches
        : studentAnswer.matches && typeof studentAnswer.matches === "object"
          ? studentAnswer.matches
          : {};

    const cleanMatches = {};
    let correctCount = 0;

    for (const opt of options) {
      const key = String(opt.id);
      const chosen =
        typeof submittedMatches[key] === "string"
          ? submittedMatches[key].trim()
          : "";
      if (chosen) cleanMatches[key] = chosen;
      if (chosen && opt.matchText && chosen === opt.matchText.trim()) {
        correctCount += 1;
      }
    }

    const totalPairs = options.length;
    const isCorrect = totalPairs > 0 && correctCount === totalPairs;
    const awardedMarks =
      totalPairs > 0
        ? roundMarks(maxMarks * (correctCount / totalPairs))
        : 0;

    return {
      selectedOptionId: null,
      answerText: null,
      answerJson: { matches: cleanMatches },
      isCorrect,
      awardedMarks,
      needsManualGrading: false,
    };
  }

  if (qType === "FILL_BLANK") {
    const blanks = Array.isArray(config.blanks) ? config.blanks : [];
    const submittedBlanks = Array.isArray(studentAnswer.answerJson?.blanks)
      ? studentAnswer.answerJson.blanks
      : Array.isArray(studentAnswer.blanks)
        ? studentAnswer.blanks
        : [];

    const cleanBlanks = blanks.map((_, idx) =>
      typeof submittedBlanks[idx] === "string" ? submittedBlanks[idx] : ""
    );

    let matchedBlanks = 0;
    blanks.forEach((blank, idx) => {
      const raw = cleanBlanks[idx].trim();
      if (!raw) return;
      const caseSensitive = Boolean(blank.caseSensitive);
      const val = caseSensitive ? raw : raw.toLowerCase();
      const accepted = (blank.acceptedAnswers || []).map((a) =>
        caseSensitive ? String(a).trim() : String(a).trim().toLowerCase()
      );
      if (accepted.includes(val)) {
        matchedBlanks += 1;
      }
    });

    const totalBlanks = blanks.length;
    const isExact = totalBlanks > 0 && matchedBlanks === totalBlanks;
    const allowPartialCredit = config.allowPartialCredit !== false;

    let awardedMarks = 0;
    if (isExact) {
      awardedMarks = maxMarks;
    } else if (allowPartialCredit && totalBlanks > 0) {
      awardedMarks = roundMarks(maxMarks * (matchedBlanks / totalBlanks));
    }

    return {
      selectedOptionId: null,
      answerText: null,
      answerJson: { blanks: cleanBlanks },
      isCorrect: isExact,
      awardedMarks,
      needsManualGrading: false,
    };
  }

  return {
    selectedOptionId: null,
    answerText: null,
    answerJson: null,
    isCorrect: false,
    awardedMarks: 0,
    needsManualGrading: false,
  };
}

/**
 * Grades all questions in a quiz/attempt and returns totals + pending manual flag.
 */
export function gradeAttemptQuestions(attemptQuestions, submittedAnswers = []) {
  const answerByQuestionId = new Map();
  for (const ans of submittedAnswers) {
    const qId = Number(ans?.questionId);
    if (Number.isInteger(qId) && qId > 0) {
      answerByQuestionId.set(qId, ans);
    }
  }

  let score = 0;
  let maxScore = 0;
  let correctCount = 0;
  let hasManualQuestions = false;

  const gradedAnswers = attemptQuestions.map((aq) => {
    const question = aq.question ?? aq;
    const questionMarks = Number(aq.marks ?? question.defaultMarks ?? 1);
    maxScore += questionMarks;

    const studentAns = answerByQuestionId.get(question.id) ?? null;
    const result = gradeSingleQuestion(question, studentAns, questionMarks);

    score += result.awardedMarks;
    if (result.isCorrect === true) correctCount += 1;
    if (result.needsManualGrading) hasManualQuestions = true;

    return {
      questionId: question.id,
      ...result,
    };
  });

  score = roundMarks(score);
  maxScore = roundMarks(maxScore);
  const percentage =
    maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0;

  return {
    score,
    maxScore,
    totalMarks: maxScore,
    percentage,
    correctCount,
    totalQuestions: attemptQuestions.length,
    hasManualQuestions,
    gradedAnswers,
  };
}

/**
 * Computes final score across multiple submitted/graded attempts per quiz GradingMethod.
 */
export function computeAggregatedAttemptGrade(attempts = [], gradingMethod = "HIGHEST") {
  const completed = attempts.filter(
    (a) =>
      !a.isPreview &&
      (a.status === "GRADED" ||
        a.status === "SUBMITTED" ||
        a.status === "PENDING_GRADING" ||
        a.status === "EXPIRED") &&
      a.score !== null &&
      a.score !== undefined
  );

  if (completed.length === 0) return null;

  const sorted = [...completed].sort((a, b) => a.attemptNumber - b.attemptNumber);

  if (gradingMethod === "FIRST") {
    return roundMarks(sorted[0].score);
  }
  if (gradingMethod === "LAST") {
    return roundMarks(sorted[sorted.length - 1].score);
  }
  if (gradingMethod === "AVERAGE") {
    const sum = sorted.reduce((acc, a) => acc + Number(a.score || 0), 0);
    return roundMarks(sum / sorted.length);
  }
  // HIGHEST
  return roundMarks(Math.max(...sorted.map((a) => Number(a.score || 0))));
}

/**
 * Determines whether a review attribute (score, correct answers, feedback) is visible to a student.
 */
export function isReviewVisible(visibility, quiz, attempt, now = new Date()) {
  if (!visibility) return false;
  if (visibility === "NEVER") return false;
  if (visibility === "IMMEDIATE" || visibility === "AFTER_SUBMIT") {
    return attempt.status !== "IN_PROGRESS";
  }
  if (visibility === "AFTER_CLOSE") {
    return now >= new Date(quiz.endDate) || quiz.status === "CLOSED";
  }
  if (visibility === "MANUAL_RELEASE") {
    return Boolean(attempt.isReleased);
  }
  return false;
}

/**
 * Sanitizes a question + AttemptQuestion optionOrder for an active student attempt (NEVER leaks answer key).
 */
export function sanitizeQuestionForTaking(attemptQuestion) {
  const q = attemptQuestion.question;
  const qType = normalizeQuestionType(q.questionType);
  const rawOptions = Array.isArray(q.options) ? q.options : [];
  const optionOrder = attemptQuestion.optionOrder;

  let orderedOptions = rawOptions;
  if (Array.isArray(optionOrder) && qType !== "MATCHING") {
    const byId = new Map(rawOptions.map((o) => [o.id, o]));
    const reordered = optionOrder.map((id) => byId.get(id)).filter(Boolean);
    if (reordered.length === rawOptions.length) {
      orderedOptions = reordered;
    }
  }

  let publicOptions = [];
  let matchChoices = [];
  let sanitizedConfig = null;

  if (qType === "MCQ_SINGLE" || qType === "MCQ_MULTI" || qType === "TRUE_FALSE") {
    publicOptions = orderedOptions.map((o) => ({
      id: o.id,
      optionText: o.optionText,
    }));
  } else if (qType === "MATCHING") {
    publicOptions = rawOptions.map((o) => ({
      id: o.id,
      optionText: o.optionText,
    }));
    if (
      optionOrder &&
      typeof optionOrder === "object" &&
      Array.isArray(optionOrder.matchChoices)
    ) {
      matchChoices = optionOrder.matchChoices;
    } else {
      matchChoices = rawOptions.map((o) => o.matchText).filter(Boolean);
    }
  } else if (qType === "NUMERICAL") {
    sanitizedConfig = {
      unit: q.config?.unit || null,
    };
  } else if (qType === "ESSAY") {
    sanitizedConfig = {
      minWords: q.config?.minWords ?? null,
      maxWords: q.config?.maxWords ?? null,
    };
  } else if (qType === "FILL_BLANK") {
    const blanks = Array.isArray(q.config?.blanks) ? q.config.blanks : [];
    sanitizedConfig = {
      blankCount: blanks.length,
    };
  }

  return {
    id: q.id,
    title: q.title,
    questionText: q.questionText,
    questionType: qType,
    marks: attemptQuestion.marks,
    orderIndex: attemptQuestion.orderIndex,
    isFlagged: attemptQuestion.isFlagged,
    attachmentUrl: q.attachmentUrl,
    attachmentName: q.attachmentName,
    options: publicOptions,
    matchChoices,
    config: sanitizedConfig,
  };
}
