import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { StudyMaterial } from '../../types/univexa';

interface StudyMaterialsSectionProps {
  authorName: string;
  authorRole: 'Student' | 'Staff' | 'College';
  collegeName: string;
  ownerKey: string;
  defaultSemester?: string;
  searchQuery?: string;
  initialShowUpload?: boolean;
  canApprove?: boolean;
}

const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx', '.ppt', '.pptx'];
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const FILTER_TABS = [
  'All',
  'PDF Notes',
  'Lab Manual',
  'Question Bank',
  'Syllabus Copy',
  'Bookmarked',
] as const;

type MaterialFilterTab = (typeof FILTER_TABS)[number];

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const isSupportedFile = (file: File): boolean => {
  const lower = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (hasAllowedExt) return true;
  return Boolean(file.type && ALLOWED_MIME_TYPES.has(file.type));
};

export const StudyMaterialsSection: React.FC<StudyMaterialsSectionProps> = ({
  authorName,
  authorRole,
  collegeName,
  ownerKey,
  defaultSemester = 'Semester 1',
  searchQuery = '',
  initialShowUpload = false,
  canApprove = false,
}) => {
  const {
    studyMaterials,
    platformSettings,
    addStudyMaterial,
    deleteStudyMaterial,
    toggleBookmarkMaterial,
    downloadMaterial,
    approveStudyMaterial,
  } = useAppState();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [materialFilter, setMaterialFilter] = useState<MaterialFilterTab>('All');
  const [showUploadForm, setShowUploadForm] = useState(initialShowUpload);
  const [isDragging, setIsDragging] = useState(false);

  const [matForm, setMatForm] = useState({
    title: '',
    subject: '',
    semester: defaultSemester,
    resourceType: 'PDF Notes' as StudyMaterial['resourceType'],
    summary: '',
  });

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const maxSizeMb = platformSettings.maxUploadSizeMb || 25;
  const maxSizeBytes = maxSizeMb * 1024 * 1024;

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studyMaterials.filter((m) => {
      const matchType =
        materialFilter === 'All' ||
        (materialFilter === 'Bookmarked' ? Boolean(m.bookmarked) : m.resourceType === materialFilter);
      const matchSearch =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.college.toLowerCase().includes(q) ||
        (m.fileName?.toLowerCase().includes(q) ?? false);
      return matchType && matchSearch;
    });
  }, [studyMaterials, materialFilter, searchQuery]);

  const validateAndSelectFile = (file: File | undefined | null) => {
    setErrorMsg('');
    setSuccessMsg('');
    if (!file) return;

    if (!isSupportedFile(file)) {
      setErrorMsg('Invalid file type. Only PDF, DOC, DOCX, PPT, and PPTX files are allowed.');
      return;
    }

    if (file.size === 0) {
      setErrorMsg('The selected file appears to be empty. Please choose a valid document.');
      return;
    }

    if (file.size > maxSizeBytes) {
      setErrorMsg(`File size exceeds the ${maxSizeMb} MB limit. Selected file is ${formatFileSize(file.size)}.`);
      return;
    }

    setSelectedFile(file);
    setUploadProgress(0);
    if (!matForm.title.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setMatForm((p) => ({ ...p, title: baseName }));
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    validateAndSelectFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    validateAndSelectFile(file);
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setUploadProgress(0);
    setErrorMsg('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmitUpload = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!matForm.title.trim() || !matForm.subject.trim()) {
      setErrorMsg('Please enter both a resource title and subject.');
      return;
    }

    if (!selectedFile) {
      setErrorMsg('Please attach a PDF, DOC, DOCX, PPT, or PPTX file to upload.');
      return;
    }

    if (!isSupportedFile(selectedFile) || selectedFile.size > maxSizeBytes) {
      setErrorMsg('Selected file failed type or size validation.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(15);

    const fileToUpload = selectedFile;
    const reader = new FileReader();

    reader.onprogress = (ev) => {
      if (ev.lengthComputable) {
        const pct = Math.min(75, Math.max(20, Math.round((ev.loaded / ev.total) * 75)));
        setUploadProgress(pct);
      }
    };

    reader.onerror = () => {
      setIsUploading(false);
      setUploadProgress(0);
      setErrorMsg('Unable to read the selected file. Please try selecting it again.');
    };

    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
      setUploadProgress(85);

      setTimeout(() => {
        setUploadProgress(100);
        addStudyMaterial({
          title: matForm.title.trim(),
          subject: matForm.subject.trim(),
          semester: matForm.semester || 'General',
          college: collegeName,
          author: authorName,
          authorRole,
          ownerKey,
          resourceType: matForm.resourceType,
          approved: authorRole === 'Staff' || authorRole === 'College',
          summary: matForm.summary.trim() || `${matForm.resourceType} uploaded by ${authorName}.`,
          fileName: fileToUpload.name,
          fileSize: fileToUpload.size,
          fileMimeType: fileToUpload.type,
          fileDataUrl: dataUrl,
        });

        setIsUploading(false);
        setSelectedFile(null);
        setMatForm({
          title: '',
          subject: '',
          semester: defaultSemester,
          resourceType: 'PDF Notes',
          summary: '',
        });
        setSuccessMsg(`"${fileToUpload.name}" uploaded successfully.`);
        setTimeout(() => setUploadProgress(0), 600);
      }, 280);
    };

    reader.readAsDataURL(fileToUpload);
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar & Upload Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setMaterialFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                materialFilter === tab
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setShowUploadForm((v) => !v);
            setErrorMsg('');
            setSuccessMsg('');
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Upload Study Material
        </button>
      </div>

      {/* Upload Form with Drag & Drop */}
      {showUploadForm && (
        <form
          onSubmit={handleSubmitUpload}
          className="rounded-xl border border-blue-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-950">
                Upload Study Material
              </h2>
              <p className="text-xs text-slate-500">
                Supported formats: PDF, DOC, DOCX, PPT, PPTX (Max {maxSizeMb} MB).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              aria-label="Close upload form"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Drag and Drop Zone */}
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-50/70'
                : 'border-slate-300 bg-slate-50/60 hover:border-blue-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
              onChange={handleFileInputChange}
              className="hidden"
            />

            {!selectedFile ? (
              <div className="flex flex-col items-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <UploadCloud className="h-5 w-5" />
                </div>
                <p className="mt-2.5 text-xs font-semibold text-slate-900">
                  Drag and drop your study file here
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  PDF, DOC, DOCX, PPT, PPTX up to {maxSizeMb} MB
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <UploadCloud className="h-3.5 w-3.5 text-blue-600" />
                  Browse File
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 text-left">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-950">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Replace
                  </button>
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={handleRemoveFile}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>

          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600 tabular-nums">
                <span>Uploading file...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={matForm.title}
              onChange={(e) => setMatForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Resource Title"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              required
              value={matForm.subject}
              onChange={(e) => setMatForm((p) => ({ ...p, subject: e.target.value }))}
              placeholder="Subject (e.g. Computer Networks)"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
            />
            <select
              value={matForm.semester}
              onChange={(e) => setMatForm((p) => ({ ...p, semester: e.target.value }))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              {[
                'Semester 1',
                'Semester 2',
                'Semester 3',
                'Semester 4',
                'Semester 5',
                'Semester 6',
                'Semester 7',
                'Semester 8',
              ].map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
            </select>
            <select
              value={matForm.resourceType}
              onChange={(e) =>
                setMatForm((p) => ({
                  ...p,
                  resourceType: e.target.value as StudyMaterial['resourceType'],
                }))
              }
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <option value="PDF Notes">PDF Notes</option>
              <option value="Question Bank">Question Bank</option>
              <option value="Lab Manual">Lab Manual</option>
              <option value="Syllabus Copy">Syllabus Copy</option>
            </select>
          </div>

          <textarea
            rows={2}
            value={matForm.summary}
            onChange={(e) => setMatForm((p) => ({ ...p, summary: e.target.value }))}
            placeholder="Topics covered in this document..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUploading}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isUploading ? 'Uploading...' : 'Submit Resource'}
            </button>
          </div>
        </form>
      )}

      {/* Resources Grid */}
      {filteredMaterials.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-slate-900">No study materials found</p>
          <p className="mt-1 text-xs text-slate-500">
            Upload PDF notes, lab manuals, question banks, or syllabus copies to build the library.
          </p>
          <button
            type="button"
            onClick={() => setShowUploadForm(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Upload Study Material
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMaterials.map((mat) => {
            const isOwner = Boolean(mat.ownerKey && mat.ownerKey === ownerKey);
            return (
              <div
                key={mat.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500">
                        {mat.subject} · {mat.semester} · {mat.resourceType}
                      </p>
                      <h3 className="mt-1 font-display text-base font-bold text-slate-950">
                        {mat.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleBookmarkMaterial(mat.id)}
                      aria-label={mat.bookmarked ? 'Remove bookmark' : 'Bookmark material'}
                      className={`rounded-lg p-1.5 transition-colors shrink-0 ${
                        mat.bookmarked
                          ? 'bg-amber-50 text-amber-600'
                          : 'text-slate-400 hover:bg-slate-100'
                      }`}
                    >
                      <BookMarked className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">{mat.summary}</p>

                  {mat.fileName && (
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                      <FileText className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                      <span className="truncate max-w-[200px]">{mat.fileName}</span>
                      {typeof mat.fileSize === 'number' && (
                        <span className="text-slate-400 tabular-nums">
                          ({formatFileSize(mat.fileSize)})
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-500 tabular-nums">
                    By {mat.author} ({mat.authorRole}) · {mat.downloads} downloads
                  </span>
                  <div className="flex items-center gap-2">
                    {mat.approved ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="h-3 w-3" />
                        Approved
                      </span>
                    ) : canApprove ? (
                      <button
                        type="button"
                        onClick={() => approveStudyMaterial(mat.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Approve
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 border border-amber-200">
                        Pending
                      </span>
                    )}

                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => deleteStudyMaterial(mat.id, ownerKey)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => downloadMaterial(mat.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
