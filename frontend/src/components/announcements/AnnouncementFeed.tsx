import { useEffect, useState } from "react";
import axios from "axios";
import Card from "../layout/common/Card";
import LoadingSpinner from "../layout/common/LoadingSpinner";
import { AppIcon } from "../layout/common/AppIcon";
import api from "../../services/api";
import "./AnnouncementFeed.css";

interface Announcement {
  id: number;
  title: string;
  content: string;
  createdAt: string;
  course?: {
    courseCode: string;
    courseName: string;
  } | null;
  createdBy?: {
    fullName: string;
    role: string;
    avatarUrl?: string | null;
  };
}

interface AnnouncementFeedProps {
  courseId?: number;
  refreshKey?: number;
}

type Category = "important" | "quiz" | "general";

function parseAnnouncementTitle(rawTitle: string): {
  category: Category;
  label: string;
  cleanTitle: string;
} {
  const trimmed = rawTitle.trim();
  const lower = trimmed.toLowerCase();

  if (lower.startsWith("[important]")) {
    return {
      category: "important",
      label: "Important",
      cleanTitle: trimmed.replace(/^\[important\]\s*/i, "") || trimmed,
    };
  }
  if (lower.startsWith("[quiz]")) {
    return {
      category: "quiz",
      label: "Quiz / Exam",
      cleanTitle: trimmed.replace(/^\[quiz\]\s*/i, "") || trimmed,
    };
  }
  if (lower.includes("important") || lower.includes("urgent")) {
    return { category: "important", label: "Important", cleanTitle: trimmed };
  }
  if (lower.includes("quiz") || lower.includes("exam")) {
    return { category: "quiz", label: "Quiz / Exam", cleanTitle: trimmed };
  }
  return { category: "general", label: "Announcement", cleanTitle: trimmed };
}

function AnnouncementFeed({ courseId, refreshKey = 0 }: AnnouncementFeedProps) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAnnouncements = async () => {
      try {
        setLoading(true);
        setError(null);
        const path = courseId
          ? `/courses/${courseId}/announcements`
          : `/announcements/feed`;

        const res = await api.get<Announcement[]>(path);
        if (Array.isArray(res.data)) {
          setAnnouncements(res.data);
        }
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? err.response?.data?.error ||
            err.response?.data?.message ||
            "Failed to load announcements."
          : "Failed to load announcements.";
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    fetchAnnouncements();
  }, [courseId, refreshKey]);

  if (loading) return <LoadingSpinner message="Loading announcements..." />;

  if (error) {
    return (
      <Card title="Announcements">
        <div className="alert alert-error">{error}</div>
      </Card>
    );
  }

  if (announcements.length === 0) {
    return (
      <div className="empty-state">
        <p>No announcements have been posted yet.</p>
      </div>
    );
  }

  return (
    <div className="announcement-feed">
      {announcements.map((item) => {
        const { category, label, cleanTitle } = parseAnnouncementTitle(
          item.title
        );
        const iconName =
          category === "important"
            ? "alert"
            : category === "quiz"
              ? "quiz"
              : "megaphone";

        return (
          <article
            key={item.id}
            className={`announcement-card category-${category}`}
          >
            <div className={`announcement-icon-box category-${category}`}>
              <AppIcon name={iconName} size={20} />
            </div>

            <div className="announcement-body">
              <div className="announcement-header">
                <h3 className="announcement-title">{cleanTitle}</h3>
                <span className={`announcement-tag category-${category}`}>
                  {label}
                </span>
              </div>

              <p className="announcement-content">{item.content}</p>

              <div className="announcement-meta">
                {item.course && (
                  <>
                    <span className="badge badge-code">
                      {item.course.courseCode}
                    </span>
                    <span aria-hidden="true">•</span>
                  </>
                )}
                <span>
                  Posted by{" "}
                  <strong>{item.createdBy?.fullName || "Instructor"}</strong>
                </span>
                <span aria-hidden="true">•</span>
                <time dateTime={item.createdAt}>
                  {new Date(item.createdAt).toLocaleDateString()}
                </time>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default AnnouncementFeed;
