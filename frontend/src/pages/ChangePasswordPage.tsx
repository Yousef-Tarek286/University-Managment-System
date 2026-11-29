
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import { useAuth } from "../context/AuthContext";
import "./ChangePasswordPage.css";

type UserRole = "STUDENT" | "DOCTOR" | "ADMIN";

function normalizeRole(role?: string): UserRole {
  if (role === "DOCTOR" || role === "ADMIN" || role === "STUDENT") {
    return role;
  }
  return "STUDENT";
}

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const layoutRole = normalizeRole(authUser?.role);
  const layoutUsername = authUser?.fullName || "User";

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    // Check that the new password and confirmation match
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }

    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please log in again.");
      }

      const response = await fetch(
        "http://localhost:3000/api/auth/change-password",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            currentPassword,
            newPassword,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to change password.");
      }

      setSuccess("Password changed successfully!");

      setTimeout(() => {
        navigate("/profile");
      }, 1500);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout role={layoutRole} username={layoutUsername}>
      <div className="change-password-page">
      <div className="change-password-card">
        <h1>Change Password</h1>
        <p>Enter your current password and choose a new one.</p>

        <form onSubmit={handleSubmit}>
          <div className="password-field">
            <label>Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              required
            />
          </div>

          <div className="password-field">
            <label>New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
              required
            />
          </div>

          <div className="password-field">
            <label>Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              required
            />
          </div>

          {error && <p className="password-error">{error}</p>}
          {success && <p className="password-success">{success}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Updating..." : "Update Password"}
          </button>

          <button
            type="button"
            className="back-button"
            onClick={() => navigate("/profile")}
            disabled={loading}
          >
            Back to Profile
          </button>
        </form>
      </div>
      </div>
    </MainLayout>
  );
}
