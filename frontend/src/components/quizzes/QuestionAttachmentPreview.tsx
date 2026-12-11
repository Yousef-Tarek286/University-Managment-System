import { useEffect, useState } from "react";
import { getQuestionAttachmentUrl } from "../../services/questionBankService";
import { AppIcon } from "../layout/common/AppIcon";

interface QuestionAttachmentPreviewProps {
  questionId?: number;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  directPreviewUrl?: string | null;
}

export function QuestionAttachmentPreview({
  questionId,
  attachmentUrl,
  attachmentName,
  directPreviewUrl,
}: QuestionAttachmentPreviewProps) {
  const [blobSasUrl, setBlobSasUrl] = useState<string | null>(null);
  const needsBlobResolve = Boolean(
    !directPreviewUrl &&
      attachmentUrl &&
      attachmentUrl.startsWith("blob://") &&
      questionId
  );

  useEffect(() => {
    if (!needsBlobResolve || !questionId) return;

    let cancelled = false;
    getQuestionAttachmentUrl(questionId)
      .then((res) => {
        if (!cancelled) setBlobSasUrl(res.url);
      })
      .catch(() => {
        if (!cancelled) setBlobSasUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [needsBlobResolve, questionId]);

  const resolvedUrl = directPreviewUrl
    ? directPreviewUrl
    : attachmentUrl && !attachmentUrl.startsWith("blob://")
      ? attachmentUrl
      : needsBlobResolve
        ? blobSasUrl
        : null;

  if (!attachmentUrl && !directPreviewUrl) return null;
  if (!resolvedUrl) {
    return (
      <div className="question-attachment-loading">
        Attachment: {attachmentName || "Loading..."}
      </div>
    );
  }

  const lowerName = (attachmentName || resolvedUrl).toLowerCase();
  const isPdf = lowerName.includes(".pdf");

  if (isPdf) {
    return (
      <div className="question-attachment-box">
        <a
          href={resolvedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary btn-sm btn-link"
        >
          <AppIcon name="file-pdf" size={15} />
          {attachmentName || "View Attachment (PDF)"}
        </a>
      </div>
    );
  }

  return (
    <div className="question-attachment-box">
      <img
        src={resolvedUrl}
        alt={attachmentName || "Question attachment"}
        className="question-attachment-image"
      />
    </div>
  );
}
