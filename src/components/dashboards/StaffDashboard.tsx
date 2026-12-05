import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  Building2,
  Calendar,
  FileUp,
  GraduationCap,
  Home,
  LineChart,
  Mail,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { EventHackathon, RegisteredStudentRecord } from '../../types/univexa';
import { CareerPilotView } from '../career/CareerPilotView';
import { StudyMaterialsSection } from '../common/StudyMaterialsSection';
import { DashboardShell, NavItem, SearchResultItem } from '../layout/DashboardShell';

const normalizeCollegeName = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/['’.]/g, '')
    .replace(/[,_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const getSectionKey = (rawSection: string): string => {
  const cleaned = rawSection
    .trim()
    .replace(/^(section|sec)\.?\s*/i, '')
    .trim()
    .toLowerCase();
  return cleaned || '__unassigned__';
};

const getSectionLabel = (rawSection: string): string => {
  const cleaned = rawSection
    .trim()
    .replace(/^(section|sec)\.?\s*/i, '')
    .trim();
  if (!cleaned) return 'Unassigned Section';
  const display = cleaned.length <= 4 ? cleaned.toUpperCase() : cleaned;
  return `Section ${display}`;
};

const STAFF_NAV: NavItem[] = [
  { id: 'overview', label: 'Staff Home', Icon: Home },
  { id: 'students', label: 'Students Class Wise', Icon: Users },
  { id: 'upload-material', label: 'Study Materials', Icon: FileUp },
  { id: 'progress', label: 'Student Progress', Icon: LineChart },
  { id: 'activities', label: 'Events & Hackathons', Icon: Calendar },
  { id: 'career', label: 'CareerPilot', Icon: Bot },
];

export const StaffDashboard: React.FC = () => {
  const {
    staffProfile,
    registeredStudents,
    classStudents,
    studyMaterials,
    events,
    activeDashboardTab,
    setActiveDashboardTab,
    updateStaffProfile,
    addEventHackathon,
    updateStudentMentorNote,
    notify,
  } = useAppState();

  const staffDisplayName = staffProfile.name.trim() || 'Faculty Member';
  const staffCollege = staffProfile.college.trim();
  const staffCollegeNormalized = normalizeCollegeName(staffCollege);
  const staffDept = staffProfile.department.trim() || 'Academic Department';
  const staffOwnerKey = `staff:${
    staffProfile.email.trim().toLowerCase() || staffDisplayName.toLowerCase()
  }`;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState<string>('All');
  const [staffSettingsDraft, setStaffSettingsDraft] = useState({
    name: staffProfile.name,
    email: staffProfile.email,
    department: staffProfile.department,
  });

  useEffect(() => {
    setStaffSettingsDraft({
      name: staffProfile.name,
      email: staffProfile.email,
      department: staffProfile.department,
    });
  }, [staffProfile.name, staffProfile.email, staffProfile.department]);

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    classStudents[0]?.id ?? null
  );
  const selectedStudent =
    classStudents.find((s) => s.id === selectedStudentId) ?? classStudents[0] ?? null;
  const [noteDraft, setNoteDraft] = useState(selectedStudent?.mentorNote ?? '');

  // Upload Events / Hackathons / College-Level Activities Form
  const [actForm, setActForm] = useState({
    title: '',
    type: 'Hackathon' as EventHackathon['type'],
    date: '',
    mode: '',
    capacity: 100,
    prizeOrOutcome: '',
    description: '',
  });

  // Only show students whose College Name matches the Staff member's College Name
  const collegeMatchedStudents = useMemo<RegisteredStudentRecord[]>(() => {
    if (!staffCollegeNormalized) return [];
    return registeredStudents.filter(
      (stu) => normalizeCollegeName(stu.college) === staffCollegeNormalized
    );
  }, [registeredStudents, staffCollegeNormalized]);

  const sectionOptions = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number }>();
    collegeMatchedStudents.forEach((stu) => {
      const key = getSectionKey(stu.section);
      if (key === '__unassigned__') return;
      const label = getSectionLabel(stu.section);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { key, label, count: 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [collegeMatchedStudents]);

  useEffect(() => {
    if (
      selectedSection !== 'All' &&
      !sectionOptions.some((opt) => opt.key === selectedSection)
    ) {
      setSelectedSection('All');
    }
  }, [sectionOptions, selectedSection]);

  const filteredCollegeStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return collegeMatchedStudents.filter((stu) => {
      const matchSection =
        selectedSection === 'All' || getSectionKey(stu.section) === selectedSection;
      const matchSearch =
        !q ||
        stu.name.toLowerCase().includes(q) ||
        stu.rollNo.toLowerCase().includes(q) ||
        stu.email.toLowerCase().includes(q) ||
        stu.branch.toLowerCase().includes(q) ||
        stu.semester.toLowerCase().includes(q) ||
        getSectionLabel(stu.section).toLowerCase().includes(q) ||
        stu.skills.some((sk) => sk.name.toLowerCase().includes(q));
      return matchSection && matchSearch;
    });
  }, [collegeMatchedStudents, selectedSection, searchQuery]);

  const groupedBySection = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; label: string; students: RegisteredStudentRecord[] }
    >();
    filteredCollegeStudents.forEach((stu) => {
      const key = getSectionKey(stu.section);
      const label = getSectionLabel(stu.section);
      const existing = groups.get(key);
      if (existing) {
        existing.students.push(stu);
      } else {
        groups.set(key, { key, label, students: [stu] });
      }
    });
    return Array.from(groups.values()).sort((a, b) => {
      if (a.key === '__unassigned__') return 1;
      if (b.key === '__unassigned__') return -1;
      return a.label.localeCompare(b.label);
    });
  }, [filteredCollegeStudents]);

  const progressStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classStudents.filter((s) => {
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.skills.some((sk) => sk.toLowerCase().includes(q));
      return matchSearch;
    });
  }, [classStudents, searchQuery]);

  const handleSaveStaffSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateStaffProfile({
      name: staffSettingsDraft.name.trim(),
      email: staffSettingsDraft.email.trim(),
      department: staffSettingsDraft.department.trim(),
    });
  };

  const staffSearchResults = useMemo<SearchResultItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: SearchResultItem[] = [];
    collegeMatchedStudents.forEach((st) => {
      const secLabel = getSectionLabel(st.section);
      if (
        st.name.toLowerCase().includes(q) ||
        st.rollNo.toLowerCase().includes(q) ||
        st.email.toLowerCase().includes(q) ||
        secLabel.toLowerCase().includes(q)
      ) {
        results.push({
          id: `st-${st.id}`,
          title: st.name,
          subtitle: `${st.rollNo || 'Student'} · ${secLabel}`,
          category: 'Student',
          onSelect: () => {
            const secKey = getSectionKey(st.section);
            setSelectedSection(secKey === '__unassigned__' ? 'All' : secKey);
            setActiveDashboardTab('students');
          },
        });
      }
    });
    studyMaterials.forEach((m) => {
      if (m.title.toLowerCase().includes(q) || m.subject.toLowerCase().includes(q)) {
        results.push({
          id: `sm-${m.id}`,
          title: m.title,
          subtitle: `${m.subject} · ${m.resourceType}`,
          category: 'Material',
          onSelect: () => setActiveDashboardTab('upload-material'),
        });
      }
    });
    return results;
  }, [searchQuery, collegeMatchedStudents, studyMaterials, setActiveDashboardTab]);

  const handlePublishActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actForm.title.trim()) return;
    addEventHackathon({
      title: actForm.title.trim(),
      organizer: `${staffDisplayName} · ${staffDept}`,
      type: actForm.type,
      date: actForm.date.trim() || 'TBD',
      mode: actForm.mode.trim() || 'Campus / Hybrid',
      capacity: Number(actForm.capacity) || 100,
      prizeOrOutcome: actForm.prizeOrOutcome.trim() || 'Participation Certificate',
      description: actForm.description.trim() || 'Department & college-level academic activity.',
    });
    setActForm({
      title: '',
      type: 'Hackathon',
      date: '',
      mode: '',
      capacity: 100,
      prizeOrOutcome: '',
      description: '',
    });
  };

  const avgAttendance =
    classStudents.length > 0
      ? Math.round(
          classStudents.reduce((acc, s) => acc + s.attendancePct, 0) / classStudents.length
        )
      : 0;

  return (
    <DashboardShell
      roleLabel="Staff"
      userName={staffDisplayName}
      userSubtitle={`Faculty · ${staffDept}`}
      searchPlaceholder="Search students, roll no, or study materials..."
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchResults={staffSearchResults}
      navItems={STAFF_NAV}
    >
      {/* 1. OVERVIEW */}
      {activeDashboardTab === 'overview' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50/70 via-white to-slate-50 p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
                {staffProfile.name.trim()
                  ? `Welcome, ${staffProfile.name.trim()}`
                  : 'Faculty Workspace'}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {staffDept} · {staffCollege || 'College Name Not Set'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveDashboardTab('upload-material')}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Upload Study Material
              </button>
              <button
                type="button"
                onClick={() => setActiveDashboardTab('activities')}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Post Class Event
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            {[
              {
                label: 'College Students',
                value: String(collegeMatchedStudents.length),
                sub: `${sectionOptions.length} section${sectionOptions.length === 1 ? '' : 's'}`,
                Icon: GraduationCap,
              },
              {
                label: 'Avg. Attendance',
                value: `${avgAttendance}%`,
                sub: 'Current semester',
                Icon: Users,
              },
              {
                label: 'Faculty Materials',
                value: String(studyMaterials.filter((m) => m.authorRole === 'Staff').length),
                sub: 'Approved & live',
                Icon: BookOpen,
              },
              {
                label: 'Active Activities',
                value: String(events.length),
                sub: 'Hackathons & workshops',
                Icon: Calendar,
              },
            ].map(({ label, value, sub, Icon }) => (
              <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <Icon className="h-4 w-4 text-emerald-700" />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-slate-950">{value}</p>
                <p className="mt-1 text-xs text-slate-500">{sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-base font-bold text-slate-950">
                Class-Wise Student Snapshot
              </h2>
              <button
                type="button"
                onClick={() => setActiveDashboardTab('students')}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Manage Class Roster
              </button>
            </div>
            {!staffCollegeNormalized ? (
              <div className="py-8 text-center">
                <p className="text-xs font-medium text-slate-700">
                  Set your Staff College Name to view students from your institution.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('students')}
                  className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Configure College in Students Class Wise →
                </button>
              </div>
            ) : collegeMatchedStudents.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-xs font-medium text-slate-700">
                  No registered students matched with {staffCollege} yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('students')}
                  className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Open Students Class Wise →
                </button>
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">USN</th>
                      <th className="py-2.5 pr-4 font-semibold">Student Name</th>
                      <th className="py-2.5 pr-4 font-semibold">Section</th>
                      <th className="py-2.5 pr-4 font-semibold">Branch &amp; Semester</th>
                      <th className="py-2.5 pr-4 font-semibold text-right">CGPA</th>
                      <th className="py-2.5 font-semibold text-right">Skills</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {collegeMatchedStudents.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-4 font-mono text-slate-600">{st.rollNo || '—'}</td>
                        <td className="py-3 pr-4 font-semibold text-slate-900">{st.name}</td>
                        <td className="py-3 pr-4 text-slate-700 font-medium">
                          {getSectionLabel(st.section)}
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {[st.branch, st.semester].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="py-3 pr-4 text-right font-medium text-slate-800">
                          {st.cgpa || '—'}
                        </td>
                        <td className="py-3 text-right font-semibold text-blue-700">
                          {st.skills.length}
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

      {/* 2. STUDENTS CLASS WISE (REBUILT: SECTION-WISE + COLLEGE-MATCHED) */}
      {activeDashboardTab === 'students' && (
        <div className="space-y-5">
          {/* Header + Staff College Identity + Section-Wise Filter */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="font-display text-lg font-bold text-slate-950">
                  Students Class Wise
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  Students are sourced from Student Profile &amp; Academic Identity and shown only
                  when your College Name matches the student&apos;s College Name.
                </p>
              </div>

              {/* Fixed Staff College Badge */}
              {staffCollegeNormalized && (
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <div className="text-xs">
                    <span className="text-slate-500">Staff College: </span>
                    <span className="font-semibold text-slate-900">{staffCollege}</span>
                  </div>
                </div>
              )}
            </div>

            {staffCollegeNormalized && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                {/* Section-Wise Filter */}
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setSelectedSection('All')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                      selectedSection === 'All'
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    All Sections ({collegeMatchedStudents.length})
                  </button>
                  {sectionOptions.map((sec) => (
                    <button
                      key={sec.key}
                      type="button"
                      onClick={() => setSelectedSection(sec.key)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                        selectedSection === sec.key
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {sec.label} ({sec.count})
                    </button>
                  ))}
                </div>

                {/* Search within Section */}
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, USN, email, skill..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Content States */}
          {!staffCollegeNormalized ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center max-w-xl mx-auto">
              <Building2 className="mx-auto h-9 w-9 text-slate-300" />
              <h2 className="mt-3 font-display text-base font-bold text-slate-950">
                Staff College Not Registered
              </h2>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Staff College Name is fixed from Staff Registration. Sign in or register as Staff
                with your College Name to view students from your institution.
              </p>
            </div>
          ) : collegeMatchedStudents.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <GraduationCap className="mx-auto h-9 w-9 text-slate-300" />
              <h2 className="mt-3 font-display text-base font-bold text-slate-950">
                No Students Found for {staffCollege}
              </h2>
              <p className="mt-1.5 text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Students will appear here automatically once they register or save their College
                and Section in Student Profile &amp; Academic Identity with &ldquo;{staffCollege}
                &rdquo;.
              </p>
            </div>
          ) : filteredCollegeStudents.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-900">
                No students match this section or search filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedSection('All');
                  setSearchQuery('');
                }}
                className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {groupedBySection.map((group) => (
                <section key={group.key} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-sm font-bold text-slate-950">
                        {group.label}
                      </h2>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                        {group.students.length}{' '}
                        {group.students.length === 1 ? 'Student' : 'Students'}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-500">{staffCollege}</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {group.students.map((stu) => {
                      const joinedFromEvents = events.filter((ev) =>
                        Array.isArray(ev.registeredByKeys)
                          ? ev.registeredByKeys.includes(stu.studentKey)
                          : false
                      ).length;
                      const eventsJoinedCount =
                        events.length > 0 ? joinedFromEvents : stu.eventsJoinedCount ?? 0;

                      return (
                        <div
                          key={stu.id}
                          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="font-display text-base font-bold text-slate-950 truncate">
                                    {stu.name || 'Student'}
                                  </h3>
                                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                    {getSectionLabel(stu.section)}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs text-slate-500 truncate">
                                  {[stu.branch, stu.semester].filter(Boolean).join(' · ') ||
                                    'Academic details not added'}
                                </p>
                              </div>
                              {stu.rollNo && (
                                <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                                  {stu.rollNo}
                                </span>
                              )}
                            </div>

                            <div className="mt-3 space-y-2">
                              <div className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
                                <Building2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                                <span className="text-xs font-medium text-slate-800 truncate">
                                  {stu.college}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
                                <Mail className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                                <span className="text-xs font-medium text-slate-800 truncate">
                                  {stu.email || 'Email not provided'}
                                </span>
                              </div>
                            </div>

                            <div className="mt-2 grid grid-cols-2 gap-2 tabular-nums">
                              <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
                                <p className="text-[11px] text-slate-500">CGPA</p>
                                <p className="font-display text-sm font-bold text-slate-900">
                                  {stu.cgpa || '—'}
                                </p>
                              </div>
                              <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
                                <p className="text-[11px] text-slate-500">Events Joined</p>
                                <p className="font-display text-sm font-bold text-slate-900">
                                  {eventsJoinedCount}
                                </p>
                              </div>
                            </div>

                            <div className="mt-3.5">
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                                <Sparkles className="h-3 w-3 text-blue-600" />
                                Skills Portfolio ({stu.skills.length})
                              </span>
                              {stu.skills.length === 0 ? (
                                <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-400">
                                  No skills added yet.
                                </p>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {stu.skills.map((skill) => (
                                    <span
                                      key={skill.name}
                                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                    >
                                      {skill.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {stu.bio && (
                              <p className="mt-3 text-xs text-slate-500 line-clamp-2">{stu.bio}</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. STUDY MATERIALS */}
      {activeDashboardTab === 'upload-material' && (
        <StudyMaterialsSection
          authorName={staffDisplayName}
          authorRole="Staff"
          collegeName={staffCollege || 'Campus Institution'}
          ownerKey={staffOwnerKey}
          searchQuery={searchQuery}
          initialShowUpload
        />
      )}

      {/* 4. ACCESS TO STUDENT PROGRESS */}
      {activeDashboardTab === 'progress' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
            <h1 className="font-display text-lg font-bold text-slate-950 border-b border-slate-100 pb-3">
              Student Progress Tracker
            </h1>
            <div className="mt-3 divide-y divide-slate-100">
              {progressStudents.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No students tracked in progress tracker yet.
                </p>
              ) : (
                progressStudents.map((st) => {
                  const active = selectedStudent?.id === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(st.id);
                        setNoteDraft(st.mentorNote);
                      }}
                      className={`flex w-full items-center justify-between gap-4 py-3.5 px-3 rounded-lg text-left transition-colors ${
                        active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-950">
                          {st.name}{' '}
                          <span className="font-mono text-xs font-normal text-slate-500">
                            ({st.rollNo})
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {st.classSection} · Attendance {st.attendancePct}% · Assignments{' '}
                          {st.assignmentsDone}/{st.assignmentsTotal}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-xs font-semibold text-violet-700">
                          {st.careerReadinessPct}% Ready
                        </p>
                        <p className="text-[11px] text-slate-500">CGPA {st.cgpa.toFixed(2)}</p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
            {selectedStudent ? (
              <div className="space-y-4">
                <div>
                  <p className="font-mono text-xs text-slate-500">
                    {selectedStudent.rollNo} · {selectedStudent.classSection}
                  </p>
                  <h2 className="font-display text-lg font-bold text-slate-950">
                    {selectedStudent.name}
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-3 tabular-nums">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Attendance</p>
                    <p className="font-display text-lg font-bold text-slate-950">
                      {selectedStudent.attendancePct}%
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Career Readiness</p>
                    <p className="font-display text-lg font-bold text-violet-700">
                      {selectedStudent.careerReadinessPct}%
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-700">Verified Skills</p>
                  <p className="mt-1 text-xs text-slate-600">{selectedStudent.skills.join(' · ')}</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Faculty Mentor Remarks
                  </label>
                  <textarea
                    rows={3}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => updateStudentMentorNote(selectedStudent.id, noteDraft)}
                    className="mt-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Save Mentor Note
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Select a student to inspect progress.</p>
            )}
          </div>
        </div>
      )}

      {/* 5. UPLOAD EVENTS, HACKATHONS & COLLEGE-LEVEL ACTIVITIES */}
      {activeDashboardTab === 'activities' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublishActivity}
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
                value={actForm.title}
                onChange={(e) => setActForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Department Mini-Hackathon on Edge AI"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                <select
                  value={actForm.type}
                  onChange={(e) =>
                    setActForm((p) => ({ ...p, type: e.target.value as EventHackathon['type'] }))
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
                  type="text"
                  value={actForm.date}
                  onChange={(e) => setActForm((p) => ({ ...p, date: e.target.value }))}
                  placeholder="e.g. Nov 15, 2026"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Venue / Mode</label>
                <input
                  type="text"
                  value={actForm.mode}
                  onChange={(e) => setActForm((p) => ({ ...p, mode: e.target.value }))}
                  placeholder="e.g. Seminar Hall · Hybrid"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Max Seats</label>
                <input
                  type="number"
                  min={1}
                  value={actForm.capacity}
                  onChange={(e) => setActForm((p) => ({ ...p, capacity: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                rows={3}
                value={actForm.description}
                onChange={(e) => setActForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Instructions, team size, and evaluation rubric..."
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
                  No department events or activities scheduled yet.
                </p>
              ) : (
                events.map((ev) => (
                  <div key={ev.id} className="py-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-950">{ev.title}</h3>
                      <span className="font-mono text-xs text-blue-700 tabular-nums">
                        {ev.registrations}/{ev.capacity}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {ev.type} · {ev.date} · {ev.mode} · {ev.organizer}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-600">{ev.description}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. CARERPILOT */}
      {activeDashboardTab === 'career' && <CareerPilotView staffMode />}

      {/* 7. SETTINGS */}
      {activeDashboardTab === 'settings' && (
        <div className="max-w-2xl space-y-6">
          <form
            onSubmit={handleSaveStaffSettings}
            className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div>
              <h1 className="font-display text-lg font-bold text-slate-950">
                Faculty Profile &amp; College Identity
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Your College Name determines which students appear in Students Class Wise.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={staffSettingsDraft.name}
                  onChange={(e) =>
                    setStaffSettingsDraft((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Enter faculty name"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={staffSettingsDraft.email}
                  onChange={(e) =>
                    setStaffSettingsDraft((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="faculty@college.edu.in"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  College / Institution Name (Fixed from Registration)
                </label>
                <input
                  type="text"
                  value={staffCollege || 'Not registered'}
                  readOnly
                  disabled
                  className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department
                </label>
                <input
                  type="text"
                  value={staffSettingsDraft.department}
                  onChange={(e) =>
                    setStaffSettingsDraft((p) => ({ ...p, department: e.target.value }))
                  }
                  placeholder="e.g. Computer Science"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end border-t border-slate-100 pt-3">
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Save Faculty Details
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-950">Faculty Settings</h2>
            <div className="divide-y divide-slate-100 text-sm">
              {[
                'Auto-notify assigned classes when new study materials are uploaded',
                'Enable CareerPilot readiness summaries for advisees',
                'Receive weekly attendance & hackathon participation digests',
              ].map((item, idx) => (
                <label key={idx} className="flex items-center justify-between py-3 cursor-pointer">
                  <span className="text-slate-700">{item}</span>
                  <input
                    type="checkbox"
                    defaultChecked
                    onChange={() => notify('Faculty setting updated.')}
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
