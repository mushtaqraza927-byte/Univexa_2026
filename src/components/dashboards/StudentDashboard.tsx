import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Bot,
  Briefcase,
  Calendar,
  CheckCircle2,
  Compass,
  Download,
  FolderKanban,
  Home,
  Plus,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { SkillItem, StudyMaterial } from '../../types/univexa';
import { CareerPilotView } from '../career/CareerPilotView';
import { CommunityView } from '../community/CommunityView';
import { DashboardShell, NavItem } from '../layout/DashboardShell';

const STUDENT_NAV: NavItem[] = [
  { id: 'overview', label: 'Home', Icon: Home },
  { id: 'profile', label: 'Profile & Goals', Icon: User },
  { id: 'materials', label: 'Study Materials', Icon: BookOpen },
  { id: 'community', label: 'Community', Icon: Users },
  { id: 'projects', label: 'Projects & Teams', Icon: FolderKanban },
  { id: 'opportunities', label: 'Events & Placements', Icon: Briefcase },
  { id: 'career', label: 'Career Pilot', Icon: Bot },
];

export const StudentDashboard: React.FC = () => {
  const {
    studentProfile,
    studyMaterials,
    communities,
    projects,
    events,
    placements,
    activeDashboardTab,
    setActiveDashboardTab,
    updateStudentProfile,
    toggleBookmarkMaterial,
    downloadMaterial,
    addStudyMaterial,
    toggleJoinCommunity,
    toggleJoinProject,
    addProjectListing,
    toggleRegisterEvent,
    applyPlacement,
    notify,
  } = useAppState();

  const [globalSearch, setGlobalSearch] = useState('');
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillLevel, setNewSkillLevel] = useState<SkillItem['level']>('Intermediate');
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalCompany, setNewGoalCompany] = useState('');
  const [newGoalTimeline, setNewGoalTimeline] = useState('');

  const [materialFilter, setMaterialFilter] = useState<'All' | 'Bookmarked' | StudyMaterial['resourceType']>('All');
  const [showUploadMaterial, setShowUploadMaterial] = useState(false);
  const [matForm, setMatForm] = useState({
    title: '',
    subject: '',
    semester: studentProfile.semester || 'Semester 1',
    resourceType: 'PDF Notes' as StudyMaterial['resourceType'],
    summary: '',
  });

  const [showNewProject, setShowNewProject] = useState(false);
  const [projForm, setProjForm] = useState({
    title: '',
    domain: '',
    lookingFor: '',
    techStack: '',
    description: '',
  });

  const [oppTab, setOppTab] = useState<'events' | 'placements'>('events');

  const displayName = studentProfile.name.trim() || 'Student';
  const firstName = studentProfile.name.trim().split(/\s+/)[0] || '';
  const displayCollege = studentProfile.college.trim() || 'Univexa Campus';

  const filteredMaterials = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return studyMaterials.filter((m) => {
      const matchType =
        materialFilter === 'All' ||
        (materialFilter === 'Bookmarked' ? Boolean(m.bookmarked) : m.resourceType === materialFilter);
      const matchSearch =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.college.toLowerCase().includes(q);
      return matchType && matchSearch;
    });
  }, [studyMaterials, materialFilter, globalSearch]);

  const filteredEvents = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return events.filter(
      (ev) =>
        !q ||
        ev.title.toLowerCase().includes(q) ||
        ev.organizer.toLowerCase().includes(q) ||
        ev.type.toLowerCase().includes(q)
    );
  }, [events, globalSearch]);

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    if (studentProfile.skills.some((s) => s.name.toLowerCase() === newSkillName.trim().toLowerCase())) {
      notify('Skill is already on your profile.');
      return;
    }
    updateStudentProfile({
      skills: [...studentProfile.skills, { name: newSkillName.trim(), level: newSkillLevel }],
    });
    setNewSkillName('');
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    updateStudentProfile({
      goals: [
        ...studentProfile.goals,
        {
          id: `g-${Date.now()}`,
          title: newGoalTitle.trim(),
          targetCompany: newGoalCompany.trim() || 'Tech Product Teams',
          timeline: newGoalTimeline.trim() || '2026',
          progress: 25,
        },
      ],
    });
    setNewGoalTitle('');
    setNewGoalCompany('');
  };

  const handleUploadMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matForm.title.trim() || !matForm.subject.trim()) return;
    addStudyMaterial({
      title: matForm.title.trim(),
      subject: matForm.subject.trim(),
      semester: matForm.semester || 'General',
      college: displayCollege,
      author: displayName,
      authorRole: 'Student',
      resourceType: matForm.resourceType,
      approved: false,
      summary: matForm.summary.trim() || 'Peer-shared study resource.',
    });
    setMatForm({
      title: '',
      subject: '',
      semester: studentProfile.semester || 'Semester 1',
      resourceType: 'PDF Notes',
      summary: '',
    });
    setShowUploadMaterial(false);
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projForm.title.trim()) return;
    addProjectListing({
      title: projForm.title.trim(),
      lead: displayName,
      college: displayCollege,
      domain: projForm.domain.trim() || 'Software Project',
      lookingFor: projForm.lookingFor.split(',').map((s) => s.trim()).filter(Boolean),
      techStack: projForm.techStack.split(',').map((s) => s.trim()).filter(Boolean),
      teamSize: '1 / 4 members',
      description: projForm.description.trim() || 'Open intercollege collaboration build.',
    });
    setProjForm({
      title: '',
      domain: '',
      lookingFor: '',
      techStack: '',
      description: '',
    });
    setShowNewProject(false);
  };

  const academicSummary = [
    studentProfile.branch.trim(),
    studentProfile.semester.trim(),
    studentProfile.cgpa.trim() ? `CGPA ${studentProfile.cgpa.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <DashboardShell
      roleLabel="Student"
      userName={displayName}
      userSubtitle={
        studentProfile.college.trim()
          ? `Student · ${studentProfile.college.trim()}`
          : 'Student'
      }
      searchPlaceholder="Search study materials, projects, events, or colleges..."
      searchValue={globalSearch}
      onSearchChange={setGlobalSearch}
      navItems={STUDENT_NAV}
    >
      {/* 1. OVERVIEW */}
      {activeDashboardTab === 'overview' && (
        <div className="space-y-6">
          {/* Welcome Banner */}
          <div className="rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-indigo-50 p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
                {firstName ? `Hello, ${firstName}!` : 'Welcome!'}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {studentProfile.college.trim()
                  ? `Let's build your future together across ${studentProfile.college.trim()} and the intercollege network.`
                  : 'Complete your academic profile to connect across campuses, collaborate on projects, and plan your career.'}
              </p>
              {academicSummary ? (
                <p className="mt-2 text-xs font-medium text-slate-500 tabular-nums">
                  {academicSummary}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('profile')}
                  className="mt-2 text-xs font-semibold text-blue-700 hover:underline"
                >
                  Set up profile, branch &amp; skills →
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-6 text-left sm:text-right tabular-nums">
              <div>
                <p className="text-xs text-slate-500">Skills Verified</p>
                <p className="font-display text-xl font-bold text-slate-950">
                  {studentProfile.skills.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Communities</p>
                <p className="font-display text-xl font-bold text-slate-950">
                  {communities.filter((c) => c.joined).length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Events Joined</p>
                <p className="font-display text-xl font-bold text-blue-700">
                  {events.filter((e) => e.registered).length}
                </p>
              </div>
            </div>
          </div>

          {/* 5 Quick Action Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {[
              {
                id: 'materials',
                title: 'Study Materials',
                desc: 'Access & share notes',
                Icon: BookOpen,
                tone: 'bg-blue-50 text-blue-700',
              },
              {
                id: 'projects',
                title: 'Find Teammates',
                desc: 'Collaborate on projects',
                Icon: FolderKanban,
                tone: 'bg-indigo-50 text-indigo-700',
              },
              {
                id: 'community',
                title: 'Join Community',
                desc: 'Intercollege discussions',
                Icon: Users,
                tone: 'bg-emerald-50 text-emerald-700',
              },
              {
                id: 'opportunities',
                title: 'Explore Events',
                desc: 'Hackathons & placements',
                Icon: Calendar,
                tone: 'bg-amber-50 text-amber-700',
              },
              {
                id: 'career',
                title: 'Career Pilot',
                desc: 'CareerPilot guidance',
                Icon: Bot,
                tone: 'bg-violet-50 text-violet-700',
              },
            ].map(({ id, title, desc, Icon, tone }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveDashboardTab(id)}
                className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-blue-300 hover:shadow-xs transition-all"
              >
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <h2 className="mt-3 font-display text-sm font-bold text-slate-950">{title}</h2>
                <p className="mt-0.5 text-xs text-slate-500">{desc}</p>
              </button>
            ))}
          </div>

          {/* Upcoming Events + Recommended Groups */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-display text-base font-bold text-slate-950">Upcoming Events</h2>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('opportunities')}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {events.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-xs font-medium text-slate-700">No upcoming events posted yet.</p>
                    <p className="mt-1 text-xs text-slate-500">
                      College hackathons and workshops will appear here once published.
                    </p>
                  </div>
                ) : (
                  events.slice(0, 3).map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between gap-4 py-3.5">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 truncate">{ev.title}</h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {ev.date} · {ev.mode} · {ev.organizer}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleRegisterEvent(ev.id)}
                        className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          ev.registered
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        {ev.registered ? 'Registered' : 'Register'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-display text-base font-bold text-slate-950">
                  Communities
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('community')}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Explore
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {communities.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-xs font-medium text-slate-700">No communities created yet.</p>
                    <button
                      type="button"
                      onClick={() => setActiveDashboardTab('community')}
                      className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Start a community →
                    </button>
                  </div>
                ) : (
                  communities.slice(0, 3).map((group) => (
                    <div key={group.id} className="flex items-center justify-between gap-3 py-3.5">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 truncate">{group.name}</h3>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {group.membersCount.toLocaleString()} members · {group.category}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleJoinCommunity(group.id)}
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          group.joined
                            ? 'border border-slate-200 bg-slate-100 text-slate-700'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        {group.joined ? 'Joined' : 'Join'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* CareerPilot CTA Banner */}
          <div className="rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50 via-white to-blue-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-700 text-white">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-950">
                  Need Career Guidance?
                </h2>
                <p className="text-xs text-slate-600">
                  Launch CareerPilot AI to check skill gaps, generate a learning roadmap, and
                  refine your placement resume.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveDashboardTab('career')}
              className="shrink-0 rounded-lg bg-violet-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-800 transition-colors whitespace-nowrap"
            >
              Open Career Pilot →
            </button>
          </div>
        </div>
      )}

      {/* 2. PROFILE, SKILLS & CAREER GOALS */}
      {activeDashboardTab === 'profile' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h1 className="font-display text-xl font-bold text-slate-950">
              Student Profile &amp; Academic Identity
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Keep your college details and skills current for project matching and placement
              eligibility.
            </p>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={studentProfile.name}
                  onChange={(e) => updateStudentProfile({ name: e.target.value })}
                  placeholder="Enter your full name"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">USN</label>
                <input
                  type="text"
                  value={studentProfile.rollNo}
                  onChange={(e) => updateStudentProfile({ rollNo: e.target.value.toUpperCase() })}
                  placeholder="Enter your USN"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">College</label>
                <input
                  type="text"
                  value={studentProfile.college}
                  onChange={(e) => updateStudentProfile({ college: e.target.value })}
                  placeholder="Enter college or university"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Branch &amp; Degree
                </label>
                <input
                  type="text"
                  value={studentProfile.branch}
                  onChange={(e) => updateStudentProfile({ branch: e.target.value })}
                  placeholder="e.g. B.Tech Computer Science"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Semester
                  </label>
                  <input
                    type="text"
                    value={studentProfile.semester}
                    onChange={(e) => updateStudentProfile({ semester: e.target.value })}
                    placeholder="e.g. Semester 5"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">CGPA</label>
                  <input
                    type="text"
                    value={studentProfile.cgpa}
                    onChange={(e) => updateStudentProfile({ cgpa: e.target.value })}
                    placeholder="e.g. 8.5"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bio</label>
                <textarea
                  rows={2}
                  value={studentProfile.bio}
                  onChange={(e) => updateStudentProfile({ bio: e.target.value })}
                  placeholder="Briefly introduce your academic interests and project focus..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Skills */}
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-950">Skills Portfolio</h2>
              <form onSubmit={handleAddSkill} className="mt-4 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                  placeholder="Add skill (e.g. Docker)"
                  className="flex-1 min-w-[160px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <select
                  value={newSkillLevel}
                  onChange={(e) => setNewSkillLevel(e.target.value as SkillItem['level'])}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Add
                </button>
              </form>

              <div className="mt-4 divide-y divide-slate-100">
                {studentProfile.skills.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No skills added yet. Add your technical or domain skills above.
                  </p>
                ) : (
                  studentProfile.skills.map((skill) => (
                    <div key={skill.name} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{skill.name}</p>
                        <p className="text-xs text-slate-500">{skill.level}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateStudentProfile({
                            skills: studentProfile.skills.filter((s) => s.name !== skill.name),
                          })
                        }
                        aria-label={`Remove ${skill.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Career Goals */}
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-950">Career Goals</h2>
              <form onSubmit={handleAddGoal} className="mt-4 space-y-2.5">
                <input
                  type="text"
                  value={newGoalTitle}
                  onChange={(e) => setNewGoalTitle(e.target.value)}
                  placeholder="Target role or milestone (e.g. Cloud Intern)"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newGoalCompany}
                    onChange={(e) => setNewGoalCompany(e.target.value)}
                    placeholder="Target companies"
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newGoalTimeline}
                    onChange={(e) => setNewGoalTimeline(e.target.value)}
                    placeholder="Target date"
                    className="w-28 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Add Goal
                  </button>
                </div>
              </form>

              <div className="mt-4 space-y-3">
                {studentProfile.goals.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No career goals added yet. Set a target role and timeline above.
                  </p>
                ) : (
                  studentProfile.goals.map((g) => (
                    <div key={g.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{g.title}</p>
                          <p className="text-xs text-slate-500">
                            {g.targetCompany} · Target: {g.timeline}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                          {g.progress}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={g.progress}
                        onChange={(e) =>
                          updateStudentProfile({
                            goals: studentProfile.goals.map((item) =>
                              item.id === g.id ? { ...item, progress: Number(e.target.value) } : item
                            ),
                          })
                        }
                        aria-label={`Progress for ${g.title}`}
                        className="mt-2.5 w-full accent-blue-600"
                      />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. STUDY MATERIALS */}
      {activeDashboardTab === 'materials' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['All', 'PDF Notes', 'Lab Manual', 'Question Bank', 'Bookmarked'] as const).map(
                (tab) => (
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
                )
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowUploadMaterial((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Share Notes
            </button>
          </div>

          {showUploadMaterial && (
            <form
              onSubmit={handleUploadMaterial}
              className="rounded-xl border border-blue-200 bg-white p-5 space-y-3"
            >
              <h2 className="font-display text-sm font-bold text-slate-950">
                Share Study Material With Peers
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  <option value="Slide Deck">Slide Deck</option>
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
                  onClick={() => setShowUploadMaterial(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Submit Resource
                </button>
              </div>
            </form>
          )}

          {filteredMaterials.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">No study materials found</p>
              <p className="mt-1 text-xs text-slate-500">
                Share notes, lab manuals, or question banks with your peers to start the library.
              </p>
              <button
                type="button"
                onClick={() => setShowUploadMaterial(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Share Notes
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMaterials.map((mat) => (
                <div
                  key={mat.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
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
                        aria-label="Bookmark material"
                        className={`rounded-lg p-1.5 transition-colors ${
                          mat.bookmarked
                            ? 'bg-amber-50 text-amber-600'
                            : 'text-slate-400 hover:bg-slate-100'
                        }`}
                      >
                        <BookMarked className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">{mat.summary}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                    <span className="text-slate-500 tabular-nums">
                      By {mat.author} ({mat.college}) · {mat.downloads} downloads
                    </span>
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
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. COMMUNITY */}
      {activeDashboardTab === 'community' && <CommunityView />}

      {/* 5. PROJECTS & FIND TEAMMATES */}
      {activeDashboardTab === 'projects' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <h1 className="font-display text-lg font-bold text-slate-950">
                Intercollege Projects &amp; Team Finder
              </h1>
              <p className="text-xs text-slate-500">
                Collaborate with peers across campuses on hackathons, SaaS builds, and research.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewProject((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Post Project Idea
            </button>
          </div>

          {showNewProject && (
            <form
              onSubmit={handleCreateProject}
              className="rounded-xl border border-blue-200 bg-white p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={projForm.title}
                  onChange={(e) => setProjForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Project Title"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={projForm.domain}
                  onChange={(e) => setProjForm((p) => ({ ...p, domain: e.target.value }))}
                  placeholder="Domain (e.g. AI / EdTech / FinTech)"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={projForm.lookingFor}
                  onChange={(e) => setProjForm((p) => ({ ...p, lookingFor: e.target.value }))}
                  placeholder="Looking for roles (comma separated)"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={projForm.techStack}
                  onChange={(e) => setProjForm((p) => ({ ...p, techStack: e.target.value }))}
                  placeholder="Tech stack (comma separated)"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <textarea
                rows={2}
                value={projForm.description}
                onChange={(e) => setProjForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Describe what you are building and hackathon/goal timeline..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewProject(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Publish Project
                </button>
              </div>
            </form>
          )}

          {projects.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">No project ideas posted yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Publish a project idea to recruit developers, designers, and researchers across campuses.
              </p>
              <button
                type="button"
                onClick={() => setShowNewProject(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Post Project Idea
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {projects.map((proj) => (
                <div
                  key={proj.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {proj.domain} · {proj.college} · {proj.teamSize}
                    </p>
                    <h3 className="mt-1 font-display text-base font-bold text-slate-950">
                      {proj.title}
                    </h3>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">{proj.description}</p>

                    <div className="mt-4 space-y-1.5 text-xs">
                      <p className="text-slate-700">
                        <span className="font-semibold">Looking for:</span>{' '}
                        {proj.lookingFor.join(', ') || 'Collaborators'}
                      </p>
                      <p className="text-slate-500">
                        <span className="font-semibold text-slate-700">Stack:</span>{' '}
                        {proj.techStack.join(' · ') || 'Open'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-500">Lead: {proj.lead}</span>
                    <button
                      type="button"
                      onClick={() => toggleJoinProject(proj.id)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        proj.joined
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      {proj.joined ? 'Team Joined' : 'Request to Join'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. EVENTS, INTERNSHIPS, PLACEMENTS & HACKATHONS */}
      {activeDashboardTab === 'opportunities' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setOppTab('events')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  oppTab === 'events' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                Events &amp; Hackathons ({filteredEvents.length})
              </button>
              <button
                type="button"
                onClick={() => setOppTab('placements')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  oppTab === 'placements' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                Internships &amp; Placements ({placements.length})
              </button>
            </div>
          </div>

          {oppTab === 'events' ? (
            filteredEvents.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-900">
                  No events or hackathons listed yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Campus hackathons, workshops, and tech talks published by colleges or faculty will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                  >
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        {ev.type} · {ev.date} · {ev.mode}
                      </p>
                      <h3 className="mt-1 font-display text-base font-bold text-slate-950">
                        {ev.title}
                      </h3>
                      <p className="mt-2 text-xs text-slate-600 leading-relaxed">{ev.description}</p>
                      <p className="mt-3 text-xs font-medium text-blue-700">{ev.prizeOrOutcome}</p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-xs text-slate-500 tabular-nums">
                        {ev.organizer} · {ev.registrations}/{ev.capacity} registered
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleRegisterEvent(ev.id)}
                        className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                          ev.registered
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        {ev.registered ? 'Registered' : 'Register Now'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : placements.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">
                No internships or placement drives listed yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Verified campus internships and recruitment drives will appear here once published.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {placements.map((pl) => (
                <div
                  key={pl.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{pl.company}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pl.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pl.location}</span>
                      {pl.verified && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified Drive
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-slate-950">
                      {pl.role}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
                      Compensation: <span className="font-semibold">{pl.stipendOrCtc}</span> · Min
                      CGPA: {pl.minCgpa} · Deadline: {pl.deadline}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Required Skills: {pl.requiredSkills.join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={pl.applied}
                    onClick={() => applyPlacement(pl.id)}
                    className={`shrink-0 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      pl.applied
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 cursor-default'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {pl.applied ? 'Applied' : 'Apply with Profile'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 7. CAREER AI */}
      {activeDashboardTab === 'career' && <CareerPilotView />}

      {/* 8. SETTINGS */}
      {activeDashboardTab === 'settings' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h1 className="font-display text-lg font-bold text-slate-950">Student Preferences</h1>
          <p className="text-xs text-slate-500">
            Manage visibility and alert preferences for your student account.
          </p>
          <div className="divide-y divide-slate-100 text-sm">
            {[
              'Allow intercollege peers to invite me to project teams',
              'Send placement drive eligibility reminders',
              'Show my verified skills on community profile cards',
            ].map((label, idx) => (
              <label key={idx} className="flex items-center justify-between py-3 cursor-pointer">
                <span className="text-slate-700">{label}</span>
                <input
                  type="checkbox"
                  defaultChecked
                  onChange={() => notify('Preference saved.')}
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
