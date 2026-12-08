import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/useTheme";
import { getHomeRouteForRole } from "../../utils/navigation";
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
    { label: "Calendar", path: "/calendar", icon: "catalog" },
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
  const { user, logout } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    (user as any)?.avatarUrl || null
  );
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const loadAvatar = () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      fetch("http://localhost:3000/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.user) {
            setAvatarUrl(data.user.avatarUrl || null);
          }
        })
        .catch(() => {});
    };
    loadAvatar();
    window.addEventListener("user-updated", loadAvatar);
    return () => window.removeEventListener("user-updated", loadAvatar);
  }, [user?.id]);
  const [notifications, setNotifications] = useState<
    { id: number; title: string; message: string; isRead: boolean }[]
  >([]);

  useEffect(() => {
    const uid = user?.id || 1;
    fetch(`http://localhost:3000/api/notifications?userId=${uid}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setNotifications(data);
      })
      .catch(() => {});
  }, [user?.id]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAsRead = async (id: number) => {
    await fetch(`http://localhost:3000/api/notifications/${id}/read`, {
      method: "PATCH",
    });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  };

  const markAllAsRead = async () => {
    const uid = user?.id || 1;
    await fetch(`http://localhost:3000/api/notifications/read-all?userId=${uid}`, {
      method: "PATCH",
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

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
              className="icon-btn notif-btn"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              title="Notifications"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {unreadCount > 0 && (
                <span className="notif-badge">{unreadCount}</span>
              )}
            </button>

            {notifOpen && (
              <div className="notif-dropdown">
                <div className="notif-header">
                  <span>Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className="notif-mark-all"
                      onClick={markAllAsRead}
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="notif-list">
                  {notifications.length === 0 ? (
                    <p className="notif-empty">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`notif-item ${n.isRead ? "read" : "unread"}`}
                        onClick={() => !n.isRead && markAsRead(n.id)}
                      >
                        <div className="notif-title">{n.title}</div>
                        <div className="notif-msg">{n.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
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
            <span className="user-avatar" style={{ overflow: "hidden" }}>
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={username}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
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
