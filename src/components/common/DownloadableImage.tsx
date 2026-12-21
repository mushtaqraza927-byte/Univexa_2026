import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface DownloadableImageProps {
  src: string;
  alt: string;
  title?: string;
  subtitle?: string;
  filenamePrefix?: string;
  maxHeightClassName?: string;
  containerClassName?: string;
  onNotify?: (message: string) => void;
}

const getImageExtension = (imageUrl: string, mimeType?: string): string => {
  const rawMime =
    mimeType ||
    (imageUrl.startsWith('data:image/')
      ? imageUrl.slice('data:'.length).split(';')[0]
      : '');
  if (rawMime.startsWith('image/')) {
    const sub = rawMime.slice('image/'.length).split('+')[0].toLowerCase();
    if (sub === 'jpeg') return 'jpg';
    if (/^[a-z0-9]+$/.test(sub)) return sub;
  }
  try {
    const pathname = new URL(imageUrl, window.location.origin).pathname;
    const match = pathname.match(/\.([a-zA-Z0-9]{2,5})$/);
    if (match) {
      const ext = match[1].toLowerCase();
      return ext === 'jpeg' ? 'jpg' : ext;
    }
  } catch {
    // Ignore invalid URL parsing
  }
  return 'png';
};

const triggerDownload = (href: string, filename: string, openFallback = false) => {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  if (openFallback) {
    link.target = '_blank';
  }
  document.body.appendChild(link);
  link.click();
  link.remove();
};

export const DownloadableImage: React.FC<DownloadableImageProps> = ({
  src,
  alt,
  title,
  subtitle,
  filenamePrefix = 'univexa-photo',
  maxHeightClassName = 'max-h-72',
  containerClassName = 'mt-3',
  onNotify,
}) => {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!previewOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [previewOpen]);

  const handleDownload = async () => {
    if (!src || downloading) return;

    const safePrefix =
      filenamePrefix
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'univexa-photo';

    setDownloading(true);
    try {
      if (src.startsWith('data:')) {
        const ext = getImageExtension(src);
        triggerDownload(src, `${safePrefix}.${ext}`);
        onNotify?.('Photo downloaded.');
        return;
      }

      const response = await fetch(src, { mode: 'cors' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const ext = getImageExtension(src, blob.type);
      const objectUrl = URL.createObjectURL(blob);
      triggerDownload(objectUrl, `${safePrefix}.${ext}`);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      onNotify?.('Photo downloaded.');
    } catch {
      const ext = getImageExtension(src);
      triggerDownload(src, `${safePrefix}.${ext}`, true);
      onNotify?.('Opening photo for download...');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div
        className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 ${maxHeightClassName} ${containerClassName}`}
      >
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="block w-full cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-inset"
          aria-label="View full size photo"
        >
          <img
            src={src}
            alt={alt}
            className={`w-full h-auto ${maxHeightClassName} object-cover`}
          />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleDownload();
          }}
          disabled={downloading}
          title="Download photo"
          aria-label="Download photo"
          className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm shadow-sm transition-colors hover:bg-slate-900 disabled:opacity-60"
        >
          {downloading ? (
            <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          <span>Download</span>
        </button>
      </div>

      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={title ? `${title} photo preview` : 'Photo preview'}
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-slate-950 shadow-2xl border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
                  {title || alt}
                </p>
                {subtitle && (
                  <p className="truncate text-xs text-slate-300">{subtitle}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  disabled={downloading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                >
                  {downloading ? (
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Download Photo
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  aria-label="Close photo preview"
                  className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto p-4">
              <img
                src={src}
                alt={alt}
                className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
