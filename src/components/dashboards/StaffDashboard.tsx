import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  Calendar,
  FileUp,
  GraduationCap,
  Home,
  LineChart,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { ClassStudentRecord, EventHackathon, StudyMaterial } from '../../types/univexa';
import { CareerPilotView } from '../career/CareerPilotView';
import { DashboardShell, NavItem } from '../layout/DashboardShell';

const STAFF_NAV: NavItem[] = [
  { id: 'overview', label: 'Staff Home', Icon: Home },
  { id: 'students', label: 'Students Class Wise', Icon: Users },
  { id: 'upload-material', label: 'Upload Study Material', Icon: FileUp },
  { id: 'progress', label: 'Student Progress', Icon: LineChart },
  { id: 'activities', label: 'Events & Hackathons', Icon: Calendar },
  { id: 'career', label: 'CareerPilot', Icon: Bot },
];

export const StaffDashboard: React.FC = () => {
  const {
    classStudents,
    studyMaterials,
    events,
    activeDashboardTab,
    setActiveDashboardTab,
    addStudyMaterial,
    addEventHackathon,
    updateStudentMentorNote,
    notify,
  } = useAppState();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('All');
  const [selectedStudent, setSelectedStudent] = useState<ClassStudentRecord | null>(
    classStudents[0] ?? null
  );
  const [noteDraft, setNoteDraft] = useState(classStudents[0]?.mentorNote ?? '');

  // Upload Study Material Form
  const [matForm, setMatForm] = useState({
    title: '',
    subject: 'Operating Systems',
    semester: 'Semester 5',
    resourceType: 'PDF Notes' as StudyMaterial['resourceType'],
    summary: '',
  });

  // Upload Events / Hackathons / College-Level Activities Form
  const [actForm, setActForm] = useState({
    title: '',
    type: 'Hackathon' as EventHackathon['type'],
    date: 'Nov 15, 2026',
    mode: 'Seminar Hall · Hybrid',
    capacity: 200,
    prizeOrOutcome: 'Lab Credits & Participation Certificate',
    description: '',
  });

  const classSections = useMemo(
    () => ['All', ...Array.from(new Set(classStudents.map((s) => s.classSection)))],
    [classStudents]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classStudents.filter((s) => {
      const matchClass = selectedClass === 'All' || s.classSection === selectedClass;
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.skills.some((sk) => sk.toLowerCase().includes(q));
      return matchClass && matchSearch;
    });
  }, [classStudents, selectedClass, searchQuery]);

  const handleMaterialUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matForm.title.trim()) return;
    addStudyMaterial({
      title: matForm.title.trim(),
      subject: matForm.subject.trim(),
      semester: matForm.semester,
      college: 'ABC Engineering College',
      author: 'Prof. Ananya Sharma',
      authorRole: 'Staff',
      resourceType: matForm.resourceType,
      approved: true,
      summary: matForm.summary.trim() || 'Faculty-verified lecture material.',
    });
    setMatForm({
      title: '',
      subject: 'Operating Systems',
      semester: 'Semester 5',
      resourceType: 'PDF Notes',
      summary: '',
    });
  };

  const handlePublishActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actForm.title.trim()) return;
    addEventHackathon({
      title: actForm.title.trim(),
      organizer: 'Prof. Ananya Sharma · CSE Dept.',
      type: actForm.type,
      date: actForm.date,
      mode: actForm.mode,
      capacity: Number(actForm.capacity) || 150,
      prizeOrOutcome: actForm.prizeOrOutcome,
      description: actForm.description.trim() || 'Department & college-level academic activity.',
    });
    setActForm({
      title: '',
      type: 'Hackathon',
      date: 'Nov 15, 2026',
      mode: 'Seminar Hall · Hybrid',
      capacity: 200,
      prizeOrOutcome: 'Lab Credits & Participation Certificate',
      description: '',
    });
  };

  return (
    <DashboardShell
      roleLabel="Staff"
      userName="Prof. Ananya Sharma"
      userSubtitle="Faculty · CSE Department"
      searchPlaceholder="Search students by roll no, name, or skill..."
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      navItems={STAFF_NAV}
    >
      {/* 1. OVERVIEW */}
      {activeDashboardTab === 'overview' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50/70 via-white to-slate-50 p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
                Welcome, Prof. Ananya Sharma
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Computer Science &amp; Engineering · Managing CSE Sem 5 (Sec A) &amp; CSE Sem 6 (Sec B)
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
              { label: 'Assigned Students', value: String(classStudents.length), sub: 'Across 2 sections', Icon: GraduationCap },
              {
                label: 'Avg. Attendance',
                value: `${Math.round(
                  classStudents.reduce((acc, s) => acc + s.attendancePct, 0) / classStudents.length
                )}%`,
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
                onClick={() => setActiveDashboardTab('progress')}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Open Full Progress View
              </button>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">Roll No</th>
                    <th className="py-2.5 pr-4 font-semibold">Student Name</th>
                    <th className="py-2.5 pr-4 font-semibold">Class Section</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Attendance</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">CGPA</th>
                    <th className="py-2.5 font-semibold text-right">Career Readiness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {classStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-mono text-slate-600">{st.rollNo}</td>
                      <td className="py-3 pr-4 font-semibold text-slate-900">{st.name}</td>
                      <td className="py-3 pr-4 text-slate-600">{st.classSection}</td>
                      <td className="py-3 pr-4 text-right font-medium text-slate-800">
                        {st.attendancePct}%
                      </td>
                      <td className="py-3 pr-4 text-right font-medium text-slate-800">
                        {st.cgpa.toFixed(2)}
                      </td>
                      <td className="py-3 text-right font-semibold text-violet-700">
                        {st.careerReadinessPct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. STUDENTS CLASS WISE */}
      {activeDashboardTab === 'students' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <h1 className="font-display text-lg font-bold text-slate-950">Students Class Wise</h1>
              <p className="text-xs text-slate-500">
                Filter rosters by class section and review student academic profiles.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {classSections.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSelectedClass(sec)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    selectedClass === sec
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {sec}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredStudents.map((st) => (
              <div key={st.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-slate-500">
                      {st.rollNo} · {st.classSection}
                    </p>
                    <h2 className="mt-0.5 font-display text-base font-bold text-slate-950">
                      {st.name}
                    </h2>
                  </div>
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    CGPA {st.cgpa.toFixed(2)}
                  </span>
                </div>

                <p className="mt-2.5 text-xs text-slate-600">
                  Skills: <span className="font-medium text-slate-800">{st.skills.join(' · ')}</span>
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Attendance: {st.attendancePct}% · Assignments: {st.assignmentsDone}/
                  {st.assignmentsTotal} · Hackathons: {st.hackathonsJoined}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500 truncate max-w-[230px]">
                    Note: {st.mentorNote}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudent(st);
                      setNoteDraft(st.mentorNote);
                      setActiveDashboardTab('progress');
                    }}
                    className="shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Inspect Progress
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. UPLOAD STUDY MATERIAL */}
      {activeDashboardTab === 'upload-material' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleMaterialUpload}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <h1 className="font-display text-lg font-bold text-slate-950">Upload Study Material</h1>
            <p className="text-xs text-slate-500">
              Faculty uploads are published immediately as verified study resources for students.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                type="text"
                required
                value={matForm.title}
                onChange={(e) => setMatForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Unit 3: Virtual Memory & Page Replacement"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={matForm.subject}
                  onChange={(e) => setMatForm((p) => ({ ...p, subject: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                <select
                  value={matForm.semester}
                  onChange={(e) => setMatForm((p) => ({ ...p, semester: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="Semester 3">Semester 3</option>
                  <option value="Semester 4">Semester 4</option>
                  <option value="Semester 5">Semester 5</option>
                  <option value="Semester 6">Semester 6</option>
                  <option value="Semester 7">Semester 7</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Resource Format
              </label>
              <select
                value={matForm.resourceType}
                onChange={(e) =>
                  setMatForm((p) => ({
                    ...p,
                    resourceType: e.target.value as StudyMaterial['resourceType'],
                  }))
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="PDF Notes">PDF Notes</option>
                <option value="Lab Manual">Lab Manual</option>
                <option value="Question Bank">Question Bank</option>
                <option value="Slide Deck">Slide Deck</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Syllabus Summary
              </label>
              <textarea
                rows={3}
                value={matForm.summary}
                onChange={(e) => setMatForm((p) => ({ ...p, summary: e.target.value }))}
                placeholder="Topics covered, lab instructions, or exam weightage..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Publish Verified Material
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-bold text-slate-950 border-b border-slate-100 pb-3">
              Published Department Materials ({studyMaterials.length})
            </h2>
            <div className="mt-3 divide-y divide-slate-100">
              {studyMaterials.map((m) => (
                <div key={m.id} className="py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{m.title}</h3>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {m.downloads} downloads
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {m.subject} · {m.semester} · {m.resourceType} · By {m.author}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. ACCESS TO STUDENT PROGRESS */}
      {activeDashboardTab === 'progress' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
            <h1 className="font-display text-lg font-bold text-slate-950 border-b border-slate-100 pb-3">
              Student Progress Tracker
            </h1>
            <div className="mt-3 divide-y divide-slate-100">
              {filteredStudents.map((st) => {
                const active = selectedStudent?.id === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setSelectedStudent(st);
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
              })}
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
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Max Seats</label>
                <input
                  type="number"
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
              {events.map((ev) => (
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
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. CARERPILOT */}
      {activeDashboardTab === 'career' && <CareerPilotView staffMode />}

      {/* 7. SETTINGS */}
      {activeDashboardTab === 'settings' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h1 className="font-display text-lg font-bold text-slate-950">Faculty Settings</h1>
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
      )}
    </DashboardShell>
  );
};
