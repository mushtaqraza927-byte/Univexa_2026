import React, { useEffect, useRef, useState } from 'react';
import { Flag, MoreVertical, X } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';

interface ReportContentMenuProps {
  targetType: 'Post' | 'Study Resource';
  targetId: string;
  title: string;
  targetAuthor: string;
  excerpt: string;
  onRequireAuth?: () => boolean;
}

const REPORT_REASONS = [
  'Spam or misleading content',
  'Inappropriate or offensive content',
  'Plagiarism or copyright issue',
  'Incorrect or low-quality academic info',
  'Harassment or abusive behavior',
  'Other',
] as const;

export const ReportContentMenu: React.FC<ReportContentMenuProps> = ({
  targetType,
  targetId,
  title,
  targetAuthor,
  excerpt,
  onRequireAuth,
}) => {
  const { reportContent, activeRole, notify, navigateTo } = useAppState();
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!modalOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) setModalOpen(false);
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [modalOpen, submitting]);

  const handleOpenReport = () => {
    setMenuOpen(false);
    if (onRequireAuth) {
      if (!onRequireAuth()) return;
    } else if (!activeRole) {
      notify('Please sign in to report content.');
      navigateTo('login-select');
      return;
    }
    setSelectedReason(REPORT_REASONS[0]);
    setDetails('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedDetails = details.trim();
    if (selectedReason === 'Other' && trimmedDetails.length < 3) {
      setErrorMsg('Please describe why you are reporting this content.');
      return;
    }
    const finalReason =
      selectedReason === 'Other'
        ? trimmedDetails
        : trimmedDetails
        ? `${selectedReason}: ${trimmedDetails}`
        : selectedReason;

    setSubmitting(true);
    setErrorMsg('');
    const result = await reportContent({
      targetType,
      targetId,
      title,
      reason: finalReason.slice(0, 500),
      targetAuthor,
      excerpt: excerpt.slice(0, 500),
    });
    setSubmitting(false);

    if (result.ok) {
      setModalOpen(false);
      setDetails('');
    } else {
      setErrorMsg(result.error || 'Could not submit report. Please try again.');
    }
  };

  const label = targetType === 'Post' ? 'Post' : 'Study Material';

  return (
    <>
      <div ref={menuRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={`More options for this ${label.toLowerCase()}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        >
          <MoreVertical className="h-4 w-4" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 mt-1 w-44 rounded-lg border border-slate-200 bg-white py-1 shadow-lg z-30"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleOpenReport}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
            >
              <Flag className="h-3.5 w-3.5 shrink-0" />
              Report {label}
            </button>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`report-title-${targetId}`}
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id={`report-title-${targetId}`}
                  className="font-display text-base font-bold text-slate-950"
                >
                  Report {label}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Reports are sent to the Admin moderation team for review.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
                aria-label="Close report dialog"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-100 p-3 text-xs text-slate-700">
              <p className="font-semibold text-slate-900 truncate">{title}</p>
              <p className="mt-0.5 text-slate-500">By {targetAuthor || 'Member'}</p>
              {excerpt && (
                <p className="mt-1.5 line-clamp-2 text-slate-600">{excerpt}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Reason for reporting
              </label>
              <div className="space-y-1.5">
                {REPORT_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                      selectedReason === reason
                        ? 'border-blue-500 bg-blue-50/50 text-slate-950 font-medium'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`report-reason-${targetId}`}
                      value={reason}
                      checked={selectedReason === reason}
                      onChange={() => setSelectedReason(reason)}
                      className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-600"
                    />
                    <span>{reason}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Additional details {selectedReason === 'Other' ? '(required)' : '(optional)'}
              </label>
              <textarea
                rows={3}
                maxLength={400}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Provide any extra context to help admins review this content..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                {errorMsg}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                <Flag className="h-3.5 w-3.5" />
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
