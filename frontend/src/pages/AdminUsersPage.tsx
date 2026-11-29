import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getUsers,
  createUser,
  updateUserStatus,
  type ManagedUser,
} from "../services/userService";
import "./AdminUsersPage.css";

type Tab = "all" | "create" | "activation";
type UserRole = "STUDENT" | "DOCTOR";

const getErrorMessage = (error: unknown): string => {
  if (
    typeof error === "object" &&
    error !== null &&
    "response" in error
  ) {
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

function AdminUsersPage() {
  const { user: currentUser } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>("all");
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "STUDENT" as UserRole,
    department: "",
    studentNumber: "",
    employeeNumber: "",
  });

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
        ...(form.role === "STUDENT"
          ? { studentNumber: form.studentNumber.trim() }
          : { employeeNumber: form.employeeNumber.trim() }),
      };

      await createUser(userData);

      setSuccess("Account created successfully.");

      setForm({
        fullName: "",
        email: "",
        password: "",
        role: "STUDENT",
        department: "",
        studentNumber: "",
        employeeNumber: "",
      });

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
        `${selectedUser.fullName}'s account was ${newStatus ? "activated" : "deactivated"}.`
      );
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const activeCount = users.filter((item) => item.isActive).length;
  const inactiveCount = users.length - activeCount;

  return (
    <div className="admin-users-page">
      <header className="users-header">
        <div>
          <p className="users-eyebrow">ADMINISTRATION</p>
          <h1>User Management</h1>
          <p className="users-subtitle">
            Create accounts, manage users, and control account access.
          </p>
        </div>
      </header>

      <section className="users-stats">
        <div className="stat-card">
          <span className="stat-label">Total users</span>
          <strong>{users.length}</strong>
        </div>

        <div className="stat-card">
          <span className="stat-label">Active accounts</span>
          <strong>{activeCount}</strong>
        </div>

        <div className="stat-card">
          <span className="stat-label">Inactive accounts</span>
          <strong>{inactiveCount}</strong>
        </div>
      </section>

      <nav className="users-tabs">
        <button
          className={activeTab === "all" ? "active" : ""}
          onClick={() => {
            setActiveTab("all");
            setError("");
            setSuccess("");
          }}
        >
          All Users
        </button>

        <button
          className={activeTab === "create" ? "active" : ""}
          onClick={() => {
            setActiveTab("create");
            setError("");
            setSuccess("");
          }}
        >
          Create Account
        </button>

        <button
          className={activeTab === "activation" ? "active" : ""}
          onClick={() => {
            setActiveTab("activation");
            setError("");
            setSuccess("");
          }}
        >
          Activation
        </button>
      </nav>

      {error && (
        <div className="users-message error-message">
          {error}
        </div>
      )}

      {success && (
        <div className="users-message success-message">
          {success}
        </div>
      )}

      {activeTab === "all" && (
        <section className="users-panel">
          <div className="panel-heading">
            <div>
              <h2>All Users</h2>
              <p>Search and view registered accounts.</p>
            </div>
          </div>

          <div className="users-filters">
            <input
              type="text"
              placeholder="Search by name or email..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="">All roles</option>
              <option value="STUDENT">Students</option>
              <option value="DOCTOR">Doctors</option>
              <option value="ADMIN">Administrators</option>
            </select>
          </div>

          {loading ? (
            <p className="users-placeholder">Loading users...</p>
          ) : (
            <div className="users-table-wrapper">
              <table className="users-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="empty-users">
                        No users found.
                      </td>
                    </tr>
                  ) : (
                    users.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.fullName}</strong>
                        </td>
                        <td>{item.email}</td>
                        <td>
                          <span className={`role-label ${item.role.toLowerCase()}`}>
                            {item.role}
                          </span>
                        </td>
                        <td>{item.department || "—"}</td>
                        <td>
                          <span
                            className={`status-label ${
                              item.isActive ? "status-active" : "status-inactive"
                            }`}
                          >
                            {item.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === "create" && (
        <section className="users-panel create-panel">
          <div className="panel-heading">
            <div>
              <h2>Create New Account</h2>
              <p>Register a new student or doctor.</p>
            </div>
          </div>

          <form onSubmit={handleCreateUser} className="create-user-form">
            <div className="form-field">
              <label htmlFor="fullName">Full name</label>
              <input
                id="fullName"
                name="fullName"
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
                value={form.email}
                onChange={handleFormChange}
                placeholder="Enter email address"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="password">Initial password</label>
              <input
                id="password"
                name="password"
                type="password"
                minLength={8}
                value={form.password}
                onChange={handleFormChange}
                placeholder="At least 8 characters"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="role">Account role</label>
              <select
                id="role"
                name="role"
                value={form.role}
                onChange={handleFormChange}
              >
                <option value="STUDENT">Student</option>
                <option value="DOCTOR">Doctor</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="department">Department</label>
              <input
                id="department"
                name="department"
                value={form.department}
                onChange={handleFormChange}
                placeholder="Enter department"
              />
            </div>

            {form.role === "STUDENT" ? (
              <div className="form-field">
                <label htmlFor="studentNumber">Student number</label>
                <input
                  id="studentNumber"
                  name="studentNumber"
                  value={form.studentNumber}
                  onChange={handleFormChange}
                  placeholder="Enter student number"
                  required
                />
              </div>
            ) : (
              <div className="form-field">
                <label htmlFor="employeeNumber">Employee number</label>
                <input
                  id="employeeNumber"
                  name="employeeNumber"
                  value={form.employeeNumber}
                  onChange={handleFormChange}
                  placeholder="Enter employee number"
                  required
                />
              </div>
            )}

            <div className="form-actions">
              <button type="submit" disabled={saving}>
                {saving ? "Creating account..." : "Create Account"}
              </button>
            </div>
          </form>
        </section>
      )}

      {activeTab === "activation" && (
        <section className="users-panel">
          <div className="panel-heading">
            <div>
              <h2>Account Activation</h2>
              <p>Control which accounts can access the system.</p>
            </div>
          </div>

          <div className="users-filters">
            <input
              type="text"
              placeholder="Search by name or email..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="">All roles</option>
              <option value="STUDENT">Students</option>
              <option value="DOCTOR">Doctors</option>
              <option value="ADMIN">Administrators</option>
            </select>
          </div>

          {loading ? (
            <p className="users-placeholder">Loading accounts...</p>
          ) : (
            <div className="activation-list">
              {users.length === 0 ? (
                <p className="users-placeholder">No accounts found.</p>
              ) : (
                users.map((item) => (
                  <div className="activation-item" key={item.id}>
                    <div className="activation-user">
                      <strong>{item.fullName}</strong>
                      <span>{item.email}</span>
                      <small>
                        {item.role} · {item.isActive ? "Active" : "Inactive"}
                      </small>
                    </div>

                    <button
                      className={
                        item.isActive
                          ? "deactivate-button"
                          : "activate-button"
                      }
                      disabled={item.id === currentUser?.id}
                      title={
                        item.id === currentUser?.id
                          ? "You cannot deactivate your own account"
                          : undefined
                      }
                      onClick={() => handleStatusChange(item)}
                    >
                      {item.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default AdminUsersPage;