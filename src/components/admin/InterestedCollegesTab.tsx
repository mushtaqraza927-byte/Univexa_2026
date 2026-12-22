import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Mail,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../../lib/apiClient';

export interface InterestedCollegeInquiry {
  id: string;
  name: string;
  email: string;
  college: string;
  message: string;
  status: 'New' | 'Reviewed' | 'Resolved';
  documentName?: string;
  documentSize?: number;
  documentMimeType?: string;
  hasDocument: boolean;
  createdAt: string;
}

interface InterestedCollegesTabProps {
  searchQuery: string;
  notify: (msg: string) => void;
  onAuthorizeShortcut?: (college: { name: string; officialEmail: string }) => void;
}

const formatFileSize = (bytes?: number): string => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const isImageMime = (mime?: string, name?: string): boolean => {
  if (mime && mime.toLowerCase().startsWith('image/')) return true;
  return /\.(jpe?g|png|webp)$/i.test(name || '');
};

export const InterestedCollegesTab: React.FC<InterestedCollegesTabProps> = ({
  searchQuery,
  notify,
  onAuthorizeShortcut,
}) => {
  const [inquiries, setInquiries] = useState<InterestedCollegeInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'New' | 'Reviewed' | 'Resolved'>('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [docPreview, setDocPreview] = useState<{
    inquiryId: string;
    title: string;
    fileName: string;
    mimeType?: string;
    signedUrl: string;
  } | null>(null);

  const fetchInquiries = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ inquiries: InterestedCollegeInquiry[] }>('/api/admin/inquiries');
      setInquiries(Array.isArray(res.inquiries) ? res.inquiries : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load interested college inquiries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchInquiries();
  }, [fetchInquiries]);

  useEffect(() => {
    if (!docPreview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDocPreview(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [docPreview]);

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.college.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q) ||
        (item.documentName || '').toLowerCase().includes(q)
      );
    });
  }, [inquiries, searchQuery, statusFilter]);

  const counts = useMemo(
    () => ({
      total: inquiries.length,
      newCount: inquiries.filter((i) => i.status === 'New').length,
      reviewedCount: inquiries.filter((i) => i.status === 'Reviewed').length,
      resolvedCount: inquiries.filter((i) => i.status === 'Resolved').length,
      withDocs: inquiries.filter((i) => i.hasDocument).length,
    }),
    [inquiries]
  );

  const handleUpdateStatus = async (
    id: string,
    nextStatus: 'New' | 'Reviewed' | 'Resolved'
  ) => {
    setBusyId(id);
    try {
      await apiFetch(`/api/admin/inquiries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setInquiries((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
      );
      notify(`Inquiry marked as ${nextStatus}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update inquiry status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await apiFetch(`/api/admin/inquiries/${id}`, { method: 'DELETE' });
      setInquiries((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      notify('Inquiry deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete inquiry.');
    } finally {
      setBusyId(null);
    }
  };

  const handleViewDocument = async (item: InterestedCollegeInquiry) => {
    setBusyId(item.id);
    try {
      const res = await apiFetch<{ signedUrl: string; fileName: string; mimeType?: string }>(
        `/api/admin/inquiries/${item.id}/document-url?mode=view`
      );
      setDocPreview({
        inquiryId: item.id,
        title: item.college || item.name,
        fileName: res.fileName,
        mimeType: res.mimeType || item.documentMimeType,
        signedUrl: res.signedUrl,
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to preview document.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadDocument = async (id: string, fallbackName?: string) => {
    setBusyId(id);
    try {
      const res = await apiFetch<{ signedUrl: string; fileName: string }>(
        `/api/admin/inquiries/${id}/document-url?mode=download`
      );
      const link = document.createElement('a');
      link.href = res.signedUrl;
      link.download = res.fileName || fallbackName || 'college-verification-document.pdf';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
      notify('Document download started.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to download document.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-950">
            Interested Colleges
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Review inquiries submitted through Contact Us and inspect uploaded college verification
            documents securely.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchInquiries()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total Inquiries', value: counts.total, tone: 'text-slate-950' },
          { label: 'New', value: counts.newCount, tone: 'text-blue-700' },
          { label: 'Reviewed / Resolved', value: counts.reviewedCount + counts.resolvedCount, tone: 'text-emerald-700' },
          { label: 'With Documents', value: counts.withDocs, tone: 'text-indigo-700' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <p className="text-[11px] font-medium text-slate-500">{stat.label}</p>
            <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${stat.tone}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {(['All', 'New', 'Reviewed', 'Resolved'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              statusFilter === tab
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* List */}
      {loading && inquiries.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          Loading interested college inquiries...
        </div>
      ) : filteredInquiries.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-1">
          <Building2 className="mx-auto h-8 w-8 text-slate-300" />
          <p className="text-sm font-semibold text-slate-900">No inquiries found</p>
          <p className="text-xs text-slate-500">
            {inquiries.length === 0
              ? 'Submissions from the Contact Us form will appear here.'
              : 'No inquiries match your current filter or search query.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredInquiries.map((item) => {
            const isBusy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-bold text-slate-950 break-words">
                        {item.college || 'College / Organization not specified'}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          item.status === 'Resolved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.status === 'Reviewed'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-blue-50 text-blue-700'
                        }`}
                      >
                        {item.status === 'Resolved' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {item.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">{item.name}</span>
                      <a
                        href={`mailto:${item.email}`}
                        className="inline-flex items-center gap-1 text-blue-600 hover:underline break-all"
                      >
                        <Mail className="h-3 w-3 shrink-0" />
                        {item.email}
                      </a>
                      <span className="text-slate-400 tabular-nums">{item.createdAt}</span>
                    </div>
                  </div>

                  {onAuthorizeShortcut && item.college && (
                    <button
                      type="button"
                      onClick={() =>
                        onAuthorizeShortcut({
                          name: item.college,
                          officialEmail: item.email,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      Authorize College
                    </button>
                  )}
                </div>

                <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">
                  {item.message}
                </p>

                {/* Attached Verification Document */}
                {item.hasDocument && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50/50 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-4 w-4 text-indigo-700 shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {item.documentName || 'college-verification-document'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          college-verification-documents
                          {item.documentSize ? ` · ${formatFileSize(item.documentSize)}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleViewDocument(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDownloadDocument(item.id, item.documentName)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                    </div>
                  </div>
                )}

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.status !== 'Reviewed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUpdateStatus(item.id, 'Reviewed')}
                        className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                      >
                        Mark Reviewed
                      </button>
                    )}
                    {item.status !== 'Resolved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUpdateStatus(item.id, 'Resolved')}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
                      >
                        Mark Resolved
                      </button>
                    )}
                    {item.status !== 'New' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUpdateStatus(item.id, 'New')}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                      >
                        Reopen
                      </button>
                    )}
                  </div>

                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium text-rose-600">Delete inquiry?</span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(item.id)}
                        className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Document Preview Modal */}
      {docPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="College verification document preview"
          onClick={() => setDocPreview(null)}
        >
          <div
            className="relative flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{docPreview.fileName}</p>
                <p className="truncate text-xs text-slate-300">{docPreview.title}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void handleDownloadDocument(docPreview.inquiryId, docPreview.fileName)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setDocPreview(null)}
                  aria-label="Close document preview"
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto p-3 bg-slate-900">
              {isImageMime(docPreview.mimeType, docPreview.fileName) ? (
                <img
                  src={docPreview.signedUrl}
                  alt={docPreview.fileName}
                  className="max-h-full max-w-full rounded-lg object-contain"
                />
              ) : (
                <iframe
                  src={docPreview.signedUrl}
                  title={docPreview.fileName}
                  className="h-full w-full rounded-lg bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
