import { useEffect, useState } from "react";
import MainLayout from "../components/layout/MainLayout";
import AnnouncementFeed from "../components/announcements/AnnouncementFeed";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { AppIcon } from "../components/layout/common/AppIcon";
import { useAuth } from "../context/AuthContext";
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type NotificationItem,
} from "../services/notificationService";
import "./NotificationsPage.css";

type FilterTab = "all" | "notifications" | "announcements";

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

function NotificationsPage() {
  const { user } = useAuth();
  const role = (user?.role || "STUDENT") as "STUDENT" | "DOCTOR" | "ADMIN";
  const username = user?.fullName || "User";

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getNotifications();
      setNotifications(data);
    } catch {
      setError("Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [user?.id]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAsRead = async (id: number) => {
    try {
      await markNotificationAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      window.dispatchEvent(new Event("notifications-updated"));
    } catch {
      // ignore error
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    try {
      setMarkingAll(true);
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      window.dispatchEvent(new Event("notifications-updated"));
    } catch {
      // ignore error
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <MainLayout role={role} username={username}>
      <div className="page-container notifications-page">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">Notifications &amp; Announcements</h1>
            <p className="page-subtitle">
              Stay up to date with course announcements and system alerts.
            </p>
          </div>
          {unreadCount > 0 && (
            <div className="page-header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleMarkAllAsRead}
                disabled={markingAll}
              >
                <AppIcon name="check" size={16} />
                <span>
                  {markingAll
                    ? "Marking..."
                    : `Mark all read (${unreadCount})`}
                </span>
              </button>
            </div>
          )}
        </header>

        <div className="notif-tabs" role="tablist" aria-label="Notification views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            className={`notif-tab ${activeTab === "all" ? "active" : ""}`}
            onClick={() => setActiveTab("all")}
          >
            All
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "announcements"}
            className={`notif-tab ${activeTab === "announcements" ? "active" : ""}`}
            onClick={() => setActiveTab("announcements")}
          >
            Announcements
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "notifications"}
            className={`notif-tab ${activeTab === "notifications" ? "active" : ""}`}
            onClick={() => setActiveTab("notifications")}
          >
            Alerts
            {unreadCount > 0 && (
              <span className="notif-tab-badge">{unreadCount}</span>
            )}
          </button>
        </div>

        {(activeTab === "all" || activeTab === "notifications") && (
          <section className="notif-section">
            <div className="notif-section-header">
              <h2 className="section-heading">Recent Alerts</h2>
              {unreadCount > 0 && (
                <span className="notif-unread-pill">{unreadCount} unread</span>
              )}
            </div>

            {loading ? (
              <LoadingSpinner message="Loading notifications..." />
            ) : error ? (
              <div className="alert alert-error">{error}</div>
            ) : notifications.length === 0 ? (
              <div className="empty-state">
                <p>No notifications yet. New alerts will appear here.</p>
              </div>
            ) : (
              <div className="notif-page-list">
                {notifications.map((n) => (
                  <article
                    key={n.id}
                    className={`notif-page-card ${n.isRead ? "read" : "unread"}`}
                    onClick={() => !n.isRead && handleMarkAsRead(n.id)}
                  >
                    <div
                      className={`notif-page-icon ${n.type === "ANNOUNCEMENT" ? "type-announcement" : "type-general"}`}
                    >
                      <AppIcon
                        name={n.type === "ANNOUNCEMENT" ? "megaphone" : "alert"}
                        size={19}
                      />
                    </div>

                    <div className="notif-page-body">
                      <div className="notif-page-top">
                        <h3 className="notif-page-title">
                          {!n.isRead && (
                            <span
                              className="notif-unread-dot"
                              aria-label="Unread"
                            />
                          )}
                          {n.title}
                        </h3>
                        <span className="notif-page-time">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>

                      <p className="notif-page-msg">{n.message}</p>

                      <div className="notif-page-footer">
                        <span className="notif-type-chip">
                          {n.type === "ANNOUNCEMENT"
                            ? "Announcement"
                            : n.type || "Notification"}
                        </span>
                        {!n.isRead && (
                          <button
                            type="button"
                            className="notif-read-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMarkAsRead(n.id);
                            }}
                          >
                            Mark as read
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {(activeTab === "all" || activeTab === "announcements") && (
          <section className="notif-section">
            <div className="notif-section-header">
              <h2 className="section-heading">Course &amp; University Announcements</h2>
            </div>
            <AnnouncementFeed />
          </section>
        )}
      </div>
    </MainLayout>
  );
}

export default NotificationsPage;
