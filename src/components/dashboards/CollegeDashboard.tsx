import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  GraduationCap,
  Home,
  Megaphone,
  Pencil,
  Plus,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import {
  normalizeCollegeName,
  normalizeSafeExternalUrl,
  useAppState,
} from '../../context/AppStateContext';
import { EventHackathon, OpportunityScope } from '../../types/univexa';
import { AppearanceSettingCard } from '../common/AppearanceSettingCard';
import { PasswordSettingsCard } from '../common/PasswordSettingsCard';
import { DownloadableImage } from '../common/DownloadableImage';
import { PlacementUploadPanel } from '../common/PlacementUploadPanel';
import { StudyMaterialsSection } from '../common/StudyMaterialsSection';
import { DashboardShell, NavItem } from '../layout/DashboardShell';

const formatIsoToDisplayDate = (rawDate: string): string => {
  const trimmed = rawDate.trim();
  if (!trimmed) return 'TBD';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const parsed = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  return trimmed;
};

const parseDisplayDateToIso = (displayDate: string): string => {
  const trimmed = displayDate.trim();
  if (!trimmed || trimmed.toUpperCase() === 'TBD') return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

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
    currentUserId,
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
    importAuthorizedStaff,
    toggleStaffStatus,
    addAuthorizedStudent,
    importAuthorizedStudents,
    toggleStudentStatus,
    addAnnouncement,
    addEventHackathon,
    updateEventHackathon,
    notify,
  } = useAppState();

  const [searchQuery, setSearchQuery] = useState('');
  const [collegeProfileDraft, setCollegeProfileDraft] = useState({
    name: collegeProfile.name,
    location: collegeProfile.location,
    accreditation: collegeProfile.accreditation,
    placementEmail: collegeProfile.placementEmail,
  });

  useEffect(() => {
    setCollegeProfileDraft({
      name: collegeProfile.name,
      location: collegeProfile.location,
      accreditation: collegeProfile.accreditation,
      placementEmail: collegeProfile.placementEmail,
    });
  }, [
    collegeProfile.name,
    collegeProfile.location,
    collegeProfile.accreditation,
    collegeProfile.placementEmail,
  ]);

  const handleSaveCollegeProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateCollegeProfile({
      name: collegeProfileDraft.name.trim(),
      location: collegeProfileDraft.location.trim(),
      accreditation: collegeProfileDraft.accreditation.trim(),
      placementEmail: collegeProfileDraft.placementEmail.trim(),
    });
  };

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

  // Hackathon / Event & Placement sub-tab
  const [hackathonsSubTab, setHackathonsSubTab] = useState<'events' | 'placements'>('events');
  const [eventForm, setEventForm] = useState({
    title: '',
    type: 'Hackathon' as EventHackathon['type'],
    scope: 'Inter-College' as OpportunityScope,
    date: '',
    mode: '',
    capacity: 100,
    registrations: 0,
    prizeOrOutcome: '',
    formLink: '',
    imageUrl: '',
    imageName: '',
    description: '',
  });
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editEventForm, setEditEventForm] = useState({
    title: '',
    type: 'Hackathon' as EventHackathon['type'],
    scope: 'Inter-College' as OpportunityScope,
    date: '',
    mode: '',
    capacity: 100,
    registrations: 0,
    prizeOrOutcome: '',
    formLink: '',
    imageUrl: '',
    imageName: '',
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
      scope: eventForm.scope,
      date: formatIsoToDisplayDate(eventForm.date),
      mode: eventForm.mode.trim() || 'Campus / Hybrid',
      capacity: Math.max(1, Number(eventForm.capacity) || 100),
      registrations: Math.max(0, Math.floor(Number(eventForm.registrations) || 0)),
      prizeOrOutcome: eventForm.prizeOrOutcome.trim() || 'Participation Certificate',
      formLink: safeFormLink || undefined,
      imageUrl: eventForm.imageUrl || undefined,
      description: eventForm.description.trim() || 'Official campus event open to students.',
    });
    setEventForm({
      title: '',
      type: 'Hackathon',
      scope: 'Inter-College',
      date: '',
      mode: '',
      capacity: 100,
      registrations: 0,
      prizeOrOutcome: '',
      formLink: '',
      imageUrl: '',
      imageName: '',
      description: '',
    });
  };

  const startEditingEvent = (ev: EventHackathon) => {
    setEditingEventId(ev.id);
    setEditEventForm({
      title: ev.title,
      type: ev.type,
      scope: ev.scope === 'Intra-College' ? 'Intra-College' : 'Inter-College',
      date: parseDisplayDateToIso(ev.date),
      mode: ev.mode,
      capacity: ev.capacity,
      registrations: ev.registrations,
      prizeOrOutcome: ev.prizeOrOutcome || '',
      formLink: ev.formLink || '',
      imageUrl: ev.imageUrl || '',
      imageName: ev.imageUrl ? 'Current flyer image' : '',
      description: ev.description,
    });
  };

  const handleSaveEventEdit = (e: React.FormEvent, eventId: string) => {
    e.preventDefault();
    if (!editEventForm.title.trim()) return;
    const rawFormLink = editEventForm.formLink.trim();
    const safeFormLink = rawFormLink ? normalizeSafeExternalUrl(rawFormLink) : '';
    if (rawFormLink && !safeFormLink) {
      notify('Please enter a valid registration form URL (e.g. https://forms.gle/...).');
      return;
    }
    updateEventHackathon(eventId, {
      title: editEventForm.title.trim(),
      type: editEventForm.type,
      scope: editEventForm.scope,
      date: formatIsoToDisplayDate(editEventForm.date),
      mode: editEventForm.mode.trim() || 'Campus / Hybrid',
      capacity: Math.max(1, Number(editEventForm.capacity) || 100),
      registrations: Math.max(0, Math.floor(Number(editEventForm.registrations) || 0)),
      prizeOrOutcome: editEventForm.prizeOrOutcome.trim() || 'Participation Certificate',
      formLink: safeFormLink,
      imageUrl: editEventForm.imageUrl || undefined,
      description: editEventForm.description.trim() || 'Official campus event open to students.',
    });
    setEditingEventId(null);
  };

  const activeStaffCount = authorizedStaff.filter((s) => s.status === 'Active').length;
  const activeStudentCount = authorizedStudents.filter((s) => s.status === 'Active').length;
  const approvedResourcesCount = studyMaterials.filter((m) => m.approved).length;
  const totalHackathonRegistrations = events.reduce((acc, e) => acc + e.registrations, 0);

  const escapeCsvCell = (value: string): string => {
    const str = String(value ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const triggerCsvDownload = (filename: string, headers: string[], rows: string[][]) => {
    const csvLines = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))];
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

  const handleDownloadAuthorizedStaff = (e: React.MouseEvent) => {
    e.preventDefault();
    if (authorizedStaff.length === 0) {
      notify('No authorized staff data to download yet.');
      return;
    }
    triggerCsvDownload(
      'authorized-staff-data.csv',
      ['Faculty Name', 'Email / Staff ID', 'Department', 'Designation', 'Assigned Classes', 'Status'],
      authorizedStaff.map((s) => [
        s.name,
        s.email,
        s.department,
        s.designation || 'Faculty',
        s.assignedClasses.join('; ') || 'Unassigned',
        s.status,
      ])
    );
    notify('Authorized staff data download started.');
  };

  const handleDownloadAuthorizedStudents = (e: React.MouseEvent) => {
    e.preventDefault();
    if (authorizedStudents.length === 0) {
      notify('No authorized student data to download yet.');
      return;
    }
    triggerCsvDownload(
      'authorized-students-data.csv',
      ['Student Name', 'Email', 'USN / Roll No', 'Branch', 'Semester', 'Section', 'Status'],
      authorizedStudents.map((st) => [
        st.name,
        st.email || '',
        st.rollNo,
        st.branch || '',
        st.semester || '',
        st.section || '',
        st.status,
      ])
    );
    notify('Authorized student data download started.');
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

  const handleUploadStaffCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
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
        ['name', 'facultyname', 'staffname', 'email', 'staffid', 'department', 'status'].includes(c)
      );

      const dataRows = hasHeader ? rows.slice(1) : rows;
      const idxOf = (aliases: string[], fallback: number): number => {
        if (!hasHeader) return fallback;
        const found = firstRowNorm.findIndex((c) => aliases.includes(c));
        return found >= 0 ? found : -1;
      };

      const nameIdx = idxOf(['facultyname', 'staffname', 'name', 'fullname'], 0);
      const emailIdx = idxOf(['emailstaffid', 'officialemail', 'email', 'staffid', 'id'], 1);
      const deptIdx = idxOf(['department', 'dept', 'branch'], 2);
      const desigIdx = idxOf(['designation', 'role', 'title'], 3);
      const classesIdx = idxOf(['assignedclasses', 'classes', 'sections'], hasHeader ? -1 : 4);
      const statusIdx = idxOf(['status', 'accountstatus'], hasHeader ? -1 : 5);

      const parsedStaff = dataRows
        .map((cols) => {
          const name = (nameIdx >= 0 ? cols[nameIdx] : '')?.trim() || '';
          const email = (emailIdx >= 0 ? cols[emailIdx] : '')?.trim() || '';
          if (!name && !email) return null;
          const rawClasses = (classesIdx >= 0 ? cols[classesIdx] : '')?.trim() || '';
          const rawStatus = (statusIdx >= 0 ? cols[statusIdx] : '')?.trim().toLowerCase();
          return {
            name: name || email,
            email: email || 'Unassigned',
            department: (deptIdx >= 0 ? cols[deptIdx] : '')?.trim() || 'General',
            designation: (desigIdx >= 0 ? cols[desigIdx] : '')?.trim() || 'Faculty',
            assignedClasses: rawClasses
              .split(/[;,]/)
              .map((c) => c.trim())
              .filter((c) => c && c.toLowerCase() !== 'unassigned'),
            status: (rawStatus === 'suspended' ? 'Suspended' : 'Active') as 'Active' | 'Suspended',
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      if (parsedStaff.length === 0) {
        notify('No valid staff rows found in the CSV file.');
        return;
      }
      importAuthorizedStaff(parsedStaff);
    };
    reader.readAsText(file);
  };

  const handleUploadStudentCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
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
        ['name', 'studentname', 'usn', 'rollno', 'usnrollno', 'email', 'branch', 'section'].includes(c)
      );

      const dataRows = hasHeader ? rows.slice(1) : rows;
      const idxOf = (aliases: string[], fallback: number): number => {
        if (!hasHeader) return fallback;
        const found = firstRowNorm.findIndex((c) => aliases.includes(c));
        return found >= 0 ? found : -1;
      };

      const nameIdx = idxOf(['studentname', 'name', 'fullname'], 0);
      const emailIdx = idxOf(['studentemail', 'email'], 1);
      const rollIdx = idxOf(['usnrollno', 'usn', 'rollno', 'rollnumber', 'regno'], 2);
      const branchIdx = idxOf(['branch', 'department', 'dept'], 3);
      const semIdx = idxOf(['semester', 'sem'], 4);
      const secIdx = idxOf(['section', 'sec'], 5);
      const statusIdx = idxOf(['status', 'accountstatus'], 6);

      const parsedStudents = dataRows
        .map((cols) => {
          const name = (nameIdx >= 0 ? cols[nameIdx] : '')?.trim() || '';
          const email = (emailIdx >= 0 ? cols[emailIdx] : '')?.trim() || '';
          const rollNo = ((rollIdx >= 0 ? cols[rollIdx] : '')?.trim() || '').toUpperCase();
          if (!name && !rollNo && !email) return null;
          const rawStatus = (statusIdx >= 0 ? cols[statusIdx] : '')?.trim().toLowerCase();
          return {
            name: name || rollNo || email,
            email,
            rollNo: rollNo || 'N/A',
            branch: (branchIdx >= 0 ? cols[branchIdx] : '')?.trim() || 'CSE',
            semester: (semIdx >= 0 ? cols[semIdx] : '')?.trim() || 'Semester 1',
            section: ((secIdx >= 0 ? cols[secIdx] : '')?.trim() || 'A').replace(/^section\s+/i, ''),
            status: (rawStatus === 'suspended' ? 'Suspended' : 'Active') as 'Active' | 'Suspended',
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      if (parsedStudents.length === 0) {
        notify('No valid student rows found in the CSV file.');
        return;
      }
      importAuthorizedStudents(parsedStudents);
    };
    reader.readAsText(file);
  };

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
            <form onSubmit={handleSaveCollegeProfile}>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Institution Name
                  </label>
                  <input
                    type="text"
                    value={collegeProfileDraft.name}
                    onChange={(e) =>
                      setCollegeProfileDraft((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="e.g. RV Institute of Technology"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
                  <input
                    type="text"
                    value={collegeProfileDraft.location}
                    onChange={(e) =>
                      setCollegeProfileDraft((p) => ({ ...p, location: e.target.value }))
                    }
                    placeholder="e.g. Bengaluru, Karnataka"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Accreditation
                  </label>
                  <input
                    type="text"
                    value={collegeProfileDraft.accreditation}
                    onChange={(e) =>
                      setCollegeProfileDraft((p) => ({ ...p, accreditation: e.target.value }))
                    }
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
                    value={collegeProfileDraft.placementEmail}
                    onChange={(e) =>
                      setCollegeProfileDraft((p) => ({ ...p, placementEmail: e.target.value }))
                    }
                    placeholder="e.g. placements@rvit.edu.in"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    setCollegeProfileDraft({
                      name: 'RV Institute of Technology',
                      location: 'Bengaluru, Karnataka',
                      accreditation: 'NAAC A+ · Autonomous',
                      placementEmail: 'placements@rvit.edu.in',
                    })
                  }
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Fill Sample Input
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
                >
                  Save College Details
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-950">
                  Authorized Staff Accounts
                </h2>
                <p className="text-xs text-slate-500">
                  Grant faculty access to manage classes, upload materials, and track student progress.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setStaffForm({
                    name: 'Dr. Ananya Rao',
                    email: 'ananya.rao@college.edu.in',
                    department: 'CSE',
                    designation: 'Associate Professor',
                    assignedClasses: '6th Sem A, 6th Sem B',
                  })
                }
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Fill Sample Input
              </button>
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
                placeholder="Faculty Name (e.g. Dr. Ananya Rao)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={staffForm.email}
                onChange={(e) => setStaffForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Email or Staff ID (e.g. STAFF-104)"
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
                placeholder="Classes (e.g. 6th Sem A, 6th Sem B)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Authorize Staff
              </button>
            </form>
          </div>

          {/* Authorized Staff Data Rows (below Authorized Staff Accounts div) */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-950">
                  Authorized Staff List ({authorizedStaff.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Staff accounts authorized by the institution appear as rows below.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-600 hover:border-blue-300 hover:bg-blue-50 transition-colors">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload CSV</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleUploadStaffCsv}
                    className="hidden"
                  />
                </label>
                <a
                  href="#download-authorized-staff"
                  onClick={handleDownloadAuthorizedStaff}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-600 hover:border-blue-300 hover:bg-blue-50 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Authorized Data
                </a>
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 tabular-nums">
                  {activeStaffCount} Active
                </span>
              </div>
            </div>

            {authorizedStaff.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">
                No faculty accounts authorized yet. Use the form above to authorize a staff member.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">Faculty Name</th>
                      <th className="py-2.5 pr-4 font-semibold">Email / Staff ID</th>
                      <th className="py-2.5 pr-4 font-semibold">Department</th>
                      <th className="py-2.5 pr-4 font-semibold">Assigned Classes</th>
                      <th className="py-2.5 pr-4 font-semibold">Status</th>
                      <th className="py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {authorizedStaff
                      .filter((s) => {
                        const q = searchQuery.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          s.name.toLowerCase().includes(q) ||
                          s.email.toLowerCase().includes(q) ||
                          s.department.toLowerCase().includes(q) ||
                          s.assignedClasses.some((c) => c.toLowerCase().includes(q))
                        );
                      })
                      .map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                            {s.name}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">{s.email}</td>
                          <td className="py-3 pr-4 text-slate-600">{s.department}</td>
                          <td className="py-3 pr-4 text-slate-600">
                            {s.assignedClasses.join(', ') || 'Unassigned'}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                s.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-950">
                  Authorized Student Accounts
                </h2>
                <p className="text-xs text-slate-500">
                  Pre-authorize official student accounts, USNs, and sections for campus access and event registrations.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setStudentForm({
                    name: 'Aarav Sharma',
                    email: 'aarav.sharma@college.edu.in',
                    rollNo: '1RV23CS001',
                    branch: 'CSE',
                    semester: 'Semester 5',
                    section: 'A',
                  })
                }
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Fill Sample Input
              </button>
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
                placeholder="Student Name (e.g. Aarav)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="email"
                value={studentForm.email}
                onChange={(e) => setStudentForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Email (e.g. aarav@college.edu)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={studentForm.rollNo}
                onChange={(e) => setStudentForm((p) => ({ ...p, rollNo: e.target.value.toUpperCase() }))}
                placeholder="USN (e.g. 1RV23CS001)"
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
                placeholder="Semester (e.g. Semester 5)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={studentForm.section}
                onChange={(e) => setStudentForm((p) => ({ ...p, section: e.target.value }))}
                placeholder="Section (e.g. A)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Authorize Student
              </button>
            </form>
          </div>

          {/* Authorized Student Data Rows (below Authorized Student Accounts div) */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-950">
                  Authorized Student List ({authorizedStudents.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Student accounts authorized by the institution appear as rows below.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-600 hover:border-blue-300 hover:bg-blue-50 transition-colors">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload CSV</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleUploadStudentCsv}
                    className="hidden"
                  />
                </label>
                <a
                  href="#download-authorized-students"
                  onClick={handleDownloadAuthorizedStudents}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-600 hover:border-blue-300 hover:bg-blue-50 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Authorized Data
                </a>
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 tabular-nums">
                  {activeStudentCount} Active
                </span>
              </div>
            </div>

            {authorizedStudents.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">
                No student accounts authorized yet. Use the form above to authorize a student.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">Student Name</th>
                      <th className="py-2.5 pr-4 font-semibold">Email</th>
                      <th className="py-2.5 pr-4 font-semibold">USN / Roll No</th>
                      <th className="py-2.5 pr-4 font-semibold">Branch</th>
                      <th className="py-2.5 pr-4 font-semibold">Semester</th>
                      <th className="py-2.5 pr-4 font-semibold">Section</th>
                      <th className="py-2.5 pr-4 font-semibold">Status</th>
                      <th className="py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {authorizedStudents
                      .filter((st) => {
                        const q = searchQuery.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          st.name.toLowerCase().includes(q) ||
                          st.email.toLowerCase().includes(q) ||
                          st.rollNo.toLowerCase().includes(q) ||
                          st.branch.toLowerCase().includes(q) ||
                          st.semester.toLowerCase().includes(q) ||
                          st.section.toLowerCase().includes(q)
                        );
                      })
                      .map((st) => (
                        <tr key={st.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                            {st.name}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">{st.email || '—'}</td>
                          <td className="py-3 pr-4 font-mono text-slate-700">{st.rollNo}</td>
                          <td className="py-3 pr-4 text-slate-600">{st.branch || '—'}</td>
                          <td className="py-3 pr-4 text-slate-600">{st.semester || '—'}</td>
                          <td className="py-3 pr-4 text-slate-700 font-medium">
                            {st.section ? `Section ${st.section}` : '—'}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                st.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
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
          ownerKey={currentUserId || `college:${normalizedCollegeName || 'portal'}`}
          searchQuery={searchQuery}
          initialShowUpload
          canApprove
        />
      )}

      {/* 5. HACKATHONS, ACTIVITIES & PLACEMENTS */}
      {activeDashboardTab === 'hackathons' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setHackathonsSubTab('events')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  hackathonsSubTab === 'events' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                Events &amp; Activities ({events.length})
              </button>
              <button
                type="button"
                onClick={() => setHackathonsSubTab('placements')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  hackathonsSubTab === 'placements' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                Placements &amp; Internships
              </button>
            </div>
          </div>

          {hackathonsSubTab === 'placements' ? (
            <PlacementUploadPanel searchQuery={searchQuery} />
          ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublishEvent}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <h1 className="font-display text-lg font-bold text-slate-950">
              Upload Events, Hackathons &amp; College Activities
            </h1>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Activity Title
              </label>
              <input
                type="text"
                required
                value={eventForm.title}
                onChange={(e) => setEventForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Campus Mini-Hackathon on Edge AI"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                <select
                  value={eventForm.type}
                  onChange={(e) =>
                    setEventForm((p) => ({ ...p, type: e.target.value as EventHackathon['type'] }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="Hackathon">Hackathon</option>
                  <option value="Workshop">Workshop</option>
                  <option value="College Fest">College-Level Activity</option>
                  <option value="Tech Talk">Tech Talk</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={eventForm.date}
                  onChange={(e) => setEventForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Eligibility Scope
              </label>
              <select
                value={eventForm.scope}
                onChange={(e) =>
                  setEventForm((p) => ({ ...p, scope: e.target.value as OpportunityScope }))
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="Inter-College">Inter-College (All Colleges)</option>
                <option value="Intra-College">Intra-College (My College Only)</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                {eventForm.scope === 'Intra-College'
                  ? 'Visible only to students and staff from your college.'
                  : 'Open to students across all colleges on Univexa.'}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Venue / Mode
              </label>
              <input
                type="text"
                value={eventForm.mode}
                onChange={(e) => setEventForm((p) => ({ ...p, mode: e.target.value }))}
                placeholder="e.g. Main Campus · Hybrid"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Max Seats
                </label>
                <input
                  type="number"
                  min={1}
                  value={eventForm.capacity}
                  onChange={(e) =>
                    setEventForm((p) => ({ ...p, capacity: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Registered So Far
                </label>
                <input
                  type="number"
                  min={0}
                  value={eventForm.registrations}
                  onChange={(e) =>
                    setEventForm((p) => ({ ...p, registrations: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Outcome or Prize (Optional)
              </label>
              <input
                type="text"
                value={eventForm.prizeOrOutcome}
                onChange={(e) => setEventForm((p) => ({ ...p, prizeOrOutcome: e.target.value }))}
                placeholder="e.g. Certificates + Internship Track"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registration Form Link (Optional)
              </label>
              <input
                type="text"
                inputMode="url"
                value={eventForm.formLink}
                onChange={(e) => setEventForm((p) => ({ ...p, formLink: e.target.value }))}
                placeholder="https://forms.gle/... or Google Form URL"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Event Flyer / Banner Image (Optional)
              </label>
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
                  <span>Choose Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 3 * 1024 * 1024) {
                        notify('Image size should be under 3MB.');
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        setEventForm((p) => ({
                          ...p,
                          imageUrl: ev.target?.result as string,
                          imageName: file.name,
                        }));
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {eventForm.imageName ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs text-slate-600 truncate">{eventForm.imageName}</span>
                    <button
                      type="button"
                      onClick={() => setEventForm((p) => ({ ...p, imageUrl: '', imageName: '' }))}
                      className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 text-xs"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">No image chosen</span>
                )}
              </div>
              {eventForm.imageUrl && (
                <div className="mt-2.5 relative w-full h-32 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={eventForm.imageUrl}
                    alt="Event flyer preview"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                rows={3}
                value={eventForm.description}
                onChange={(e) => setEventForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Instructions, themes, team size, and eligibility..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Publish Activity
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-bold text-slate-950 border-b border-slate-100 pb-3">
              Scheduled Events &amp; College Activities ({events.length})
            </h2>
            <div className="mt-3 divide-y divide-slate-100">
              {events.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No campus events or hackathons scheduled yet.
                </p>
              ) : (
                events
                  .filter((ev) => {
                    const q = searchQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      ev.title.toLowerCase().includes(q) ||
                      ev.type.toLowerCase().includes(q) ||
                      ev.mode.toLowerCase().includes(q) ||
                      ev.organizer.toLowerCase().includes(q) ||
                      ev.description.toLowerCase().includes(q)
                    );
                  })
                  .map((ev) => {
                    const safeFormLink = normalizeSafeExternalUrl(ev.formLink);
                    const isEditing = editingEventId === ev.id;
                    const pct =
                      ev.capacity > 0
                        ? Math.min(100, Math.round((ev.registrations / ev.capacity) * 100))
                        : 0;
                    return (
                      <div key={ev.id} className="py-4">
                        {isEditing ? (
                          <form
                            onSubmit={(e) => handleSaveEventEdit(e, ev.id)}
                            className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-bold text-slate-900">Edit Activity</p>
                              <span className="font-mono text-xs text-slate-500 tabular-nums">
                                {ev.registrations} registered
                              </span>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Activity Title
                              </label>
                              <input
                                type="text"
                                required
                                value={editEventForm.title}
                                onChange={(e) =>
                                  setEditEventForm((p) => ({ ...p, title: e.target.value }))
                                }
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                              />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Type
                                </label>
                                <select
                                  value={editEventForm.type}
                                  onChange={(e) =>
                                    setEditEventForm((p) => ({
                                      ...p,
                                      type: e.target.value as EventHackathon['type'],
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                >
                                  <option value="Hackathon">Hackathon</option>
                                  <option value="Workshop">Workshop</option>
                                  <option value="College Fest">College-Level Activity</option>
                                  <option value="Tech Talk">Tech Talk</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Date
                                </label>
                                <input
                                  type="date"
                                  value={editEventForm.date}
                                  onChange={(e) =>
                                    setEditEventForm((p) => ({ ...p, date: e.target.value }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Eligibility Scope
                                </label>
                                <select
                                  value={editEventForm.scope}
                                  onChange={(e) =>
                                    setEditEventForm((p) => ({
                                      ...p,
                                      scope: e.target.value as OpportunityScope,
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                >
                                  <option value="Inter-College">Inter-College (All Colleges)</option>
                                  <option value="Intra-College">Intra-College (My College Only)</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Max Seats
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={editEventForm.capacity}
                                  onChange={(e) =>
                                    setEditEventForm((p) => ({
                                      ...p,
                                      capacity: Number(e.target.value),
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Registered So Far
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={editEventForm.registrations}
                                  onChange={(e) =>
                                    setEditEventForm((p) => ({
                                      ...p,
                                      registrations: Number(e.target.value),
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Venue / Mode
                                </label>
                                <input
                                  type="text"
                                  value={editEventForm.mode}
                                  onChange={(e) =>
                                    setEditEventForm((p) => ({ ...p, mode: e.target.value }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Outcome or Prize
                                </label>
                                <input
                                  type="text"
                                  value={editEventForm.prizeOrOutcome}
                                  onChange={(e) =>
                                    setEditEventForm((p) => ({
                                      ...p,
                                      prizeOrOutcome: e.target.value,
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Registration Form Link (Optional)
                              </label>
                              <input
                                type="text"
                                inputMode="url"
                                value={editEventForm.formLink}
                                onChange={(e) =>
                                  setEditEventForm((p) => ({ ...p, formLink: e.target.value }))
                                }
                                placeholder="https://forms.gle/..."
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Event Flyer / Banner Image (Optional)
                              </label>
                              <div className="flex items-center gap-3">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
                                  <span>{editEventForm.imageUrl ? 'Replace Image' : 'Choose Image'}</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      if (file.size > 3 * 1024 * 1024) {
                                        notify('Image size should be under 3MB.');
                                        return;
                                      }
                                      const reader = new FileReader();
                                      reader.onload = (evResult) => {
                                        setEditEventForm((p) => ({
                                          ...p,
                                          imageUrl: evResult.target?.result as string,
                                          imageName: file.name,
                                        }));
                                      };
                                      reader.readAsDataURL(file);
                                    }}
                                  />
                                </label>
                                {editEventForm.imageUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditEventForm((p) => ({ ...p, imageUrl: '', imageName: '' }))
                                    }
                                    className="rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Description
                              </label>
                              <textarea
                                rows={2}
                                value={editEventForm.description}
                                onChange={(e) =>
                                  setEditEventForm((p) => ({ ...p, description: e.target.value }))
                                }
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                              />
                            </div>
                            <div className="flex justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setEditingEventId(null)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                              >
                                Save Changes
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <h3 className="text-sm font-bold text-slate-950">{ev.title}</h3>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                                    ev.scope === 'Intra-College'
                                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                                      : 'border-blue-200 bg-blue-50 text-blue-700'
                                  }`}
                                >
                                  {ev.scope === 'Intra-College' ? (
                                    <Building2 className="h-3 w-3" />
                                  ) : (
                                    <Globe className="h-3 w-3" />
                                  )}
                                  {ev.scope === 'Intra-College' ? 'Intra-College' : 'Inter-College'}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono text-xs text-blue-700 tabular-nums">
                                  {ev.registrations}/{ev.capacity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => startEditingEvent(ev)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Edit
                                </button>
                              </div>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {ev.type} · {ev.date} · {ev.mode} · {ev.organizer}
                            </p>
                            {ev.imageUrl && (
                              <DownloadableImage
                                src={ev.imageUrl}
                                alt={ev.title}
                                title={ev.title}
                                subtitle={`${ev.type} · ${ev.date} · ${ev.organizer}`}
                                filenamePrefix={`univexa-event-${ev.title}`}
                                maxHeightClassName="max-h-72"
                                containerClassName="mt-2.5"
                                onNotify={notify}
                              />
                            )}
                            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                              {ev.description}
                            </p>
                            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-blue-600"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-medium text-blue-700 tabular-nums">
                                {pct}% capacity filled · {ev.prizeOrOutcome}
                              </p>
                              {safeFormLink && (
                                <a
                                  href={safeFormLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                                >
                                  Registration Form
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
              )}
            </div>
          </div>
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
              Live campus metrics computed from published events, study resources, staff and student
              accounts, and announcements.
            </p>

            {events.length === 0 &&
            studyMaterials.length === 0 &&
            authorizedStaff.length === 0 &&
            authorizedStudents.length === 0 &&
            announcements.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center">
                <p className="text-sm font-semibold text-slate-900">No campus activity data yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Authorize faculty or students, publish events, or share approved study materials to populate live analytics.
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
                      label: 'Active Student Accounts',
                      count: activeStudentCount,
                      total: Math.max(1, authorizedStudents.length),
                      suffix: `${activeStudentCount} of ${authorizedStudents.length} students`,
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
                    <div className="rounded-lg bg-white border border-slate-200 p-3 col-span-2">
                      <p className="text-[11px] text-slate-500">Student Accounts</p>
                      <p className="font-display text-lg font-bold text-slate-950">
                        {authorizedStudents.length}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          ({activeStudentCount} active)
                        </span>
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
        <div className="max-w-2xl space-y-6">
          <AppearanceSettingCard
            onToggleNotify={(isDark) => notify(isDark ? 'Dark mode enabled.' : 'Light mode enabled.')}
          />
          <PasswordSettingsCard onNotify={notify} />
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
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
        </div>
      )}
    </DashboardShell>
  );
};
