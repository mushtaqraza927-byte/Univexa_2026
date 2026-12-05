import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Home,
  Megaphone,
  Plus,
  Trophy,
  Users,
} from 'lucide-react';
import {
  normalizeCollegeName,
  normalizeSafeExternalUrl,
  useAppState,
} from '../../context/AppStateContext';
import { EventHackathon } from '../../types/univexa';
import { StudyMaterialsSection } from '../common/StudyMaterialsSection';
import { DashboardShell, NavItem } from '../layout/DashboardShell';

const COLLEGE_NAV: NavItem[] = [
  { id: 'overview', label: 'Dashboard', Icon: Home },
  { id: 'profile', label: 'College Info & Staff', Icon: Building2 },
  { id: 'announcements', label: 'Events & Announcements', Icon: Megaphone },
  { id: 'resources', label: 'Study Resources', Icon: BookOpen },
  { id: 'hackathons', label: 'Hackathons & Activities', Icon: Trophy },
  { id: 'analytics', label: 'Engagement Analytics', Icon: BarChart3 },
];

export const CollegeDashboard: React.FC = () => {
  const {
    collegeProfile,
    authorizedStaff,
    authorizedStudents,
    announcements,
    events,
    studyMaterials,
    activeDashboardTab,
    setActiveDashboardTab,
    updateCollegeProfile,
    addAuthorizedStaff,
    toggleStaffStatus,
    addAuthorizedStudent,
    toggleStudentStatus,
    addAnnouncement,
    addEventHackathon,
    notify,
  } = useAppState();

  const [searchQuery, setSearchQuery] = useState('');

  const collegeDisplayName = collegeProfile.name.trim() || 'College Portal';
  const normalizedCollegeName = normalizeCollegeName(collegeProfile.name);
  const collegeAnnouncements = normalizedCollegeName
    ? announcements.filter((an) => {
        const annCollege = (an.college || an.author.replace(/\s+Office$/i, '')).trim();
        return normalizeCollegeName(annCollege) === normalizedCollegeName;
      })
    : announcements;

  // Staff addition form
  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    department: '',
    designation: '',
    assignedClasses: '',
  });

  // Student addition form
  const [studentForm, setStudentForm] = useState({
    name: '',
    email: '',
    rollNo: '',
    branch: '',
    semester: 'Semester 1',
    section: '',
  });

  // Announcement form
  const [annForm, setAnnForm] = useState({
    title: '',
    category: 'General' as 'General' | 'Placements' | 'Workshops' | 'Academics',
    summary: '',
    collegeName: '',
  });

  // Hackathon / Event form
  const [eventForm, setEventForm] = useState({
    title: '',
    type: 'Hackathon' as EventHackathon['type'],
    date: '',
    mode: '',
    capacity: 100,
    prizeOrOutcome: '',
    formLink: '',
    description: '',
  });

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.name.trim() || !staffForm.email.trim()) return;
    addAuthorizedStaff({
      name: staffForm.name.trim(),
      email: staffForm.email.trim(),
      department: staffForm.department.trim() || 'General',
      designation: staffForm.designation.trim() || 'Faculty',
      assignedClasses: staffForm.assignedClasses.split(',').map((c) => c.trim()).filter(Boolean),
    });
    setStaffForm({
      name: '',
      email: '',
      department: '',
      designation: '',
      assignedClasses: '',
    });
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.name.trim() || !studentForm.rollNo.trim()) return;
    addAuthorizedStudent({
      name: studentForm.name.trim(),
      email: studentForm.email.trim(),
      rollNo: studentForm.rollNo.trim().toUpperCase(),
      branch: studentForm.branch.trim() || 'CSE',
      semester: studentForm.semester.trim() || 'Semester 1',
      section: studentForm.section.trim() || 'A',
    });
    setStudentForm({
      name: '',
      email: '',
      rollNo: '',
      branch: '',
      semester: 'Semester 1',
      section: '',
    });
  };

  const handlePublishAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annForm.title.trim()) return;
    const effectiveCollege = collegeProfile.name.trim() || annForm.collegeName.trim();
    if (!effectiveCollege) {
      notify('Please enter your College / Institution Name so same-college students and staff can view this announcement.');
      return;
    }
    if (!collegeProfile.name.trim()) {
      updateCollegeProfile({ name: effectiveCollege });
    }
    addAnnouncement({
      title: annForm.title.trim(),
      category: annForm.category,
      author: `${effectiveCollege} Office`,
      college: effectiveCollege,
      summary: annForm.summary.trim() || 'Official college notice.',
    });
    setAnnForm({ title: '', category: 'General', summary: '', collegeName: '' });
  };

  const handlePublishEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.title.trim()) return;
    const rawFormLink = eventForm.formLink.trim();
    const safeFormLink = rawFormLink ? normalizeSafeExternalUrl(rawFormLink) : '';
    if (rawFormLink && !safeFormLink) {
      notify('Please enter a valid registration form URL (e.g. https://forms.gle/...).');
      return;
    }
    addEventHackathon({
      title: eventForm.title.trim(),
      organizer: collegeDisplayName,
      type: eventForm.type,
      date: eventForm.date.trim() || 'TBD',
      mode: eventForm.mode.trim() || 'Campus / Hybrid',
      capacity: Number(eventForm.capacity) || 100,
      prizeOrOutcome: eventForm.prizeOrOutcome.trim() || 'Participation Certificate',
      formLink: safeFormLink || undefined,
      description: eventForm.description.trim() || 'Official campus event open to students.',
    });
    setEventForm({
      title: '',
      type: 'Hackathon',
      date: '',
      mode: '',
      capacity: 100,
      prizeOrOutcome: '',
      formLink: '',
      description: '',
    });
  };

  const activeStaffCount = authorizedStaff.filter((s) => s.status === 'Active').length;
  const approvedResourcesCount = studyMaterials.filter((m) => m.approved).length;
  const totalHackathonRegistrations = events.reduce((acc, e) => acc + e.registrations, 0);

  return (
    <DashboardShell
      roleLabel="College"
      userName={collegeDisplayName}
      userSubtitle={
        collegeProfile.accreditation.trim()
          ? `College Admin · ${collegeProfile.accreditation.trim()}`
          : 'College Admin'
      }
      searchPlaceholder="Search staff, events, announcements, or resources..."
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      navItems={COLLEGE_NAV}
    >
      {/* 1. OVERVIEW */}
      {activeDashboardTab === 'overview' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-blue-100 bg-gradient-to-r from-slate-50 via-white to-blue-50 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
                {collegeProfile.name.trim()
                  ? `Welcome, ${collegeProfile.name.trim()}`
                  : 'College Management Portal'}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {collegeProfile.location.trim()
                  ? `Together we build a stronger intercollege academic community · ${collegeProfile.location.trim()}`
                  : 'Configure your institution profile, authorize faculty staff, and publish campus events.'}
              </p>
            </div>
            {collegeProfile.code.trim() ? (
              <span className="text-xs font-mono font-semibold text-blue-700">
                {collegeProfile.code}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setActiveDashboardTab('profile')}
                className="text-xs font-semibold text-blue-700 hover:underline shrink-0"
              >
                Set up college profile →
              </button>
            )}
          </div>

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            {[
              {
                label: 'Authorized Staff',
                value: String(authorizedStaff.length),
                sub: `${activeStaffCount} active accounts`,
                Icon: Users,
              },
              {
                label: 'Upcoming Events',
                value: String(events.length),
                sub: 'Published campus events',
                Icon: Calendar,
              },
              {
                label: 'Event Registrations',
                value: totalHackathonRegistrations.toLocaleString(),
                sub: `Across ${events.length} events`,
                Icon: Trophy,
              },
              {
                label: 'Study Resources',
                value: String(studyMaterials.length),
                sub: `${approvedResourcesCount} approved`,
                Icon: CheckCircle2,
              },
            ].map(({ label, value, sub, Icon }) => (
              <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <Icon className="h-4 w-4 text-blue-600" />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-slate-950">{value}</p>
                <p className="mt-1 text-xs text-slate-500">{sub}</p>
              </div>
            ))}
          </div>

          {/* Announcements + Events + Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-display text-sm font-bold text-slate-950">
                  Recent Announcements
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('announcements')}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {collegeAnnouncements.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No announcements published yet.
                  </p>
                ) : (
                  collegeAnnouncements.slice(0, 3).map((an) => (
                    <div key={an.id} className="py-3">
                      <p className="text-sm font-semibold text-slate-900">{an.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {an.date} · {an.category}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-display text-sm font-bold text-slate-950">Upcoming Events</h2>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('hackathons')}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {events.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No events or hackathons scheduled yet.
                  </p>
                ) : (
                  events.slice(0, 3).map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{ev.title}</p>
                        <p className="text-xs text-slate-500">
                          {ev.date} · {ev.mode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveDashboardTab('hackathons')}
                        className="shrink-0 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Manage
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-sm font-bold text-slate-950 border-b border-slate-100 pb-3">
                Quick Actions
              </h2>
              <div className="mt-3 space-y-2.5">
                {[
                  { label: 'Publish Event', tab: 'announcements' },
                  { label: 'Add Study Material', tab: 'resources' },
                  { label: 'Manage Hackathon', tab: 'hackathons' },
                  { label: 'Authorize Staff Account', tab: 'profile' },
                ].map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onClick={() => setActiveDashboardTab(act.tab)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
                  >
                    <span>{act.label}</span>
                    <Plus className="h-3.5 w-3.5 text-blue-600" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. COLLEGE INFO & AUTHORIZED STAFF */}
      {activeDashboardTab === 'profile' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h1 className="font-display text-lg font-bold text-slate-950">
              College Profile &amp; Accreditation
            </h1>
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Institution Name
                </label>
                <input
                  type="text"
                  value={collegeProfile.name}
                  onChange={(e) => updateCollegeProfile({ name: e.target.value })}
                  placeholder="Enter college or university name"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
                <input
                  type="text"
                  value={collegeProfile.location}
                  onChange={(e) => updateCollegeProfile({ location: e.target.value })}
                  placeholder="City, State"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Accreditation
                </label>
                <input
                  type="text"
                  value={collegeProfile.accreditation}
                  onChange={(e) => updateCollegeProfile({ accreditation: e.target.value })}
                  placeholder="e.g. NAAC A+ · Autonomous"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Placement Cell Email
                </label>
                <input
                  type="email"
                  value={collegeProfile.placementEmail}
                  onChange={(e) => updateCollegeProfile({ placementEmail: e.target.value })}
                  placeholder="placements@college.edu.in"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                Authorized Staff Accounts
              </h2>
              <p className="text-xs text-slate-500">
                Grant faculty access to manage classes, upload materials, and track student progress.
              </p>
            </div>

            <form
              onSubmit={handleAddStaff}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <input
                type="text"
                required
                value={staffForm.name}
                onChange={(e) => setStaffForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Faculty Name"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="email"
                required
                value={staffForm.email}
                onChange={(e) => setStaffForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Official Email"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={staffForm.department}
                onChange={(e) => setStaffForm((p) => ({ ...p, department: e.target.value }))}
                placeholder="Department (e.g. CSE)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={staffForm.assignedClasses}
                onChange={(e) => setStaffForm((p) => ({ ...p, assignedClasses: e.target.value }))}
                placeholder="Assigned classes (comma separated)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Authorize Staff
              </button>
            </form>

            {authorizedStaff.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No faculty accounts authorized yet. Add a faculty member above.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">Faculty Name</th>
                      <th className="py-2.5 pr-4 font-semibold">Department</th>
                      <th className="py-2.5 pr-4 font-semibold">Assigned Classes</th>
                      <th className="py-2.5 pr-4 font-semibold">Status</th>
                      <th className="py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {authorizedStaff.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-slate-900">{s.name}</p>
                          <p className="text-slate-500">{s.email}</p>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">{s.department}</td>
                        <td className="py-3 pr-4 text-slate-600">
                          {s.assignedClasses.join(', ') || 'Unassigned'}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`font-semibold ${
                              s.status === 'Active' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleStaffStatus(s.id)}
                            className="rounded-lg border border-slate-200 px-3 py-1 font-medium text-slate-700 hover:bg-slate-100"
                          >
                            {s.status === 'Active' ? 'Suspend' : 'Reactivate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Authorized Student Accounts */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                Authorized Student Accounts
              </h2>
              <p className="text-xs text-slate-500">
                Pre-authorize official student accounts, USNs, and sections for campus access and event registrations.
              </p>
            </div>

            <form
              onSubmit={handleAddStudent}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <input
                type="text"
                required
                value={studentForm.name}
                onChange={(e) => setStudentForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Student Name"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="email"
                required
                value={studentForm.email}
                onChange={(e) => setStudentForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Student Email"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={studentForm.rollNo}
                onChange={(e) => setStudentForm((p) => ({ ...p, rollNo: e.target.value.toUpperCase() }))}
                placeholder="USN / Roll No"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono"
              />
              <input
                type="text"
                value={studentForm.branch}
                onChange={(e) => setStudentForm((p) => ({ ...p, branch: e.target.value }))}
                placeholder="Branch (e.g. CSE)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={studentForm.semester}
                onChange={(e) => setStudentForm((p) => ({ ...p, semester: e.target.value }))}
                placeholder="Semester"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={studentForm.section}
                onChange={(e) => setStudentForm((p) => ({ ...p, section: e.target.value }))}
                placeholder="Section"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Authorize Student
              </button>
            </form>

            {authorizedStudents.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No student accounts authorized yet. Add an official student above.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">Student Name</th>
                      <th className="py-2.5 pr-4 font-semibold">USN</th>
                      <th className="py-2.5 pr-4 font-semibold">Branch &amp; Semester</th>
                      <th className="py-2.5 pr-4 font-semibold">Section</th>
                      <th className="py-2.5 pr-4 font-semibold">Status</th>
                      <th className="py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {authorizedStudents.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-slate-900">{st.name}</p>
                          <p className="text-slate-500">{st.email}</p>
                        </td>
                        <td className="py-3 pr-4 font-mono text-slate-700">{st.rollNo}</td>
                        <td className="py-3 pr-4 text-slate-600">
                          {[st.branch, st.semester].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="py-3 pr-4 text-slate-700 font-medium">
                          {st.section ? `Section ${st.section}` : '—'}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`font-semibold ${
                              st.status === 'Active' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {st.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleStudentStatus(st.id)}
                            className="rounded-lg border border-slate-200 px-3 py-1 font-medium text-slate-700 hover:bg-slate-100"
                          >
                            {st.status === 'Active' ? 'Suspend' : 'Reactivate'}
                          </button>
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

      {/* 3. EVENTS & ANNOUNCEMENTS */}
      {activeDashboardTab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublishAnnouncement}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <h1 className="font-display text-base font-bold text-slate-950">
              Publish College Announcement
            </h1>
            {!normalizedCollegeName && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  College / Institution Name
                </label>
                <input
                  type="text"
                  required
                  value={annForm.collegeName}
                  onChange={(e) => setAnnForm((p) => ({ ...p, collegeName: e.target.value }))}
                  placeholder="Enter your college name"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                type="text"
                required
                value={annForm.title}
                onChange={(e) => setAnnForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Semester 6 Mini-Project Expo"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={annForm.category}
                onChange={(e) =>
                  setAnnForm((p) => ({
                    ...p,
                    category: e.target.value as 'General' | 'Placements' | 'Workshops' | 'Academics',
                  }))
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="General">General</option>
                <option value="Placements">Placements</option>
                <option value="Workshops">Workshops</option>
                <option value="Academics">Academics</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Details</label>
              <textarea
                rows={3}
                value={annForm.summary}
                onChange={(e) => setAnnForm((p) => ({ ...p, summary: e.target.value }))}
                placeholder="Key dates, venue, and eligibility instructions..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Publish Announcement
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-950 border-b border-slate-100 pb-3">
              Published College Notices ({collegeAnnouncements.length})
            </h2>
            {!normalizedCollegeName && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Set your College Name in{' '}
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('profile')}
                  className="font-semibold underline"
                >
                  College Info &amp; Staff
                </button>{' '}
                so students and staff from your college can receive these announcements.
              </p>
            )}
            <div className="mt-3 divide-y divide-slate-100">
              {collegeAnnouncements.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No college notices published yet.
                </p>
              ) : (
                collegeAnnouncements.map((an) => (
                  <div key={an.id} className="py-4">
                    <p className="text-xs font-medium text-blue-700">
                      {an.category} · {an.date} · {an.author}
                    </p>
                    <h3 className="mt-1 font-display text-sm font-bold text-slate-950">{an.title}</h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{an.summary}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. APPROVED STUDY RESOURCES */}
      {activeDashboardTab === 'resources' && (
        <StudyMaterialsSection
          authorName={`${collegeDisplayName} Academic Cell`}
          authorRole="College"
          collegeName={collegeDisplayName}
          ownerKey={`college:${normalizedCollegeName || 'portal'}`}
          searchQuery={searchQuery}
          initialShowUpload
          canApprove
        />
      )}

      {/* 5. HACKATHONS & ACTIVITIES */}
      {activeDashboardTab === 'hackathons' && (
        <div className="space-y-6">
          <form
            onSubmit={handlePublishEvent}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <h1 className="font-display text-base font-bold text-slate-950">
              Create Hackathon or College-Level Activity
            </h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={eventForm.title}
                onChange={(e) => setEventForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Hackathon / Event Title"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              />
              <select
                value={eventForm.type}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, type: e.target.value as EventHackathon['type'] }))
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <option value="Hackathon">Hackathon</option>
                <option value="College Fest">College Fest</option>
                <option value="Workshop">Workshop</option>
                <option value="Tech Talk">Tech Talk</option>
              </select>
              <input
                type="text"
                value={eventForm.date}
                onChange={(e) => setEventForm((p) => ({ ...p, date: e.target.value }))}
                placeholder="Date (e.g. Nov 20, 2026)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              />
              <input
                type="number"
                min={1}
                value={eventForm.capacity}
                onChange={(e) => setEventForm((p) => ({ ...p, capacity: Number(e.target.value) }))}
                placeholder="Capacity"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs tabular-nums"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={eventForm.mode}
                onChange={(e) => setEventForm((p) => ({ ...p, mode: e.target.value }))}
                placeholder="Venue / Mode (e.g. Main Campus · Hybrid)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={eventForm.prizeOrOutcome}
                onChange={(e) => setEventForm((p) => ({ ...p, prizeOrOutcome: e.target.value }))}
                placeholder="Outcome or Prize (e.g. Certificates + Internship Track)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <input
                type="text"
                inputMode="url"
                value={eventForm.formLink}
                onChange={(e) => setEventForm((p) => ({ ...p, formLink: e.target.value }))}
                placeholder="Registration Form Link (Optional, e.g. https://forms.gle/...)"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={eventForm.description}
                onChange={(e) => setEventForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Description, themes, and eligibility..."
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
              >
                Publish Hackathon
              </button>
            </div>
          </form>

          {events.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">No events published yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Use the form above to publish a hackathon, fest, workshop, or guest lecture.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {events.map((ev) => {
                const pct =
                  ev.capacity > 0
                    ? Math.min(100, Math.round((ev.registrations / ev.capacity) * 100))
                    : 0;
                const safeFormLink = normalizeSafeExternalUrl(ev.formLink);
                return (
                  <div key={ev.id} className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          {ev.type} · {ev.date} · {ev.mode}
                        </p>
                        <h3 className="mt-1 font-display text-base font-bold text-slate-950">
                          {ev.title}
                        </h3>
                      </div>
                      <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                        {ev.registrations}/{ev.capacity}
                      </span>
                    </div>
                    <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="text-xs text-slate-500 tabular-nums">
                        {pct}% registration capacity filled · {ev.prizeOrOutcome}
                      </p>
                      {safeFormLink && (
                        <a
                          href={safeFormLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          Registration Form
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 6. ENGAGEMENT ANALYTICS */}
      {activeDashboardTab === 'analytics' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h1 className="font-display text-lg font-bold text-slate-950">
              Participation &amp; Engagement Analytics
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Live campus metrics computed from published events, study resources, staff accounts,
              and announcements.
            </p>

            {events.length === 0 &&
            studyMaterials.length === 0 &&
            authorizedStaff.length === 0 &&
            announcements.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center">
                <p className="text-sm font-semibold text-slate-900">No campus activity data yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Authorize faculty, publish events, or share approved study materials to populate live analytics.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <div className="space-y-4">
                  {[
                    {
                      label: 'Approved Study Resources',
                      count: approvedResourcesCount,
                      total: Math.max(1, studyMaterials.length),
                      suffix: `${approvedResourcesCount} of ${studyMaterials.length} total`,
                    },
                    {
                      label: 'Active Faculty Accounts',
                      count: activeStaffCount,
                      total: Math.max(1, authorizedStaff.length),
                      suffix: `${activeStaffCount} of ${authorizedStaff.length} staff`,
                    },
                    {
                      label: 'Hackathon / Event Capacity Filled',
                      count: totalHackathonRegistrations,
                      total: Math.max(
                        1,
                        events.reduce((acc, ev) => acc + ev.capacity, 0)
                      ),
                      suffix: `${totalHackathonRegistrations} registrations`,
                    },
                  ].map((metric) => {
                    const pct = Math.min(100, Math.round((metric.count / metric.total) * 100));
                    return (
                      <div key={metric.label}>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-semibold text-slate-800">{metric.label}</span>
                          <span className="font-mono text-slate-600 tabular-nums">
                            {pct}% ({metric.suffix})
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">Live Campus Totals</p>
                  <div className="grid grid-cols-2 gap-3 tabular-nums">
                    <div className="rounded-lg bg-white border border-slate-200 p-3">
                      <p className="text-[11px] text-slate-500">Announcements</p>
                      <p className="font-display text-lg font-bold text-slate-950">
                        {announcements.length}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white border border-slate-200 p-3">
                      <p className="text-[11px] text-slate-500">Material Downloads</p>
                      <p className="font-display text-lg font-bold text-slate-950">
                        {studyMaterials.reduce((acc, m) => acc + m.downloads, 0)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white border border-slate-200 p-3">
                      <p className="text-[11px] text-slate-500">Published Events</p>
                      <p className="font-display text-lg font-bold text-slate-950">
                        {events.length}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white border border-slate-200 p-3">
                      <p className="text-[11px] text-slate-500">Staff Members</p>
                      <p className="font-display text-lg font-bold text-slate-950">
                        {authorizedStaff.length}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 7. SETTINGS */}
      {activeDashboardTab === 'settings' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h1 className="font-display text-lg font-bold text-slate-950">College Portal Settings</h1>
          <div className="divide-y divide-slate-100 text-sm">
            {[
              'Require faculty verification before publishing student notes',
              'Allow intercollege teams to register for campus hackathons',
              'Email weekly participation digest to Department Heads',
            ].map((item, idx) => (
              <label key={idx} className="flex items-center justify-between py-3 cursor-pointer">
                <span className="text-slate-700">{item}</span>
                <input
                  type="checkbox"
                  defaultChecked
                  onChange={() => notify('College preference updated.')}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </DashboardShell>
  );
};
