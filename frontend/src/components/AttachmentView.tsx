import { useEffect, useState } from 'react';
import {
  Download,
  FileArchive,
  FileSpreadsheet,
  FileText,
  ImageOff,
  LoaderCircle,
  Maximize2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { fileTypeLabel, isImageMimeType } from '../lib/attachments';
import { formatFileSize } from '../lib/format';
import type { Attachment } from '../types';

function FileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.includes('spreadsheet') || mimeType === 'text/csv')
    return <FileSpreadsheet size={18} />;
  if (mimeType === 'application/zip') return <FileArchive size={18} />;
  return <FileText size={18} />;
}

function downloadFile(attachmentId: string) {
  void api<{ downloadUrl: string }>(`/api/attachments/${attachmentId}/url`)
    .then(({ downloadUrl }) => {
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
      link.click();
    })
    .catch((error: Error) => toast.error(error.message));
}

export function AttachmentView({
  attachment,
  mine,
}: {
  attachment: Attachment;
  mine: boolean;
}) {
  const isImage = isImageMimeType(attachment.mimeType);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!isImage) return;
    let active = true;
    api<{ downloadUrl: string }>(`/api/attachments/${attachment.id}/url?disposition=inline`)
      .then(({ downloadUrl }) => {
        if (active) setImageUrl(downloadUrl);
      })
      .catch(() => {
        if (active) setImageFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attachment.id, isImage]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

  if (isImage) {
    return (
      <>
        <div className="group/img relative mt-1.5 overflow-hidden rounded-2xl border border-line bg-panel shadow-bubble">
          {imageUrl && !imageFailed ? (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="block cursor-zoom-in text-left focus:outline-none focus:ring-2 focus:ring-signal"
              aria-label={`Preview image ${attachment.fileName}`}
            >
              <img
                src={imageUrl}
                alt={attachment.fileName}
                loading="lazy"
                onError={() => setImageFailed(true)}
                className="max-h-72 max-w-[320px] rounded-2xl object-cover sm:max-w-[360px]"
              />
              <span className="pointer-events-none absolute inset-0 flex items-end justify-between bg-gradient-to-t from-black/60 via-transparent to-transparent p-2.5 opacity-0 transition group-hover/img:opacity-100">
                <span className="truncate pr-2 text-[11px] font-medium text-white">
                  {attachment.fileName} · {formatFileSize(attachment.fileSize)}
                </span>
                <Maximize2 size={14} className="shrink-0 text-white" />
              </span>
            </button>
          ) : imageFailed ? (
            <button
              type="button"
              onClick={() => downloadFile(attachment.id)}
              className="flex items-center gap-2.5 px-4 py-3 text-xs text-mist hover:text-foreground"
            >
              <ImageOff size={16} className="text-flare" />
              <span className="truncate">{attachment.fileName}</span>
              <span className="font-mono text-[10px] text-signal">Download</span>
            </button>
          ) : (
            <div className="grid h-40 w-60 place-items-center bg-[var(--bg-elevated)] text-mist">
              <LoaderCircle size={18} className="animate-spin" />
            </div>
          )}
        </div>

        {lightboxOpen && imageUrl && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={attachment.fileName}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setLightboxOpen(false);
            }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          >
            <div className="mb-3 flex w-full max-w-5xl items-center justify-between gap-4 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{attachment.fileName}</p>
                <p className="text-xs text-white/70">
                  {fileTypeLabel(attachment.mimeType)} · {formatFileSize(attachment.fileSize)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadFile(attachment.id)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <Download size={14} /> Download
                </button>
                <button
                  type="button"
                  aria-label="Close image preview"
                  onClick={() => setLightboxOpen(false)}
                  className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <img
              src={imageUrl}
              alt={attachment.fileName}
              className="max-h-[82vh] max-w-full rounded-xl object-contain shadow-2xl"
            />
          </div>
        )}
      </>
    );
  }

  return (
    <button
      type="button"
      onClick={() => downloadFile(attachment.id)}
      className={`mt-1.5 flex max-w-xs items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left shadow-bubble transition ${
        mine
          ? 'border-[var(--border-accent)] bg-panel hover:bg-elevated'
          : 'border-line bg-panel hover:border-[var(--border-accent)] hover:bg-elevated'
      }`}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-signal-soft text-signal">
        <FileIcon mimeType={attachment.mimeType} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">
          {attachment.fileName}
        </span>
        <span className="flex items-center gap-1.5 text-[11px] text-mist">
          <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wide text-secondary">
            {fileTypeLabel(attachment.mimeType)}
          </span>
          <span>{formatFileSize(attachment.fileSize)}</span>
        </span>
      </span>
      <Download size={15} className="shrink-0 text-signal" />
    </button>
  );
}
