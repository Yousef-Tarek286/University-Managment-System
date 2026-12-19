import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/useTheme";
import { getHomeRouteForRole } from "../../utils/navigation";
import api from "../../services/api";
import { getNotifications } from "../../services/notificationService";
import { AppIcon, BrandCrest, type IconName } from "./common/AppIcon";
import "./MainLayout.css";

type UserRole = "STUDENT" | "DOCTOR" | "ADMIN";

interface MainLayoutProps {
  role: UserRole;
  username: string;
  children: React.ReactNode;
}

interface NavItem {
  label: string;
  path: string;
  icon: IconName;
}

const ROLE_LABELS: Record<UserRole, string> = {
  STUDENT: "Student workspace",
  DOCTOR: "Faculty workspace",
  ADMIN: "Administration",
};

const NAV_LINKS: Record<UserRole, NavItem[]> = {
  STUDENT: [
    { label: "Dashboard", path: "/dashboard", icon: "dashboard" },
    { label: "Calendar", path: "/calendar", icon: "catalog" },
    { label: "Course Catalog", path: "/courses", icon: "catalog" },
    { label: "My Courses", path: "/my-courses", icon: "courses" },
    { label: "GPA & Grades", path: "/gpa", icon: "chart" },
    { label: "Profile", path: "/profile", icon: "profile" },
    { label: "Change Password", path: "/change-password", icon: "lock" },
  ],
  DOCTOR: [
    { label: "Dashboard", path: "/dashboard", icon: "dashboard" },
    { label: "Calendar", path: "/calendar", icon: "catalog" },
    { label: "Assigned Courses", path: "/doctor/courses", icon: "courses" },
    { label: "Course Catalog", path: "/courses", icon: "catalog" },
    { label: "Profile", path: "/profile", icon: "profile" },
    { label: "Change Password", path: "/change-password", icon: "lock" },
  ],
  ADMIN: [
    { label: "Manage Users", path: "/admin/users", icon: "users" },
    { label: "Manage Courses", path: "/admin/courses", icon: "courses" },
    { label: "Course Catalog", path: "/courses", icon: "catalog" },
    { label: "GPA Settings", path: "/admin/gpa", icon: "chart" },
    { label: "Audit Logs", path: "/admin/audit-logs", icon: "clock" },
    { label: "Profile", path: "/profile", icon: "profile" },
    { label: "Change Password", path: "/change-password", icon: "lock" },
  ],
};

function MainLayout({ role, username, children }: MainLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth > 820 : true
  );
  const { darkMode, toggleTheme } = useTheme();

  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    (user as { avatarUrl?: string | null } | null)?.avatarUrl || null
  );
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const loadAvatar = () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      api
        .get<{ user?: { avatarUrl?: string | null } }>("/auth/me")
        .then((res) => {
          if (res.data?.user) {
            setAvatarUrl(res.data.user.avatarUrl || null);
          }
        })
        .catch(() => {});
    };
    loadAvatar();
    window.addEventListener("user-updated", loadAvatar);
    return () => window.removeEventListener("user-updated", loadAvatar);
  }, [user?.id]);
  useEffect(() => {
    const loadUnreadCount = () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      getNotifications()
        .then((data) => {
          setUnreadCount(data.filter((n) => !n.isRead).length);
        })
        .catch(() => {});
    };
    loadUnreadCount();
    window.addEventListener("notifications-updated", loadUnreadCount);
    return () =>
      window.removeEventListener("notifications-updated", loadUnreadCount);
  }, [user?.id, location.pathname]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className={`main-layout ${darkMode ? "dark" : ""}`}>
      <header className="navbar">
        <div className="navbar-left">
          <button
            type="button"
            className="icon-btn sidebar-toggle"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Toggle sidebar"
            title="Toggle navigation"
          >
            <AppIcon name="menu" size={18} />
          </button>

          <button
            type="button"
            className="brand"
            onClick={() => navigate(getHomeRouteForRole(role))}
            title="Go to Home"
          >
            <BrandCrest size={30} />
            <span className="brand-title">UniPortal</span>
          </button>
        </div>

        <div className="user-info">
          <div className="notif-wrapper">
            <button
              type="button"
              className={`icon-btn notif-btn ${
                location.pathname === "/notifications" ? "active" : ""
              }`}
              onClick={() => navigate("/notifications")}
              aria-label="Notifications"
              title="Notifications & Announcements"
            >
              <AppIcon name="bell" size={18} />
              {unreadCount > 0 && (
                <span className="notif-badge">{unreadCount}</span>
              )}
            </button>
          </div>

          <button
            type="button"
            className="icon-btn theme-toggle"
            onClick={toggleTheme}
            aria-label={
              darkMode ? "Switch to light mode" : "Switch to dark mode"
            }
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          >
            <AppIcon name={darkMode ? "sun" : "moon"} size={18} />
          </button>

          <button
            type="button"
            className="user-badge"
            onClick={() => navigate("/profile")}
            title="View Profile"
          >
            <span className="user-avatar">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={username}
                  className="user-avatar-img"
                />
              ) : (
                username.charAt(0).toUpperCase()
              )}
            </span>
            <span className="user-name">{username}</span>
          </button>

          <button type="button" className="logout-btn" onClick={handleLogout}>
            <AppIcon name="logout" size={16} />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <div className="layout-body">
        {sidebarOpen && (
          <div
            className="sidebar-backdrop"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}
        <aside className={`sidebar ${sidebarOpen ? "open" : "collapsed"}`}>
          <div className="sidebar-section-label">{ROLE_LABELS[role]}</div>

          <nav className="sidebar-nav" aria-label="Primary navigation">
            {NAV_LINKS[role].map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <button
                  type="button"
                  key={item.path}
                  className={`nav-link ${isActive ? "active" : ""}`}
                  onClick={() => {
                    navigate(item.path);
                    if (window.innerWidth <= 820) {
                      setSidebarOpen(false);
                    }
                  }}
                >
                  <AppIcon name={item.icon} size={17} className="nav-icon" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            <div className="sidebar-role-chip">
              {role.charAt(0) + role.slice(1).toLowerCase()}
            </div>
          </div>
        </aside>

        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}

export default MainLayout;
