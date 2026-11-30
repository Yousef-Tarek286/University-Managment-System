import { useEffect, useState } from "react";
import axios from "axios";
import Card from "../layout/common/Card";
import LoadingSpinner from "../layout/common/LoadingSpinner";
import { AppIcon } from "../layout/common/AppIcon";
import type { CourseMaterial } from "../../types/material";
import {
  deleteMaterial,
  getCourseMaterials,
  getMaterialDownloadUrl,
} from "../../services/materialService";
import "./MaterialList.css";

interface MaterialListProps {
  courseId: number;
  refreshKey?: number;
  canManage?: boolean;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function MaterialList({
  courseId,
  refreshKey = 0,
  canManage = false,
}: MaterialListProps) {
  const [materials, setMaterials] = useState<CourseMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchMaterials = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await getCourseMaterials(courseId);
        setMaterials(data);
      } catch (err) {
        setError(getErrorMessage(err, "Failed to load course materials."));
      } finally {
        setLoading(false);
      }
    };

    fetchMaterials();
  }, [courseId, refreshKey]);

  const handleDownload = async (materialId: number) => {
    try {
      setError(null);
      const { downloadUrl } = await getMaterialDownloadUrl(materialId);
      window.open(downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to download material."));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      setError(null);
      await deleteMaterial(id);
      setMaterials((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete material."));
    }
  };

  if (loading) return <LoadingSpinner message="Loading materials..." />;

  if (error) {
    return (
      <Card title="Course Materials">
        <div className="alert alert-error">{error}</div>
      </Card>
    );
  }

  if (materials.length === 0) {
    return (
      <Card title="Course Materials">
        <div className="empty-state">
          <p>No materials have been uploaded for this course yet.</p>
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="Course Materials"
      subtitle={`${materials.length} ${materials.length === 1 ? "file" : "files"} available`}
    >
      <div className="material-list">
        {materials.map((item) => {
          const isPdf = item.fileName.toLowerCase().endsWith(".pdf");
          return (
            <div key={item.id} className="material-row">
              <div className="material-info">
                <div
                  className={`material-file-icon ${isPdf ? "is-pdf" : "is-slides"}`}
                >
                  <AppIcon
                    name={isPdf ? "file-pdf" : "file-slides"}
                    size={19}
                  />
                </div>
                <div className="material-text">
                  <strong className="material-title">{item.title}</strong>
                  <span className="material-meta">
                    {item.fileName} · {formatSize(item.fileSize)}
                  </span>
                </div>
              </div>

              <div className="material-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleDownload(item.id)}
                >
                  Download
                </button>
                {canManage && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(item.id)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default MaterialList;
