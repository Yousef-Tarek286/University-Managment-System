import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getHomeRouteForRole } from "../../utils/navigation";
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
}

const NAV_LINKS: Record<UserRole, NavItem[]> = {
  STUDENT: [
    { label: "Dashboard", path: "/dashboard" },
    { label: "Course Catalog", path: "/courses" },
    { label: "My Courses", path: "/my-courses" },
    { label: "Profile", path: "/profile" },
    { label: "Change Password", path: "/change-password" },
  ],
  DOCTOR: [
    { label: "Dashboard", path: "/dashboard" },
    { label: "My Courses", path: "/doctor/courses" },
    { label: "Course Catalog", path: "/courses" },
    { label: "Profile", path: "/profile" },
    { label: "Change Password", path: "/change-password" },
  ],
  ADMIN: [
    { label: "Manage Users", path: "/admin/users" },
    { label: "Manage Courses", path: "/admin/courses" },
    { label: "Course Catalog", path: "/courses" },
    { label: "Profile", path: "/profile" },
    { label: "Change Password", path: "/change-password" },
  ],
};

function MainLayout({ role, username, children }: MainLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("theme") === "dark";
  });

  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();

  useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className={`main-layout ${darkMode ? "dark" : ""}`}>
      <header className="navbar">
        <div className="navbar-left">
          <button
            className="icon-btn sidebar-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle sidebar"
            title="Toggle sidebar"
          >
            ☰
          </button>

          <div
            className="brand"
            onClick={() => navigate(getHomeRouteForRole(role))}
            style={{ cursor: "pointer" }}
            title="Go to Home"
          >
            <img
              src="/unilogo.png"
              alt="University Logo"
              className="university-logo"
            />
            <span className="brand-title">UniPortal</span>
          </div>
        </div>

        <div className="user-info">
          <button
            className="icon-btn theme-toggle"
            onClick={() => setDarkMode(!darkMode)}
            aria-label="Toggle night mode"
            title={darkMode ? "Switch to Light Mode" : "Switch to Night Mode"}
          >
            <span className="material-symbols-outlined">
              {darkMode ? "light_mode" : "dark_mode"}
            </span>
          </button>

          <div
            className="user-badge"
            onClick={() => navigate("/profile")}
            style={{ cursor: "pointer" }}
            title="View Profile"
          >
            <span className="user-avatar">
              {username.charAt(0).toUpperCase()}
            </span>
            <span className="user-name">{username}</span>
          </div>

          <button className="logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <div className="layout-body">
        <aside className={`sidebar ${sidebarOpen ? "open" : "collapsed"}`}>
          <div className="sidebar-role-badge">{role}</div>

          <nav className="sidebar-nav">
            {NAV_LINKS[role].map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <button
                  key={item.path}
                  className={`nav-link ${isActive ? "active" : ""}`}
                  onClick={() => navigate(item.path)}
                >
                  <span className="nav-dot" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}

export default MainLayout;
