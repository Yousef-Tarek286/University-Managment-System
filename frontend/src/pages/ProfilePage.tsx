import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import Button from "../components/layout/common/Button";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "./ProfilePage.css";

type UserRole = "STUDENT" | "DOCTOR" | "ADMIN";

function normalizeRole(role?: string): UserRole {
  if (role === "DOCTOR" || role === "ADMIN" || role === "STUDENT") {
    return role;
  }
  return "STUDENT";
}

type UserProfile = {
  id: number;
  fullName: string;
  email: string;
  role: string;
  isActive: boolean;
};

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const layoutRole = normalizeRole(authUser?.role);
  const layoutUsername = authUser?.fullName || "User";

  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) {
          throw new Error("Please log in to view your profile.");
        }

        const res = await api.get<{ user: UserProfile }>("/auth/me");
        setUser(res.data.user);
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? err.response?.data?.message || "Failed to load profile."
          : err instanceof Error
            ? err.message
            : "Something went wrong.";
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  return (
    <MainLayout role={layoutRole} username={layoutUsername}>
      <div className="page-container">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">My Profile</h1>
            <p className="page-subtitle">
              View your university account details, assigned role, and security
              settings.
            </p>
          </div>
          <div className="page-header-actions">
            <Button
              variant="primary"
              onClick={() => navigate("/change-password")}
            >
              Change Password
            </Button>
          </div>
        </header>

        {loading ? (
          <LoadingSpinner message="Loading profile..." />
        ) : error ? (
          <Card title="Profile Unavailable">
            <div className="alert alert-error">{error}</div>
          </Card>
        ) : !user ? (
          <div className="empty-state">
            <p>No profile information found.</p>
          </div>
        ) : (
          <div className="profile-layout">
            <Card className="profile-identity-card">
              <div className="profile-identity-banner">
                <div className="profile-avatar">
                  {user.fullName.charAt(0).toUpperCase()}
                </div>
                <div className="profile-identity-text">
                  <h2>{user.fullName}</h2>
                  <p>{user.email}</p>
                  <div className="profile-badges">
                    <span className="badge badge-code">{user.role}</span>
                    <span
                      className={`badge badge-pill ${
                        user.isActive ? "badge-success" : "badge-danger"
                      }`}
                    >
                      {user.isActive ? "Active Account" : "Inactive"}
                    </span>
                  </div>
                </div>
              </div>
            </Card>

            <Card
              title="Account Information"
              subtitle="Directory fields synchronized with the university registrar."
            >
              <dl className="profile-details-grid">
                {[
                  ["Full Name", user.fullName],
                  ["Email Address", user.email],
                  ["Account ID", `#${user.id}`],
                  ["Role", user.role],
                  ["Status", user.isActive ? "Active" : "Inactive"],
                ].map(([label, value]) => (
                  <div className="profile-detail-item" key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
