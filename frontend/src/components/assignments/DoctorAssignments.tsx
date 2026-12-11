
import { useEffect, useState } from "react";
import axios from "axios";
import type {
  Assignment,
  AssignmentSubmission,
} from "../../types/assignment";
import {
  createAssignment,
  getCourseAssignments,
  getAssignmentSubmissions,
  getSubmissionDownloadUrl,
} from "../../services/assignmentService";
import "./DoctorAssignments.css";

interface Props {
  courseId: number;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message || fallback;
  }

  return error instanceof Error ? error.message : fallback;
}

function formatDate(date: string): string {
  return new Date(date).toLocaleString();
}

function DoctorAssignments({ courseId }: Props) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [maxScore, setMaxScore] = useState("100");
  const [creating, setCreating] = useState(false);

  const [selectedAssignmentId, setSelectedAssignmentId] = useState<
    number | null
  >(null);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [submissionsError, setSubmissionsError] = useState<string | null>(
    null
  );

  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const fetchAssignments = async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await getCourseAssignments(courseId);
      setAssignments(data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load assignments."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
  }, [courseId]);

  const handleCreateAssignment = async () => {
    if (!title.trim() || !dueDate || !maxScore) {
      setError("Please complete all required fields.");
      return;
    }

    const score = Number(maxScore);
    const parsedDate = new Date(dueDate);

    if (!Number.isFinite(score) || score <= 0) {
      setError("Maximum score must be a positive number.");
      return;
    }

    if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
      setError("The deadline must be in the future.");
      return;
    }

    try {
      setCreating(true);
      setError(null);
      setSuccess(null);

      await createAssignment(courseId, {
        title: title.trim(),
        description: description.trim(),
        dueDate: parsedDate.toISOString(),
        maxScore: score,
      });

      setTitle("");
      setDescription("");
      setDueDate("");
      setMaxScore("100");
      setShowForm(false);
      setSuccess("Assignment created successfully.");

      await fetchAssignments();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to create assignment."));
    } finally {
      setCreating(false);
    }
  };

  const handleViewSubmissions = async (assignmentId: number) => {
    if (selectedAssignmentId === assignmentId) {
      setSelectedAssignmentId(null);
      setSubmissions([]);
      return;
    }

    try {
      setSelectedAssignmentId(assignmentId);
      setSubmissions([]);
      setSubmissionsError(null);
      setSubmissionsLoading(true);

      const data = await getAssignmentSubmissions(assignmentId);
      setSubmissions(data);
    } catch (err) {
      setSubmissionsError(
        getErrorMessage(err, "Failed to load submissions.")
      );
    } finally {
      setSubmissionsLoading(false);
    }
  };

  const handleDownload = async (submissionId: number) => {
    try {
      setDownloadingId(submissionId);

      const result = await getSubmissionDownloadUrl(submissionId);

      window.open(
        result.downloadUrl,
        "_blank",
        "noopener,noreferrer"
      );
    } catch (err) {
      setError(
        getErrorMessage(err, "Failed to download the submission.")
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section className="doctor-assignments">
      <div className="assignments-header">
        <div>
          <h2>Assignments</h2>
          <p>Create assignments and review student submissions.</p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setShowForm((previous) => !previous);
            setError(null);
          }}
        >
          {showForm ? "Cancel" : "Create Assignment"}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {showForm && (
        <div className="assignment-form">
          <h3>New Assignment</h3>

          <div className="form-field">
            <label htmlFor="assignment-title">Title</label>
            <input
              id="assignment-title"
              className="form-control"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Assignment title"
            />
          </div>

          <div className="form-field">
            <label htmlFor="assignment-description">Description</label>
            <textarea
              id="assignment-description"
              className="form-control"
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Assignment instructions"
            />
          </div>

          <div className="form-field">
            <label htmlFor="assignment-deadline">Deadline</label>
            <input
              id="assignment-deadline"
              type="datetime-local"
              className="form-control"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              min={(() => {
                const now = new Date();
                now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
                return now.toISOString().slice(0, 16);
              })()}
            />
          </div>

          <div className="form-field">
            <label htmlFor="assignment-score">Maximum Score</label>
            <input
              id="assignment-score"
              type="number"
              min="1"
              step="any"
              className="form-control"
              value={maxScore}
              onChange={(event) => setMaxScore(event.target.value)}
            />
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowForm(false)}
              disabled={creating}
            >
              Cancel
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCreateAssignment}
              disabled={creating}
            >
              {creating ? "Creating..." : "Create Assignment"}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p>Loading assignments...</p>
      ) : assignments.length === 0 ? (
        <div className="empty-state">
          <p>No assignments have been created for this course.</p>
        </div>
      ) : (
        <div className="assignments-list">
          {assignments.map((assignment) => (
            <article key={assignment.id} className="assignment-card">
              <h3>{assignment.title}</h3>

              {assignment.description && (
                <p>{assignment.description}</p>
              )}

              <p>
                <strong>Deadline:</strong> {formatDate(assignment.dueDate)}
              </p>

              <p>
                <strong>Maximum score:</strong> {assignment.maxScore}
              </p>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleViewSubmissions(assignment.id)}
              >
                {selectedAssignmentId === assignment.id
                  ? "Hide Submissions"
                  : "View Submissions"}
              </button>

              {selectedAssignmentId === assignment.id && (
                <div className="assignment-submissions">
                  <h4>Student Submissions</h4>

                  {submissionsLoading ? (
                    <p>Loading submissions...</p>
                  ) : submissionsError ? (
                    <div className="alert alert-error">
                      {submissionsError}
                    </div>
                  ) : submissions.length === 0 ? (
                    <p>No students have submitted this assignment yet.</p>
                  ) : (
                    <div className="submissions-list">
                      {submissions.map((submission) => (
                        <div
                          key={submission.id}
                          className="submission-card"
                        >
                          <strong>
                            {submission.student?.fullName ||
                              "Unknown student"}
                          </strong>

                          <p>
                            {submission.student?.studentNumber ||
                              submission.student?.email ||
                              "No student details"}
                          </p>

                          <p>
                            Submitted: {formatDate(submission.submittedAt)}
                          </p>

                          {submission.textContent && (
                            <p className="submission-text">
                              {submission.textContent}
                            </p>
                          )}

                          {submission.hasFile && (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={() => handleDownload(submission.id)}
                              disabled={downloadingId === submission.id}
                            >
                              {downloadingId === submission.id
                                ? "Preparing download..."
                                : `Download ${submission.fileName || "File"}`}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default DoctorAssignments;
