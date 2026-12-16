
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./AuditLogsPage.css";

type AuditAction =
  | "LOGIN"
  | "LOGIN_FAILED"
  | "USER_CREATED"
  | "USER_DEACTIVATED"
  | "COURSE_ARCHIVED";

type AuditLog = {
  id: number;
  userId: number | null;
  action: AuditAction;
  entityType: string | null;
  entityId: number | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  user: {
    id: number;
    fullName: string;
    email: string;
    role: string;
  } | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type Filters = {
  action: string;
  startDate: string;
  endDate: string;
};

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/+$/, "");

const ACTIONS: { value: AuditAction; label: string }[] = [
  { value: "LOGIN", label: "Successful Login" },
  { value: "LOGIN_FAILED", label: "Failed Login" },
  { value: "USER_CREATED", label: "User Created" },
  { value: "USER_DEACTIVATED", label: "User Deactivated" },
  { value: "COURSE_ARCHIVED", label: "Course Archived" },
];

const EMPTY_FILTERS: Filters = {
  action: "",
  startDate: "",
  endDate: "",
};

const initialPagination: Pagination = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
};

const AuditLogsPage = () => {
  const { token, user } = useAuth();

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] =
    useState<Filters>(EMPTY_FILTERS);

  const [pagination, setPagination] =
    useState<Pagination>(initialPagination);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchAuditLogs = useCallback(
    async (signal: AbortSignal) => {
      if (!token) {
        setError("You must be logged in to view audit logs.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
        });

        if (appliedFilters.action) {
          params.set("action", appliedFilters.action);
        }

        if (appliedFilters.startDate) {
          params.set("startDate", appliedFilters.startDate);
        }

        if (appliedFilters.endDate) {
          params.set("endDate", appliedFilters.endDate);
        }

        const response = await fetch(
          `${API_BASE_URL}/admin/audit-logs?${params.toString()}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            signal,
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Failed to retrieve audit logs."
          );
        }

        setLogs(result.data || []);
        setPagination(result.pagination || initialPagination);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        setLogs([]);
        setPagination(initialPagination);
        setError(
          err instanceof Error
            ? err.message
            : "An unexpected error occurred."
        );
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [token, page, limit, appliedFilters]
  );

  useEffect(() => {
    const controller = new AbortController();

    fetchAuditLogs(controller.signal);

    return () => controller.abort();
  }, [fetchAuditLogs]);

  const handleFilterChange = (
    field: keyof Filters,
    value: string
  ) => {
    setFilters((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const applyFilters = () => {
    if (
      filters.startDate &&
      filters.endDate &&
      filters.startDate > filters.endDate
    ) {
      setError("Start date cannot be after end date.");
      return;
    }

    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setPage(1);
    setError("");
  };

  const getActor = (log: AuditLog) => {
    if (log.user) {
      return log.user.fullName;
    }

    const attemptedEmail = log.details?.attemptedEmail;

    if (typeof attemptedEmail === "string") {
      return attemptedEmail;
    }

    return log.userId ? `User #${log.userId}` : "Unknown account";
  };

  const getActionLabel = (action: string) => {
    return (
      ACTIONS.find((item) => item.value === action)?.label ||
      action.replaceAll("_", " ")
    );
  };

  if (user && user.role !== "ADMIN") {
    return (
      <div className="audit-access-denied">
        <h2>Access denied</h2>
        <p>Only administrators can access audit logs.</p>
        <Link to="/">Return to dashboard</Link>
      </div>
    );
  }

  return (
    <div className="audit-page">
      <div className="audit-container">
        <header className="audit-header">
          <div>
            <h1>Audit Logs</h1>
            <p>
              Review important security and administrative activity.
            </p>
          </div>

          <Link className="audit-back" to="/admin/courses">
            ← Back to Admin
          </Link>
        </header>

        <section className="audit-card">
          <h2>Filter activity</h2>

          <div className="audit-filters">
            <div className="audit-field">
              <label htmlFor="audit-action">Action</label>
              <select
                id="audit-action"
                value={filters.action}
                onChange={(e) =>
                  handleFilterChange("action", e.target.value)
                }
              >
                <option value="">All actions</option>

                {ACTIONS.map((action) => (
                  <option key={action.value} value={action.value}>
                    {action.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="audit-field">
              <label htmlFor="audit-start-date">Start date</label>
              <input
                id="audit-start-date"
                type="date"
                value={filters.startDate}
                onChange={(e) =>
                  handleFilterChange("startDate", e.target.value)
                }
              />
            </div>

            <div className="audit-field">
              <label htmlFor="audit-end-date">End date</label>
              <input
                id="audit-end-date"
                type="date"
                value={filters.endDate}
                onChange={(e) =>
                  handleFilterChange("endDate", e.target.value)
                }
              />
            </div>
          </div>

          <div className="audit-actions">
            <button
              className="audit-button primary"
              onClick={applyFilters}
              type="button"
            >
              Apply filters
            </button>

            <button
              className="audit-button"
              onClick={clearFilters}
              type="button"
            >
              Clear filters
            </button>

            <button
              className="audit-button"
              onClick={() => {
                setPage(1);
                setAppliedFilters({ ...filters });
              }}
              type="button"
              disabled={loading}
            >
              Refresh
            </button>
          </div>
        </section>

        {error && (
          <div className="audit-error" role="alert">
            {error}
          </div>
        )}

        <section className="audit-card">
          <h2>Activity records</h2>

          {loading ? (
            <div className="audit-empty">
              Loading audit logs...
            </div>
          ) : logs.length === 0 ? (
            <div className="audit-empty">
              No audit records found for the selected filters.
            </div>
          ) : (
            <div className="audit-table-wrapper">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Performed by</th>
                    <th>Affected entity</th>
                    <th>Date & time</th>
                    <th>IP address</th>
                    <th>Details</th>
                  </tr>
                </thead>

                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td>
                        <span
                          className={`audit-badge ${
                            log.action === "LOGIN_FAILED"
                              ? "failed"
                              : log.action === "LOGIN"
                                ? "login"
                                : ""
                          }`}
                        >
                          {getActionLabel(log.action)}
                        </span>
                      </td>

                      <td>
                        <strong>{getActor(log)}</strong>

                        {log.user?.role && (
                          <div className="audit-muted">
                            {log.user.role}
                          </div>
                        )}
                      </td>

                      <td>
                        {log.entityType
                          ? `${log.entityType} #${log.entityId ?? "—"}`
                          : "—"}
                      </td>

                      <td>
                        {new Date(log.createdAt).toLocaleString()}
                      </td>

                      <td>{log.ipAddress || "—"}</td>

                      <td>
                        {log.details &&
                        Object.keys(log.details).length > 0 ? (
                          <details className="audit-details">
                            <summary>View details</summary>
                            <pre>
                              {JSON.stringify(log.details, null, 2)}
                            </pre>
                          </details>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="audit-pagination">
            <span className="audit-muted">
              {pagination.total} total records
            </span>

            <div className="audit-actions">
              <select
                aria-label="Records per page"
                className="audit-button"
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
              >
                <option value={10}>10 per page</option>
                <option value={20}>20 per page</option>
                <option value={50}>50 per page</option>
                <option value={100}>100 per page</option>
              </select>

              <button
                className="audit-button"
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </button>

              <span>
                Page {page} of {Math.max(pagination.totalPages, 1)}
              </span>

              <button
                className="audit-button"
                type="button"
                disabled={
                  page >= pagination.totalPages || loading
                }
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AuditLogsPage;
