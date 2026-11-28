import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  FileWarning,
  Flag,
  Home,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { UserRole } from '../../types/univexa';
import { DashboardShell, NavItem } from '../layout/DashboardShell';

const ADMIN_NAV: NavItem[] = [
  { id: 'overview', label: 'Dashboard', Icon: Home },
  { id: 'colleges', label: 'College Verification', Icon: Building2 },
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
    platformSettings,
    activeDashboardTab,
    setActiveDashboardTab,
    reviewPendingCollege,
    updateUserRoleOrStatus,
    moderateReportedItem,
    reviewSuspiciousOpportunity,
    updatePlatformSettings,
  } = useAppState();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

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
  const approvedCollegesCount =
    178 + pendingColleges.filter((c) => c.status === 'Approved').length;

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
              { label: 'Total Colleges', value: String(approvedCollegesCount), Icon: Building2, tone: 'text-blue-700' },
              { label: 'Total Students', value: '24,560', Icon: Users, tone: 'text-emerald-700' },
              {
                label: 'Total Posts',
                value: (8909 + communityPosts.length).toLocaleString(),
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
                                c.status === 'Approved' ? 'text-emerald-700' : 'text-rose-700'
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
              </div>
            </div>
          </div>

          {/* Platform Activity Chart + Quick Links */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-display text-base font-bold text-slate-950">
                  Platform Activity (Oct 12 – Oct 18)
                </h2>
                <div className="flex items-center gap-4 text-xs text-slate-600">
                  <span className="font-semibold text-blue-700">Students</span>
                  <span className="font-semibold text-emerald-700">Posts</span>
                  <span className="font-semibold text-violet-700">Events</span>
                </div>
              </div>
              <svg
                viewBox="0 0 560 170"
                className="w-full h-44"
                role="img"
                aria-label="Platform activity trends chart"
              >
                {[30, 70, 110, 145].map((y) => (
                  <line key={y} x1="40" y1={y} x2="540" y2={y} stroke="#f1f5f9" strokeWidth="1" />
                ))}
                {/* Students line */}
                <polyline
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2.5"
                  points="60,122 135,114 210,104 285,96 360,82 435,66 510,50"
                />
                {/* Posts line */}
                <polyline
                  fill="none"
                  stroke="#16a34a"
                  strokeWidth="2.5"
                  points="60,134 135,129 210,124 285,116 360,108 435,98 510,88"
                />
                {/* Events line */}
                <polyline
                  fill="none"
                  stroke="#7c3aed"
                  strokeWidth="2.5"
                  points="60,142 135,139 210,135 285,132 360,125 435,118 510,112"
                />
                {['Oct 12', 'Oct 13', 'Oct 14', 'Oct 15', 'Oct 16', 'Oct 17', 'Oct 18'].map(
                  (d, idx) => (
                    <text
                      key={d}
                      x={60 + idx * 75}
                      y="163"
                      textAnchor="middle"
                      fontSize="10"
                      fill="#64748b"
                    >
                      {d}
                    </text>
                  )
                )}
              </svg>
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
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-950">
              Approve &amp; Verify College Accounts
            </h1>
            <p className="text-xs text-slate-500">
              Validate AISHE registration codes and official institutional domains before onboarding.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingColleges.map((c) => (
              <div
                key={c.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4"
              >
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-950">{c.name}</h2>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {c.location} · {c.aisheCode} · {c.officialEmail} · Applied {c.appliedOn}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => reviewPendingCollege(c.id, 'Approved')}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                      c.status === 'Approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    {c.status === 'Approved' ? 'Verified' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewPendingCollege(c.id, 'Rejected')}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                      c.status === 'Rejected'
                        ? 'bg-rose-100 text-rose-800'
                        : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                    }`}
                  >
                    {c.status === 'Rejected' ? 'Rejected' : 'Reject'}
                  </button>
                </div>
              </div>
            ))}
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
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['all', 'student', 'staff', 'college', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize ${
                    roleFilter === r ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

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
            {reportedItems.map((item) => (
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
                </div>
              </div>
            ))}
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
            {suspiciousOpportunities.map((opp) => (
              <div key={opp.id} className="py-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-rose-700">
                      {opp.riskLevel} Risk · {opp.source} · Flagged {opp.submittedOn}
                    </p>
                    <h2 className="mt-0.5 font-display text-base font-bold text-slate-950">
                      {opp.title}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      Flag Reason: <span className="font-medium">{opp.flagReason}</span>
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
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
            ))}
          </div>
        </div>
      )}

      {/* 6. PLATFORM ACTIVITY & SYSTEM SETTINGS */}
      {(activeDashboardTab === 'activity' || activeDashboardTab === 'settings') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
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

          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-bold text-slate-950 border-b border-slate-100 pb-3">
              Recent Platform Activity Log
            </h2>
            <div className="mt-3 divide-y divide-slate-100 text-xs">
              {[
                {
                  event: 'ABC Engineering College published AI & Web Hackathon 2026',
                  time: '12 mins ago',
                },
                {
                  event: 'Prof. Ananya Sharma uploaded Operating Systems Lab Manual',
                  time: '2 hours ago',
                },
                {
                  event: 'Automated scam detector flagged "Guaranteed MNC Internship"',
                  time: '4 hours ago',
                },
                {
                  event: 'Green Valley College submitted AISHE verification documents',
                  time: '1 day ago',
                },
              ].map((log, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3 py-3">
                  <span className="text-slate-800">{log.event}</span>
                  <span className="text-slate-400 shrink-0 tabular-nums">{log.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
};
