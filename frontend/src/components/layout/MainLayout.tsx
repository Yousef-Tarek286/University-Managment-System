import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/useTheme";
import { getHomeRouteForRole } from "../../utils/navigation";
import { AppIcon, type IconName } from "./common/AppIcon";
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
    { label: "Course Catalog", path: "/courses", icon: "catalog" },
    { label: "My Courses", path: "/my-courses", icon: "courses" },
    { label: "Profile", path: "/profile", icon: "profile" },
    { label: "Change Password", path: "/change-password", icon: "lock" },
  ],
  DOCTOR: [
    { label: "Dashboard", path: "/dashboard", icon: "dashboard" },
    { label: "Assigned Courses", path: "/doctor/courses", icon: "courses" },
    { label: "Course Catalog", path: "/courses", icon: "catalog" },
    { label: "Profile", path: "/profile", icon: "profile" },
    { label: "Change Password", path: "/change-password", icon: "lock" },
  ],
  ADMIN: [
    { label: "Manage Users", path: "/admin/users", icon: "users" },
    { label: "Manage Courses", path: "/admin/courses", icon: "courses" },
    { label: "Course Catalog", path: "/courses", icon: "catalog" },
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
  const { logout } = useAuth();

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
            <img
              src="/unilogo.png"
              alt="University Logo"
              className="university-logo"
            />
            <span className="brand-title">UniPortal</span>
          </button>
        </div>

        <div className="user-info">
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
              {username.charAt(0).toUpperCase()}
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
                  onClick={() => navigate(item.path)}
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
