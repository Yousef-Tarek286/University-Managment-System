import { useEffect, useState, type FormEvent } from "react";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import Button from "../components/layout/common/Button";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import {
  getUsers,
  createUser,
  updateUserStatus,
  type ManagedUser,
} from "../services/userService";
import "./AdminUsersPage.css";

type Tab = "all" | "create" | "activation";
type UserRole = "STUDENT" | "DOCTOR";
type LayoutRole = "STUDENT" | "DOCTOR" | "ADMIN";

function normalizeRole(role?: string): LayoutRole {
  if (role === "DOCTOR" || role === "ADMIN" || role === "STUDENT") {
    return role;
  }
  return "ADMIN";
}

const getErrorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as {
      response?: { data?: { message?: string } };
    }).response;

    if (response?.data?.message) {
      return response.data.message;
    }
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
};

function getRoleBadgeClass(role: string): string {
  switch (role) {
    case "STUDENT":
      return "badge-code";
    case "DOCTOR":
      return "badge-brass";
    default:
      return "badge-neutral";
  }
}

const DEPARTMENTS = ["ITCS", "Engineering", "Medicine"] as const;

function generateSecurePassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = upper + lower + digits + symbols;

  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);

  const chars = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];

  for (let i = 4; i < length; i++) {
    chars.push(all[bytes[i] % all.length]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const layoutRole = normalizeRole(currentUser?.role);
  const layoutUsername = currentUser?.fullName || "Administrator";

  const [activeTab, setActiveTab] = useState<Tab>("all");
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [uploadingUserId, setUploadingUserId] = useState<number | null>(null);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "STUDENT" as UserRole,
    department: "ITCS",
  });
  const [autoPassword, setAutoPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);

  const loadUsers = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getUsers(search, roleFilter);
      setUsers(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [search, roleFilter]);

  const handleFormChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleCreateUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const userData = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        department: form.department.trim(),
      };

      const createdRes = await createUser(userData);
      const generatedId =
        createdRes?.user?.studentNumber || createdRes?.user?.employeeNumber;

      setSuccess(
        `Account created for ${form.fullName.trim()}${
          generatedId ? ` (${generatedId})` : ""
        }${autoPassword ? ` — Temporary password: ${form.password}` : "."}`
      );

      setForm({
        fullName: "",
        email: "",
        password: "",
        role: "STUDENT",
        department: "ITCS",
      });
      setAutoPassword(false);
      setCopiedPassword(false);

      await loadUsers();
      setActiveTab("all");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (selectedUser: ManagedUser) => {
    const newStatus = !selectedUser.isActive;
    const action = newStatus ? "activate" : "deactivate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${selectedUser.fullName}'s account?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await updateUserStatus(selectedUser.id, newStatus);

      setUsers((previousUsers) =>
        previousUsers.map((item) =>
          item.id === selectedUser.id
            ? { ...item, isActive: newStatus }
            : item
        )
      );

      setSuccess(
        `${selectedUser.fullName}'s account was ${
          newStatus ? "activated" : "deactivated"
        }.`
      );
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const activeUsers = users.filter((item) => item.isActive);
  const activeCount = activeUsers.length;
  const inactiveCount = users.length - activeCount;

  const switchTab = (tab: Tab) => {
    setActiveTab(tab);
    setError("");
    setSuccess("");
  };

  return (
    <MainLayout role={layoutRole} username={layoutUsername}>
      <div className="page-container">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">User Management</h1>
            <p className="page-subtitle">
              Provision student and faculty accounts, search directory records,
              and control account activation.
            </p>
          </div>
        </header>

        <section className="users-stats" aria-label="Directory summary">
          <div className="stat-card">
            <span className="stat-label">Total users</span>
            <strong>{users.length}</strong>
          </div>

          <div className="stat-card">
            <span className="stat-label">Active accounts</span>
            <strong className="stat-active">{activeCount}</strong>
          </div>

          <div className="stat-card">
            <span className="stat-label">Inactive accounts</span>
            <strong className="stat-inactive">{inactiveCount}</strong>
          </div>
        </section>

        <div>
          <nav className="segmented-tabs" aria-label="User management views">
            <button
              type="button"
              className={`segmented-tab ${activeTab === "all" ? "active" : ""}`}
              onClick={() => switchTab("all")}
            >
              All Users
            </button>

            <button
              type="button"
              className={`segmented-tab ${activeTab === "create" ? "active" : ""}`}
              onClick={() => switchTab("create")}
            >
              Create Account
            </button>

            <button
              type="button"
              className={`segmented-tab ${activeTab === "activation" ? "active" : ""}`}
              onClick={() => switchTab("activation")}
            >
              Activation
            </button>
          </nav>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        {activeTab === "all" && (
          <Card
            title="Directory"
            subtitle="Search and inspect registered student, doctor, and administrator accounts."
          >
            <div className="users-filters">
              <input
                type="text"
                className="form-control"
                placeholder="Search by name or email..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <select
                className="form-control"
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
                aria-label="Filter by role"
              >
                <option value="">All roles</option>
                <option value="STUDENT">Students</option>
                <option value="DOCTOR">Doctors</option>
                <option value="ADMIN">Administrators</option>
              </select>
            </div>

            {loading ? (
              <LoadingSpinner message="Loading users..." />
            ) : (
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID Number</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Department</th>
                      <th>Status</th>
                      <th>Profile Picture</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {activeUsers.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="empty-users-cell">
                          No active users match the current filter.
                        </td>
                      </tr>
                    ) : (
                      activeUsers.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <span className="badge badge-code">
                              {item.studentNumber || item.employeeNumber || "—"}
                            </span>
                          </td>
                          <td>
                            <strong>{item.fullName}</strong>
                          </td>
                          <td>{item.email}</td>
                          <td>
                            <span
                              className={`badge ${getRoleBadgeClass(item.role)}`}
                            >
                              {item.role}
                            </span>
                          </td>
                          <td>{item.department || "—"}</td>
                          <td>
                            <span
                              className={`badge badge-pill ${
                                item.isActive ? "badge-success" : "badge-danger"
                              }`}
                            >
                              {item.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              {(item as any).avatarUrl ? (
                                <img
                                  src={(item as any).avatarUrl}
                                  alt={item.fullName}
                                  style={{
                                    width: "28px",
                                    height: "28px",
                                    borderRadius: "50%",
                                    objectFit: "cover",
                                  }}
                                />
                              ) : null}
                              <label
                                className="btn btn-secondary btn-sm"
                                style={{
                                  cursor: uploadingUserId === item.id ? "not-allowed" : "pointer",
                                  opacity: uploadingUserId === item.id ? 0.6 : 1,
                                }}
                              >
                                {uploadingUserId === item.id ? "Uploading..." : "Set PFP"}
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={uploadingUserId === item.id}
                                  style={{ display: "none" }}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    try {
                                      setUploadingUserId(item.id);
                                      setError("");
                                      setSuccess("");
                                      const formData = new FormData();
                                      formData.append("avatar", file);
                                      const res = await api.patch<{
                                        user?: { avatarUrl?: string | null };
                                      }>(`/users/${item.id}/avatar`, formData, {
                                        headers: {
                                          "Content-Type": "multipart/form-data",
                                        },
                                      });
                                      setUsers((prev) =>
                                        prev.map((u) =>
                                          u.id === item.id
                                            ? {
                                                ...u,
                                                avatarUrl:
                                                  res.data.user?.avatarUrl ?? null,
                                              }
                                            : u
                                        )
                                      );
                                      setSuccess(`Updated PFP for ${item.fullName}.`);
                                    } catch (err) {
                                      setError(getErrorMessage(err));
                                    } finally {
                                      setUploadingUserId(null);
                                    }
                                  }}
                                />
                              </label>
                              {(item as any).avatarUrl && (
                                <Button
                                  variant="danger"
                                  size="sm"
                                  disabled={uploadingUserId === item.id}
                                  onClick={async () => {
                                    try {
                                      setUploadingUserId(item.id);
                                      setError("");
                                      setSuccess("");
                                      await api.delete(`/users/${item.id}/avatar`);
                                      setUsers((prev) =>
                                        prev.map((u) =>
                                          u.id === item.id
                                            ? { ...u, avatarUrl: null }
                                            : u
                                        )
                                      );
                                      setSuccess(`Removed PFP for ${item.fullName}.`);
                                    } catch (err) {
                                      setError(getErrorMessage(err));
                                    } finally {
                                      setUploadingUserId(null);
                                    }
                                  }}
                                >
                                  Remove
                                </Button>
                              )}
                            </div>
                          </td>
                          <td>
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={item.id === currentUser?.id}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Remove ${item.fullName} from the active directory?`
                                  )
                                ) {
                                  handleStatusChange(item);
                                }
                              }}
                            >
                              {item.id === currentUser?.id
                                ? "Current User"
                                : "Remove"}
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}

        {activeTab === "create" && (
          <Card
            title="Create New Account"
            subtitle="Register a new student or faculty doctor account."
            className="create-user-card"
          >
            <form onSubmit={handleCreateUser} className="form-grid">
              <div className="form-field">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  name="fullName"
                  className="form-control"
                  value={form.fullName}
                  onChange={handleFormChange}
                  placeholder="Enter full name"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="email">Email address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  className="form-control"
                  value={form.email}
                  onChange={handleFormChange}
                  placeholder="Enter email address"
                  required
                />
              </div>

              <div className="form-field">
                <div className="password-label-row">
                  <label htmlFor="password">Initial password</label>
                  <label className="auto-pass-toggle">
                    <input
                      type="checkbox"
                      checked={autoPassword}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setAutoPassword(checked);
                        setCopiedPassword(false);
                        setForm((prev) => ({
                          ...prev,
                          password: checked ? generateSecurePassword() : "",
                        }));
                      }}
                    />
                    <span>Auto-generate</span>
                  </label>
                </div>

                {autoPassword ? (
                  <div className="generated-password-row">
                    <input
                      id="password"
                      name="password"
                      type="text"
                      className="form-control"
                      value={form.password}
                      readOnly
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setCopiedPassword(false);
                        setForm((prev) => ({
                          ...prev,
                          password: generateSecurePassword(),
                        }));
                      }}
                    >
                      Regenerate
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard?.writeText(form.password);
                        setCopiedPassword(true);
                      }}
                    >
                      {copiedPassword ? "Copied" : "Copy"}
                    </Button>
                  </div>
                ) : (
                  <input
                    id="password"
                    name="password"
                    type="password"
                    className="form-control"
                    minLength={8}
                    value={form.password}
                    onChange={handleFormChange}
                    placeholder="At least 8 characters"
                    required
                  />
                )}
              </div>

              <div className="form-field">
                <label htmlFor="role">Account role</label>
                <select
                  id="role"
                  name="role"
                  className="form-control"
                  value={form.role}
                  onChange={handleFormChange}
                >
                  <option value="STUDENT">Student</option>
                  <option value="DOCTOR">Doctor</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="department">Department</label>
                <select
                  id="department"
                  name="department"
                  className="form-control"
                  value={form.department}
                  onChange={handleFormChange}
                  required
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>University ID</label>
                <input
                  className="form-control"
                  value="Auto-generated (STU/DOC-YYYY-ID)"
                  disabled
                  readOnly
                />
              </div>

              <div className="form-actions full-width">
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? "Creating account..." : "Create Account"}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {activeTab === "activation" && (
          <Card
            title="Account Activation"
            subtitle="Enable or suspend sign-in access for university accounts."
          >
            <div className="users-filters">
              <input
                type="text"
                className="form-control"
                placeholder="Search by name or email..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <select
                className="form-control"
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
                aria-label="Filter by role"
              >
                <option value="">All roles</option>
                <option value="STUDENT">Students</option>
                <option value="DOCTOR">Doctors</option>
                <option value="ADMIN">Administrators</option>
              </select>
            </div>

            {loading ? (
              <LoadingSpinner message="Loading accounts..." />
            ) : users.length === 0 ? (
              <div className="empty-state">
                <p>No accounts match the current filter.</p>
              </div>
            ) : (
              <div className="activation-list">
                {users.map((item) => (
                  <div className="activation-item" key={item.id}>
                    <div className="activation-user">
                      <div className="activation-user-top">
                        <strong>{item.fullName}</strong>
                        <span className={`badge ${getRoleBadgeClass(item.role)}`}>
                          {item.role}
                        </span>
                        <span
                          className={`badge badge-pill ${
                            item.isActive ? "badge-success" : "badge-danger"
                          }`}
                        >
                          {item.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <span className="activation-email">{item.email}</span>
                    </div>

                    <Button
                      variant={item.isActive ? "danger" : "primary"}
                      size="sm"
                      disabled={item.id === currentUser?.id}
                      onClick={() => handleStatusChange(item)}
                    >
                      {item.id === currentUser?.id
                        ? "Current User"
                        : item.isActive
                          ? "Deactivate"
                          : "Activate"}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </MainLayout>
  );
}

export default AdminUsersPage;
