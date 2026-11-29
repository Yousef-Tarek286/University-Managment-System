

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import { useAuth } from "../context/AuthContext";
import "./ProfilePage.css";

type UserRole = "STUDENT" | "DOCTOR" | "ADMIN";

function normalizeRole(role?: string): UserRole {
  if (role === "DOCTOR" || role === "ADMIN" || role === "STUDENT") {
    return role;
  }
  return "STUDENT";
}

type User = {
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

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Please log in to view your profile.");
        }

        const response = await fetch(
          "http://localhost:3000/api/auth/me",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to load profile.");
        }

        setUser(data.user);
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

    fetchProfile();
  }, []);

  if (loading) {
    return <p>Loading profile...</p>;
  }

  if (error) {
    return <p>{error}</p>;
  }

  if (!user) {
    return <p>No profile information found.</p>;
  }

  return (
    <MainLayout role={layoutRole} username={layoutUsername}>
      <div className="profile-page">
        <div className="profile-card">

          {/* Profile Header */}
          <div className="profile-header">
            <div className="profile-avatar">
              {user.fullName.charAt(0).toUpperCase()}
            </div>

            <h1>My Profile</h1>
            <p>{user.fullName}</p>
          </div>

          {/* Account Information */}
          <div className="profile-content">
            <h2>Account Information</h2>

            {[
              ["Full Name", user.fullName],
              ["Email", user.email],
              ["Account ID", user.id],
              ["Role", user.role],
              ["Status", user.isActive ? "Active" : "Inactive"],
            ].map(([label, value]) => (
              <div className="profile-info" key={label}>
                <p className="profile-info-label">{label}</p>
                <p className="profile-info-value">{value}</p>
              </div>
            ))}

            {/* Change Password Button */}
            <button
              type="button"
              onClick={() => navigate("/change-password")}
            >
              Change Password
            </button>
          </div>

        </div>
      </div>
    </MainLayout>
  );
}
