import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Download,
  FileWarning,
  Flag,
  Home,
  Inbox,
  ShieldAlert,
  Upload,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { PendingCollege, UserRole } from '../../types/univexa';
import { InterestedCollegesTab } from '../admin/InterestedCollegesTab';
import { AppearanceSettingCard } from '../common/AppearanceSettingCard';
import { DashboardShell, NavItem } from '../layout/DashboardShell';

const ADMIN_NAV: NavItem[] = [
  { id: 'overview', label: 'Dashboard', Icon: Home },
  { id: 'colleges', label: 'College Verification', Icon: Building2 },
  { id: 'interested-colleges', label: 'Interested College', Icon: Inbox },
  { id: 'users', label: 'User Management', Icon: Users },
  { id: 'moderation', label: 'Content Moderation', Icon: Flag },
  { id: 'opportunities', label: 'Suspicious Offers', Icon: ShieldAlert },
  { id: 'activity', label: 'Activity & Settings', Icon: Activity },
];

export const AdminDashboard: React.FC = () => {
  const {
    pendingColleges,
    platformUsers,
    reportedItems,
    suspiciousOpportunities,
    communityPosts,
    studyMaterials,
    events,
    activityLogs,
    platformSettings,
    activeDashboardTab,
    setActiveDashboardTab,
    addAuthorizedCollege,
    importAuthorizedColleges,
    toggleCollegeStatus,
    reviewPendingCollege,
    updateUserRoleOrStatus,
    moderateReportedItem,
    reviewSuspiciousOpportunity,
    updatePlatformSettings,
    notify,
  } = useAppState();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [collegeForm, setCollegeForm] = useState({
    name: '',
    officialEmail: '',
    aisheCode: '',
    location: '',
  });

  const handleAddCollege = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collegeForm.name.trim() || !collegeForm.officialEmail.trim()) return;
    addAuthorizedCollege({
      name: collegeForm.name.trim(),
      officialEmail: collegeForm.officialEmail.trim(),
      aisheCode: collegeForm.aisheCode.trim().toUpperCase() || 'AISHE-PENDING',
      location: collegeForm.location.trim() || 'India',
    });
    setCollegeForm({
      name: '',
      officialEmail: '',
      aisheCode: '',
      location: '',
    });
  };

  const escapeCsvCell = (value: string): string => {
    const str = String(value ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const triggerCsvDownload = (filename: string, headers: string[], rows: string[][]) => {
    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadAuthorizedColleges = (e: React.MouseEvent) => {
    e.preventDefault();
    if (pendingColleges.length === 0) {
      notify('No authorized college data to download yet.');
      return;
    }
    triggerCsvDownload(
      'authorized-colleges-data.csv',
      ['College Name', 'Official Email / ID', 'AISHE Code', 'Location', 'Authorized On', 'Status'],
      pendingColleges.map((c) => [
        c.name,
        c.officialEmail,
        c.aisheCode,
        c.location,
        c.appliedOn,
        c.status,
      ])
    );
    notify('Authorized college data download started.');
  };

  const parseCsvRows = (rawText: string): string[][] => {
    const text = rawText.replace(/^\uFEFF/, '');
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          currentCell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          currentCell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentCell.trim());
        if (currentRow.some((cell) => cell.length > 0)) rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentCell.trim());
        if (currentRow.some((cell) => cell.length > 0)) rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += ch;
      }
    }

    currentRow.push(currentCell.trim());
    if (currentRow.some((cell) => cell.length > 0)) rows.push(currentRow);
    return rows;
  };

  const handleUploadCollegeCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const rows = parseCsvRows(content);
      if (rows.length === 0) {
        notify('The selected CSV file is empty.');
        return;
      }

      const firstRowNorm = rows[0].map((c) => c.toLowerCase().replace(/[^a-z0-9]/g, ''));
      const hasHeader = firstRowNorm.some((c) =>
        [
          'collegename',
          'institutionname',
          'name',
          'officialemail',
          'officialemailid',
          'email',
          'collegeid',
          'aishecode',
          'aishe',
          'location',
          'status',
        ].includes(c)
      );

      const dataRows = hasHeader ? rows.slice(1) : rows;
      const idxOf = (aliases: string[], fallback: number): number => {
        if (!hasHeader) return fallback;
        const found = firstRowNorm.findIndex((c) => aliases.includes(c));
        return found >= 0 ? found : -1;
      };

      const nameIdx = idxOf(['collegename', 'institutionname', 'name', 'college'], 0);
      const emailIdx = idxOf(
        ['officialemailid', 'officialemail', 'emailcollegeid', 'email', 'collegeid', 'id'],
        1
      );
      const aisheIdx = idxOf(['aishecode', 'aishe', 'institutioncode', 'collegecode', 'code'], 2);
      const locationIdx = idxOf(['location', 'city', 'address', 'state'], 3);
      const dateIdx = idxOf(['authorizedon', 'appliedon', 'date'], hasHeader ? -1 : 4);
      const statusIdx = idxOf(['status', 'accountstatus'], hasHeader ? -1 : 5);

      const parsedColleges = dataRows
        .map((cols) => {
          const name = (nameIdx >= 0 ? cols[nameIdx] : '')?.trim() || '';
          const officialEmail = (emailIdx >= 0 ? cols[emailIdx] : '')?.trim() || '';
          const aisheCode = ((aisheIdx >= 0 ? cols[aisheIdx] : '')?.trim() || '').toUpperCase();
          if (!name && !officialEmail && !aisheCode) return null;
          const rawStatus = (statusIdx >= 0 ? cols[statusIdx] : '')?.trim().toLowerCase();
          let status: PendingCollege['status'] = 'Approved';
          if (rawStatus === 'pending') status = 'Pending';
          else if (rawStatus === 'rejected') status = 'Rejected';
          else if (rawStatus === 'suspended') status = 'Suspended';
          return {
            name: name || officialEmail || aisheCode,
            officialEmail: officialEmail || aisheCode || 'Unassigned',
            aisheCode: aisheCode || 'AISHE-PENDING',
            location: (locationIdx >= 0 ? cols[locationIdx] : '')?.trim() || 'India',
            appliedOn: (dateIdx >= 0 ? cols[dateIdx] : '')?.trim() || undefined,
            status,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      if (parsedColleges.length === 0) {
        notify('No valid college rows found in the CSV file.');
        return;
      }
      importAuthorizedColleges(parsedColleges);
    };
    reader.readAsText(file);
  };

  const filteredColleges = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pendingColleges;
    return pendingColleges.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.officialEmail.toLowerCase().includes(q) ||
        c.aisheCode.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q)
    );
  }, [pendingColleges, searchQuery]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return platformUsers.filter((u) => {
      const matchRole = roleFilter === 'all' || u.role === roleFilter;
      const matchSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.organization.toLowerCase().includes(q);
      return matchRole && matchSearch;
    });
  }, [platformUsers, roleFilter, searchQuery]);

  const openReportsCount = reportedItems.filter((r) => r.status === 'Open').length;
  const openSuspiciousCount = suspiciousOpportunities.filter(
    (o) => o.status === 'Under Review'
  ).length;
  const approvedCollegesCount = pendingColleges.filter((c) => c.status === 'Approved').length;

  return (
    <DashboardShell
      roleLabel="Admin"
      userName="Platform Super Admin"
      userSubtitle="Trust & Governance"
      searchPlaceholder="Search users, colleges, reports, or flagged offers..."
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      navItems={ADMIN_NAV}
    >
      {/* 1. PLATFORM OVERVIEW */}
      {activeDashboardTab === 'overview' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">Platform Overview</h1>
            <p className="mt-1 text-sm text-slate-500">
              Monitor colleges, moderate content, verify suspicious opportunities, and manage the
              Univexa ecosystem.
            </p>
          </div>

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            {[
              { label: 'Verified Colleges', value: String(approvedCollegesCount), Icon: Building2, tone: 'text-blue-700' },
              { label: 'Registered Users', value: String(platformUsers.length), Icon: Users, tone: 'text-emerald-700' },
              {
                label: 'Community Posts',
                value: communityPosts.length.toLocaleString(),
                Icon: Activity,
                tone: 'text-indigo-700',
              },
              {
                label: 'Open Reports & Flags',
                value: String(openReportsCount + openSuspiciousCount),
                Icon: AlertTriangle,
                tone: 'text-rose-700',
              },
            ].map(({ label, value, Icon, tone }) => (
              <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <Icon className={`h-4 w-4 ${tone}`} />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-slate-950">{value}</p>
              </div>
            ))}
          </div>

          {/* Pending College Approvals + Recent Reports */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-display text-base font-bold text-slate-950">
                  Pending College Approvals
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('colleges')}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  View All
                </button>
              </div>

              {pendingColleges.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No pending college verification requests.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 pr-3 font-semibold">College Name</th>
                        <th className="py-2 pr-3 font-semibold">Location</th>
                        <th className="py-2 pr-3 font-semibold">Applied On</th>
                        <th className="py-2 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pendingColleges.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 pr-3 font-semibold text-slate-900">{c.name}</td>
                          <td className="py-3 pr-3 text-slate-600">{c.location}</td>
                          <td className="py-3 pr-3 text-slate-500 tabular-nums">{c.appliedOn}</td>
                          <td className="py-3 text-right">
                            {c.status === 'Pending' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => reviewPendingCollege(c.id, 'Approved')}
                                  className="rounded-md bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => reviewPendingCollege(c.id, 'Rejected')}
                                  className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span
                                className={`font-semibold ${
                                  c.status === 'Approved'
                                    ? 'text-emerald-700'
                                    : c.status === 'Suspended'
                                    ? 'text-amber-700'
                                    : 'text-rose-700'
                                }`}
                              >
                                {c.status}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-display text-base font-bold text-slate-950">Recent Reports</h2>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('moderation')}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {reportedItems.length === 0 && suspiciousOpportunities.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    No reported items or flagged opportunities.
                  </p>
                ) : (
                  <>
                    {reportedItems.map((r) => (
                      <div key={r.id} className="py-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900">{r.title}</p>
                          <span
                            className={`text-xs font-semibold ${
                              r.status === 'Open'
                                ? 'text-amber-700'
                                : r.status === 'Removed'
                                ? 'text-rose-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {r.date} · {r.category} · {r.reason}
                        </p>
                      </div>
                    ))}
                    {suspiciousOpportunities.slice(0, 1).map((so) => (
                      <div key={so.id} className="py-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900">{so.title}</p>
                          <button
                            type="button"
                            onClick={() => setActiveDashboardTab('opportunities')}
                            className="text-xs font-semibold text-rose-700 hover:underline shrink-0"
                          >
                            Review
                          </button>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {so.submittedOn} · {so.flagReason}
                        </p>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Live Ecosystem Metrics + Quick Links */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4 border-b border-slate-100 pb-3">
                <h2 className="font-display text-base font-bold text-slate-950">
                  Live Ecosystem Breakdown
                </h2>
                <span className="text-xs text-slate-500">Real-time platform counts</span>
              </div>
              {communityPosts.length === 0 &&
              studyMaterials.length === 0 &&
              events.length === 0 &&
              platformUsers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                  <p className="text-xs font-medium text-slate-700">
                    No platform records created yet.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Live activity bars will update automatically as students, staff, and colleges publish content.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 tabular-nums">
                  {[
                    { label: 'Community Posts', count: communityPosts.length, color: 'bg-blue-600' },
                    { label: 'Study Materials', count: studyMaterials.length, color: 'bg-emerald-600' },
                    { label: 'Events & Hackathons', count: events.length, color: 'bg-violet-600' },
                    { label: 'Registered Accounts', count: platformUsers.length, color: 'bg-slate-800' },
                  ].map((item) => {
                    const maxCount = Math.max(
                      1,
                      communityPosts.length,
                      studyMaterials.length,
                      events.length,
                      platformUsers.length
                    );
                    const widthPct = Math.round((item.count / maxCount) * 100);
                    return (
                      <div key={item.label}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-slate-700">{item.label}</span>
                          <span className="font-mono font-semibold text-slate-950">
                            {item.count}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${item.color}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-base font-bold text-slate-950 border-b border-slate-100 pb-3">
                Governance Shortcuts
              </h2>
              <div className="mt-3 space-y-2.5">
                {[
                  { label: 'Manage Roles & Permissions', tab: 'users' },
                  { label: 'Review Suspicious Opportunities', tab: 'opportunities' },
                  { label: 'Moderate Flagged Content', tab: 'moderation' },
                  { label: 'System Settings & Audit Log', tab: 'activity' },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => setActiveDashboardTab(q.tab)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
                  >
                    <span>{q.label}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. COLLEGE VERIFICATION */}
      {activeDashboardTab === 'colleges' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div>
              <h1 className="font-display text-lg font-bold text-slate-950">
                Authorized College Accounts
              </h1>
              <p className="text-xs text-slate-500">
                Authorize official college accounts, validate AISHE codes, and verify institutional domains for campus onboarding.
              </p>
            </div>

            <form
              onSubmit={handleAddCollege}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <input
                type="text"
                required
                value={collegeForm.name}
                onChange={(e) => setCollegeForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="College Name (e.g. RV Institute)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={collegeForm.officialEmail}
                onChange={(e) => setCollegeForm((p) => ({ ...p, officialEmail: e.target.value }))}
                placeholder="Email or ID (e.g. registrar@rvit.edu)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={collegeForm.aisheCode}
                onChange={(e) =>
                  setCollegeForm((p) => ({ ...p, aisheCode: e.target.value.toUpperCase() }))
                }
                placeholder="AISHE Code (e.g. C-13289)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono"
              />
              <input
                type="text"
                value={collegeForm.location}
                onChange={(e) => setCollegeForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="Location (e.g. Bengaluru, KA)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Authorize College
              </button>
            </form>
          </div>

          {/* Authorized College Data Rows (below Authorized College Accounts div) */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-950">
                  Authorized College List ({pendingColleges.length})
                </h2>
                <p className="text-xs text-slate-500">
                  College accounts authorized or reviewed by the platform appear as rows below.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-600 hover:border-blue-300 hover:bg-blue-50 transition-colors">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload CSV</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleUploadCollegeCsv}
                    className="hidden"
                  />
                </label>
                <a
                  href="#download-authorized-colleges"
                  onClick={handleDownloadAuthorizedColleges}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-600 hover:border-blue-300 hover:bg-blue-50 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Authorized Data
                </a>
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 tabular-nums">
                  {approvedCollegesCount} Verified
                </span>
              </div>
            </div>

            {pendingColleges.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">
                No college accounts authorized yet. Use the form above or upload a CSV to authorize colleges.
              </p>
            ) : filteredColleges.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">
                No college accounts match the current search filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">College Name</th>
                      <th className="py-2.5 pr-4 font-semibold">Email / College ID</th>
                      <th className="py-2.5 pr-4 font-semibold">AISHE Code</th>
                      <th className="py-2.5 pr-4 font-semibold">Location</th>
                      <th className="py-2.5 pr-4 font-semibold">Authorized On</th>
                      <th className="py-2.5 pr-4 font-semibold">Status</th>
                      <th className="py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredColleges.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                          {c.name}
                        </td>
                        <td className="py-3 pr-4 text-slate-600">{c.officialEmail}</td>
                        <td className="py-3 pr-4 font-mono text-slate-700">{c.aisheCode}</td>
                        <td className="py-3 pr-4 text-slate-600">{c.location}</td>
                        <td className="py-3 pr-4 text-slate-500 tabular-nums">{c.appliedOn}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              c.status === 'Approved'
                                ? 'bg-emerald-50 text-emerald-700'
                                : c.status === 'Pending'
                                ? 'bg-blue-50 text-blue-700'
                                : c.status === 'Suspended'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {c.status === 'Approved' ? 'Verified' : c.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          {c.status === 'Pending' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => reviewPendingCollege(c.id, 'Approved')}
                                className="rounded-lg bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-700"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => reviewPendingCollege(c.id, 'Rejected')}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleCollegeStatus(c.id)}
                              className="rounded-lg border border-slate-200 px-3 py-1 font-medium text-slate-700 hover:bg-slate-100"
                            >
                              {c.status === 'Approved' ? 'Suspend' : 'Reactivate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. USER MANAGEMENT */}
      {activeDashboardTab === 'users' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-lg font-bold text-slate-950">
                Manage Users, Roles &amp; Permissions
              </h1>
              <p className="text-xs text-slate-500">
                Assign role permissions and suspend compromised or spam accounts.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 max-w-full">
              {(['all', 'student', 'staff', 'college', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`rounded-md px-2.5 sm:px-3 py-1 text-xs font-medium capitalize whitespace-nowrap ${
                    roleFilter === r ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No registered user accounts match the current filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">User</th>
                    <th className="py-2.5 pr-4 font-semibold">Organization</th>
                    <th className="py-2.5 pr-4 font-semibold">Role</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 text-right font-semibold">Account Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">{u.name}</p>
                        <p className="text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{u.organization}</td>
                      <td className="py-3 pr-4">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            updateUserRoleOrStatus(u.id, { role: e.target.value as UserRole })
                          }
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium capitalize"
                        >
                          <option value="student">Student</option>
                          <option value="staff">Staff</option>
                          <option value="college">College</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`font-semibold ${
                            u.status === 'Active' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            updateUserRoleOrStatus(u.id, {
                              status: u.status === 'Active' ? 'Suspended' : 'Active',
                            })
                          }
                          className="rounded-lg border border-slate-200 px-3 py-1 font-medium text-slate-700 hover:bg-slate-100"
                        >
                          {u.status === 'Active' ? 'Suspend' : 'Restore'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 4. CONTENT MODERATION */}
      {activeDashboardTab === 'moderation' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-950">
              Moderate Posts, Resources &amp; Reported Content
            </h1>
            <p className="text-xs text-slate-500">
              Review flagged community threads and study materials submitted by students or faculty.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {reportedItems.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Moderation queue is clear. No reported posts or materials.
              </p>
            ) : (
              reportedItems.map((item) => (
                <div key={item.id} className="py-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        {item.category} · Reported by {item.reportedBy} · {item.date}
                      </p>
                      <h2 className="font-display text-sm font-bold text-slate-950">{item.title}</h2>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        item.status === 'Open'
                          ? 'text-amber-700'
                          : item.status === 'Removed'
                          ? 'text-rose-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                    Author: <span className="font-semibold">{item.targetAuthor}</span> — &ldquo;
                    {item.excerpt}&rdquo;
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-rose-700 font-medium">Reason: {item.reason}</span>
                    {item.status === 'Open' ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => moderateReportedItem(item.id, 'Dismissed')}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Dismiss Report
                        </button>
                        <button
                          type="button"
                          onClick={() => moderateReportedItem(item.id, 'Removed')}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          Remove Content
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">
                        Resolved ({item.status})
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 5. SUSPICIOUS OR MISLEADING OPPORTUNITIES */}
      {activeDashboardTab === 'opportunities' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-start gap-3">
            <FileWarning className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h1 className="font-display text-lg font-bold text-slate-950">
                Review Suspicious or Misleading Opportunities
              </h1>
              <p className="text-xs text-slate-500">
                Protect students from pay-to-intern scams, unverified recruiter links, and
                phishing forms.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {suspiciousOpportunities.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No suspicious or flagged internship opportunities at this time.
              </p>
            ) : (
              suspiciousOpportunities.map((opp) => (
                <div key={opp.id} className="py-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-rose-700">
                        {opp.riskLevel} Risk · {opp.source} · Flagged {opp.submittedOn}
                        {opp.reportedBy ? ` · Reported by ${opp.reportedBy}` : ''}
                      </p>
                      <h2 className="mt-0.5 font-display text-base font-bold text-slate-950">
                        {opp.title}
                      </h2>
                      <p className="mt-1 text-xs text-slate-600">
                        Flag Reason: <span className="font-medium">{opp.flagReason}</span>
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 break-all">
                        Target URL: {opp.externalUrl}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        opp.status === 'Under Review'
                          ? 'text-amber-700'
                          : opp.status === 'Verified Safe'
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {opp.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => reviewSuspiciousOpportunity(opp.id, 'Verified Safe')}
                      className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Mark Verified Safe
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewSuspiciousOpportunity(opp.id, 'Taken Down')}
                      className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Take Down Opportunity
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* INTERESTED COLLEGES (Contact Us Inquiries & Verification Documents) */}
      {activeDashboardTab === 'interested-colleges' && (
        <InterestedCollegesTab
          searchQuery={searchQuery}
          notify={notify}
          onAuthorizeShortcut={({ name, officialEmail }) => {
            setCollegeForm((prev) => ({
              ...prev,
              name,
              officialEmail,
            }));
            setActiveDashboardTab('colleges');
            notify(`Pre-filled college form for ${name}. Review AISHE code and submit.`);
          }}
        />
      )}

      {/* 6. PLATFORM ACTIVITY & SYSTEM SETTINGS */}
      {(activeDashboardTab === 'activity' || activeDashboardTab === 'settings') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-6">
            <AppearanceSettingCard />
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h1 className="font-display text-lg font-bold text-slate-950">System Settings</h1>
              <div className="divide-y divide-slate-100 text-sm">
              <label className="flex items-center justify-between py-3 cursor-pointer">
                <span className="text-slate-700">Auto-verify AISHE accredited domains</span>
                <input
                  type="checkbox"
                  checked={platformSettings.autoVerifyAishe}
                  onChange={(e) => updatePlatformSettings({ autoVerifyAishe: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
              <label className="flex items-center justify-between py-3 cursor-pointer">
                <span className="text-slate-700">
                  Require faculty approval for student study materials
                </span>
                <input
                  type="checkbox"
                  checked={platformSettings.requireStaffApprovalForResources}
                  onChange={(e) =>
                    updatePlatformSettings({
                      requireStaffApprovalForResources: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
              <label className="flex items-center justify-between py-3 cursor-pointer">
                <span className="text-slate-700">Allow intercollege project team invites</span>
                <input
                  type="checkbox"
                  checked={platformSettings.allowCrossCollegeDirectMessages}
                  onChange={(e) =>
                    updatePlatformSettings({
                      allowCrossCollegeDirectMessages: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Moderation Level
                </label>
                <select
                  value={platformSettings.moderationSensitivity}
                  onChange={(e) =>
                    updatePlatformSettings({
                      moderationSensitivity: e.target.value as 'Standard' | 'Strict',
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <option value="Standard">Standard</option>
                  <option value="Strict">Strict (Fee/Scam Filter)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Max Resource Size (MB)
                </label>
                <input
                  type="number"
                  value={platformSettings.maxUploadSizeMb}
                  onChange={(e) =>
                    updatePlatformSettings({ maxUploadSizeMb: Number(e.target.value) || 25 })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Platform Announcement Banner (Optional)
              </label>
              <input
                type="text"
                value={platformSettings.maintenanceBanner}
                onChange={(e) => updatePlatformSettings({ maintenanceBanner: e.target.value })}
                placeholder="e.g. Smart India Hackathon submissions close Sunday at 11:59 PM"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              />
            </div>
          </div>
        </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-bold text-slate-950 border-b border-slate-100 pb-3">
              Recent Platform Activity Log
            </h2>
            <div className="mt-3 divide-y divide-slate-100 text-xs">
              {activityLogs.length === 0 ? (
                <p className="py-8 text-center text-slate-500">
                  No platform activity recorded yet.
                </p>
              ) : (
                activityLogs.map((log) => (
                  <div key={log.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="text-slate-800">{log.event}</span>
                    <span className="text-slate-400 shrink-0 tabular-nums">{log.time}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
};
