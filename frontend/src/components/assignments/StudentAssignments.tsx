
import { useEffect, useState } from "react";
import axios from "axios";
import type { Assignment } from "../../types/assignment";
import {
  getCourseAssignments,
  submitAssignment,
  getSubmissionDownloadUrl,
} from "../../services/assignmentService";
import "./StudentAssignments.css";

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

function StudentAssignments({ courseId }: Props) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [files, setFiles] = useState<Record<number, File | null>>({});
  const [submittingId, setSubmittingId] = useState<number | null>(null);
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

  const handleSubmit = async (assignmentId: number) => {
    const file = files[assignmentId] || null;

    if (!file) {
      setError("Please select a file before submitting.");
      return;
    }

    const extension = file.name
      .slice(file.name.lastIndexOf("."))
      .toLowerCase();

    if (![".pdf", ".ppt", ".pptx"].includes(extension)) {
      setError("Only PDF and PowerPoint files are allowed.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("The maximum file size is 10 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      setSubmittingId(assignmentId);
      setError(null);
      setSuccess(null);

      await submitAssignment(assignmentId, formData);

      setFiles((previous) => ({
        ...previous,
        [assignmentId]: null,
      }));

      setSuccess("Assignment submitted successfully.");
      await fetchAssignments();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to submit assignment."));
    } finally {
      setSubmittingId(null);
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
      setError(getErrorMessage(err, "Failed to download your submission."));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section className="student-assignments">
      <div className="assignments-header">
        <div>
          <h2>Assignments</h2>
          <p>View your assignments, deadlines and submission status.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {loading ? (
        <p>Loading assignments...</p>
      ) : assignments.length === 0 ? (
        <div className="empty-state">
          <p>No assignments have been created for this course yet.</p>
        </div>
      ) : (
        <div className="assignments-list">
          {assignments.map((assignment) => {
            const ownSubmission = assignment.submissions?.[0];
            const isSubmitted = Boolean(ownSubmission);
            const isOverdue = new Date(assignment.dueDate) < new Date();

            return (
              <article key={assignment.id} className="assignment-card">
                <div className="assignment-card-header">
                  <div>
                    <h3>{assignment.title}</h3>
                    <p>
                      <strong>Deadline:</strong>{" "}
                      {formatDate(assignment.dueDate)}
                    </p>
                  </div>

                  <span
                    className={`badge ${
                      isSubmitted
                        ? "badge-success"
                        : isOverdue
                          ? "badge-danger"
                          : "badge-warning"
                    }`}
                  >
                    {isSubmitted
                      ? "Submitted"
                      : isOverdue
                        ? "Overdue"
                        : "Not submitted"}
                  </span>
                </div>

                {assignment.description && (
                  <p>{assignment.description}</p>
                )}

                <p>
                  <strong>Maximum score:</strong> {assignment.maxScore}
                </p>

                {isSubmitted && ownSubmission ? (
                  <div className="submission-status">
                    <h4>Your Submission</h4>

                    <p>
                      Submitted: {formatDate(ownSubmission.submittedAt)}
                    </p>

                    {ownSubmission.hasFile && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleDownload(ownSubmission.id)}
                        disabled={downloadingId === ownSubmission.id}
                      >
                        {downloadingId === ownSubmission.id
                          ? "Preparing download..."
                          : "Download My Submitted File"}
                      </button>
                    )}

                    {ownSubmission.score !== null && (
                      <p>
                        <strong>Score:</strong> {ownSubmission.score} /{" "}
                        {assignment.maxScore}
                      </p>
                    )}

                    {ownSubmission.feedback && (
                      <p>
                        <strong>Doctor feedback:</strong>{" "}
                        {ownSubmission.feedback}
                      </p>
                    )}
                  </div>
                ) : !isOverdue ? (
                  <div className="student-submission-form">
                    <div className="form-field">
                      <label htmlFor={`file-${assignment.id}`}>
                        Upload Your Assignment (PDF or PowerPoint, maximum 10 MB)
                      </label>

                      <input
                        id={`file-${assignment.id}`}
                        type="file"
                        accept=".pdf,.ppt,.pptx"
                        onChange={(event) => {
                          setFiles((previous) => ({
                            ...previous,
                            [assignment.id]:
                              event.target.files?.[0] || null,
                          }));
                          setError(null);
                        }}
                      />

                      {files[assignment.id] && (
                        <p>
                          Selected file: {files[assignment.id]?.name}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleSubmit(assignment.id)}
                      disabled={submittingId === assignment.id}
                    >
                      {submittingId === assignment.id
                        ? "Uploading..."
                        : "Upload Assignment"}
                    </button>
                  </div>
                ) : (
                  <p>The deadline has passed. Submissions are closed.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default StudentAssignments;

