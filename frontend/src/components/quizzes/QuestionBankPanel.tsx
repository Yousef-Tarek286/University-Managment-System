import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import Card from "../layout/common/Card";
import Button from "../layout/common/Button";
import Modal from "../layout/common/Modal";
import LoadingSpinner from "../layout/common/LoadingSpinner";
import { AppIcon } from "../layout/common/AppIcon";
import {
  createBankQuestion,
  createQuestionCategory,
  deleteBankQuestion,
  deleteQuestionCategory,
  duplicateBankQuestion,
  listBankQuestions,
  listQuestionCategories,
  updateBankQuestion,
} from "../../services/questionBankService";
import { QuestionEditor } from "./QuestionEditor";
import type {
  BankQuestion,
  QuestionCategory,
  QuestionPayload,
} from "../../types/quiz";

interface QuestionBankPanelProps {
  courseId: number;
  onQuestionsChanged?: () => void;
}

export function QuestionBankPanel({
  courseId,
  onQuestionsChanged,
}: QuestionBankPanelProps) {
  const [categories, setCategories] = useState<QuestionCategory[]>([]);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [newCategoryName, setNewCategoryName] = useState("");
  const [addingCat, setAddingCat] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<BankQuestion | null>(
    null
  );

  const loadCategories = useCallback(async () => {
    const cats = await listQuestionCategories(courseId);
    setCategories(cats);
  }, [courseId]);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listBankQuestions(courseId, {
        categoryId: selectedCategory || undefined,
        questionType: typeFilter || undefined,
        search: search.trim() || undefined,
        page,
        limit: 10,
      });
      setQuestions(res.items);
      setTotalPages(res.pagination.totalPages);
      setTotal(res.pagination.total);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to load question bank."
        : "Failed to load question bank.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [courseId, selectedCategory, typeFilter, search, page]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadCategories().catch(() => {});
    });
    return () => {
      cancelled = true;
    };
  }, [loadCategories]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadQuestions();
    });
    return () => {
      cancelled = true;
    };
  }, [loadQuestions]);

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    setAddingCat(true);
    try {
      await createQuestionCategory(courseId, { name: newCategoryName.trim() });
      setNewCategoryName("");
      await loadCategories();
      setFeedback("Category created.");
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to create category."
        : "Failed to create category.";
      setError(msg);
    } finally {
      setAddingCat(false);
    }
  };

  const handleDeleteCategory = async (catId: number) => {
    try {
      await deleteQuestionCategory(catId);
      if (selectedCategory === String(catId)) setSelectedCategory("");
      await Promise.all([loadCategories(), loadQuestions()]);
      setFeedback("Category deleted (questions moved to Uncategorized).");
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to delete category."
        : "Failed to delete category.";
      setError(msg);
    }
  };

  const handleSaveQuestion = async (payload: QuestionPayload) => {
    if (editingQuestion) {
      await updateBankQuestion(editingQuestion.id, payload);
      setFeedback("Question updated.");
    } else {
      await createBankQuestion(courseId, payload);
      setFeedback("Question added to bank.");
    }
    setEditorOpen(false);
    setEditingQuestion(null);
    await Promise.all([loadCategories(), loadQuestions()]);
    onQuestionsChanged?.();
  };

  const handleDuplicate = async (qId: number) => {
    try {
      await duplicateBankQuestion(qId);
      setFeedback("Question duplicated.");
      await Promise.all([loadCategories(), loadQuestions()]);
      onQuestionsChanged?.();
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to duplicate question."
        : "Failed to duplicate question.";
      setError(msg);
    }
  };

  const handleDeleteQuestion = async (qId: number) => {
    try {
      await deleteBankQuestion(qId);
      setFeedback("Question deleted.");
      await Promise.all([loadCategories(), loadQuestions()]);
      onQuestionsChanged?.();
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || "Failed to delete question."
        : "Failed to delete question.";
      setError(msg);
    }
  };

  return (
    <Card
      title="Course Question Bank"
      subtitle={`${total} reusable ${total === 1 ? "question" : "questions"} across ${categories.length} ${categories.length === 1 ? "category" : "categories"}`}
      actions={
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setEditingQuestion(null);
            setEditorOpen(true);
          }}
        >
          <AppIcon name="plus" size={14} /> New Question
        </Button>
      }
    >
      {feedback && (
        <div className="alert alert-success" style={{ marginBottom: 12 }}>
          {feedback}
        </div>
      )}
      {error && (
        <div className="alert alert-error" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}

      {/* Categories strip */}
      <div className="qbank-categories">
        <div className="qbank-cat-pills">
          <button
            type="button"
            className={`qbank-cat-pill ${selectedCategory === "" ? "active" : ""}`}
            onClick={() => {
              setSelectedCategory("");
              setPage(1);
            }}
          >
            All Categories
          </button>
          <button
            type="button"
            className={`qbank-cat-pill ${selectedCategory === "uncategorized" ? "active" : ""}`}
            onClick={() => {
              setSelectedCategory("uncategorized");
              setPage(1);
            }}
          >
            Uncategorized
          </button>
          {categories.map((cat) => (
            <div
              key={cat.id}
              className={`qbank-cat-pill ${selectedCategory === String(cat.id) ? "active" : ""}`}
            >
              <button
                type="button"
                className="qbank-cat-btn"
                onClick={() => {
                  setSelectedCategory(String(cat.id));
                  setPage(1);
                }}
              >
                {cat.name} ({cat._count?.questions ?? 0})
              </button>
              <button
                type="button"
                className="qbank-cat-del"
                title="Delete category"
                onClick={() => handleDeleteCategory(cat.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <div className="qbank-new-cat">
          <input
            className="form-control"
            placeholder="New category name..."
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
          />
          <Button
            variant="secondary"
            size="sm"
            disabled={addingCat || !newCategoryName.trim()}
            onClick={handleCreateCategory}
          >
            Add Category
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="qbank-filters">
        <input
          className="form-control"
          placeholder="Search question text or title..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="form-control"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Question Types</option>
          <option value="MCQ_SINGLE">MCQ (Single)</option>
          <option value="MCQ_MULTI">MCQ (Multiple)</option>
          <option value="TRUE_FALSE">True / False</option>
          <option value="SHORT_ANSWER">Short Answer</option>
          <option value="NUMERICAL">Numerical</option>
          <option value="ESSAY">Essay</option>
          <option value="MATCHING">Matching</option>
          <option value="FILL_BLANK">Fill in Blanks</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner message="Loading question bank..." />
      ) : questions.length === 0 ? (
        <div className="empty-state">
          <p>No questions match the current filters.</p>
        </div>
      ) : (
        <div className="qbank-list">
          {questions.map((q) => (
            <div key={q.id} className="qbank-item">
              <div className="qbank-item-main">
                <div className="quiz-item-badges">
                  <span className="badge badge-code">{q.questionType}</span>
                  <span className="badge badge-neutral">
                    {q.defaultMarks} pts
                  </span>
                  {q.category && (
                    <span className="badge badge-neutral">{q.category.name}</span>
                  )}
                  <span className="badge badge-neutral">
                    Used in {q.quizUsageCount ?? 0} quiz(zes)
                  </span>
                </div>
                {q.title && <strong className="qbank-item-title">{q.title}</strong>}
                <p className="qbank-item-text">{q.questionText}</p>
              </div>
              <div className="qbank-item-actions">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingQuestion(q);
                    setEditorOpen(true);
                  }}
                >
                  <AppIcon name="edit" size={14} /> Edit
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleDuplicate(q.id)}
                >
                  <AppIcon name="copy" size={14} /> Duplicate
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => handleDeleteQuestion(q.id)}
                >
                  <AppIcon name="trash" size={14} /> Delete
                </Button>
              </div>
            </div>
          ))}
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

      <Modal
        title={editingQuestion ? "Edit Bank Question" : "Create Bank Question"}
        isOpen={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditingQuestion(null);
        }}
        size="lg"
      >
        <QuestionEditor
          courseId={courseId}
          categories={categories}
          initialQuestion={editingQuestion}
          submitLabel={editingQuestion ? "Update Question" : "Add to Bank"}
          onSave={handleSaveQuestion}
          onCancel={() => {
            setEditorOpen(false);
            setEditingQuestion(null);
          }}
        />
      </Modal>
    </Card>
  );
}
