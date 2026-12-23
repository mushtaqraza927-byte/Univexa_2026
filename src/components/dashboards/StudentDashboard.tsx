import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  ExternalLink,
  FolderKanban,
  Globe,
  Home,
  Megaphone,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  getStudentIdentityKey,
  normalizeCollegeName,
  normalizeSafeExternalUrl,
  useAppState,
} from '../../context/AppStateContext';
import { EventHackathon, OpportunityScope, SkillItem } from '../../types/univexa';
import { CareerPilotView } from '../career/CareerPilotView';
import { AppearanceSettingCard } from '../common/AppearanceSettingCard';
import { PasswordSettingsCard } from '../common/PasswordSettingsCard';
import { CollegeAnnouncementsSection } from '../common/CollegeAnnouncementsSection';
import { DownloadableImage } from '../common/DownloadableImage';
import { StudyMaterialsSection } from '../common/StudyMaterialsSection';
import { CommunityView } from '../community/CommunityView';
import { DashboardShell, NavItem, SearchResultItem } from '../layout/DashboardShell';
import { ProjectsTeamsSection } from '../projects/ProjectsTeamsSection';

const STUDENT_NAV: NavItem[] = [
  { id: 'overview', label: 'Home', Icon: Home },
  { id: 'profile', label: 'Profile & Goals', Icon: User },
  { id: 'materials', label: 'Study Materials', Icon: BookOpen },
  { id: 'community', label: 'Community', Icon: Users },
  { id: 'projects', label: 'Projects & Teams', Icon: FolderKanban },
  { id: 'opportunities', label: 'Events & Placements', Icon: Briefcase },
  { id: 'announcements', label: 'Announcements', Icon: Megaphone },
  { id: 'career', label: 'Career Pilot', Icon: Bot },
];

export const StudentDashboard: React.FC = () => {
  const {
    currentUserId,
    studentProfile,
    studyMaterials,
    communities,
    projects,
    announcements,
    events,
    placements,
    activeDashboardTab,
    setActiveDashboardTab,
    updateStudentProfile,
    toggleJoinCommunity,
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

  const [profileDraft, setProfileDraft] = useState({
    name: studentProfile.name,
    email: studentProfile.email,
    rollNo: studentProfile.rollNo,
    college: studentProfile.college,
    branch: studentProfile.branch,
    semester: studentProfile.semester,
    section: studentProfile.section || '',
    cgpa: studentProfile.cgpa,
    bio: studentProfile.bio,
  });

  useEffect(() => {
    setProfileDraft({
      name: studentProfile.name,
      email: studentProfile.email,
      rollNo: studentProfile.rollNo,
      college: studentProfile.college,
      branch: studentProfile.branch,
      semester: studentProfile.semester,
      section: studentProfile.section || '',
      cgpa: studentProfile.cgpa,
      bio: studentProfile.bio,
    });
  }, [
    studentProfile.name,
    studentProfile.email,
    studentProfile.rollNo,
    studentProfile.college,
    studentProfile.branch,
    studentProfile.semester,
    studentProfile.section,
    studentProfile.cgpa,
    studentProfile.bio,
  ]);

  const [oppTab, setOppTab] = useState<'events' | 'placements'>('events');
  const [oppScopeFilter, setOppScopeFilter] = useState<'All' | OpportunityScope>('All');
  const [activeFormEvent, setActiveFormEvent] = useState<EventHackathon | null>(null);

  const handleRegisterWithForm = (ev: EventHackathon) => {
    if (!ev.registered) {
      toggleRegisterEvent(ev.id);
    }
    const safeUrl = normalizeSafeExternalUrl(ev.formLink);
    if (safeUrl) {
      setActiveFormEvent(ev);
    }
  };

  const displayName = studentProfile.name.trim() || 'Student';
  const firstName = studentProfile.name.trim().split(/\s+/)[0] || '';
  const displayCollege = studentProfile.college.trim() || 'Univexa Campus';
  const studentOwnerKey = currentUserId || getStudentIdentityKey(studentProfile);

  const filteredEvents = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return events.filter((ev) => {
      const scope = ev.scope === 'Intra-College' ? 'Intra-College' : 'Inter-College';
      if (oppScopeFilter !== 'All' && scope !== oppScopeFilter) return false;
      return (
        !q ||
        ev.title.toLowerCase().includes(q) ||
        ev.organizer.toLowerCase().includes(q) ||
        ev.type.toLowerCase().includes(q) ||
        scope.toLowerCase().includes(q)
      );
    });
  }, [events, globalSearch, oppScopeFilter]);

  const filteredPlacements = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return placements.filter((pl) => {
      const scope = pl.scope === 'Intra-College' ? 'Intra-College' : 'Inter-College';
      if (oppScopeFilter !== 'All' && scope !== oppScopeFilter) return false;
      return (
        !q ||
        pl.company.toLowerCase().includes(q) ||
        pl.role.toLowerCase().includes(q) ||
        pl.location.toLowerCase().includes(q) ||
        scope.toLowerCase().includes(q)
      );
    });
  }, [placements, globalSearch, oppScopeFilter]);

  const normalizedStudentCollege = normalizeCollegeName(studentProfile.college);
  const collegeMatchedAnnouncements = useMemo(() => {
    if (!normalizedStudentCollege) return [];
    return announcements.filter((an) => {
      const annCollege = (an.college || an.author.replace(/\s+Office$/i, '')).trim();
      return normalizeCollegeName(annCollege) === normalizedStudentCollege;
    });
  }, [announcements, normalizedStudentCollege]);

  const searchResults = useMemo<SearchResultItem[]>(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const results: SearchResultItem[] = [];

    studyMaterials.forEach((m) => {
      if (
        m.title.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.resourceType.toLowerCase().includes(q)
      ) {
        results.push({
          id: `sm-${m.id}`,
          title: m.title,
          subtitle: `${m.subject} · ${m.resourceType}`,
          category: 'Study Material',
          onSelect: () => setActiveDashboardTab('materials'),
        });
      }
    });

    projects.forEach((pr) => {
      if (
        pr.title.toLowerCase().includes(q) ||
        pr.domain.toLowerCase().includes(q) ||
        pr.college.toLowerCase().includes(q)
      ) {
        results.push({
          id: `pr-${pr.id}`,
          title: pr.title,
          subtitle: `${pr.domain} · ${pr.college}`,
          category: 'Project',
          onSelect: () => setActiveDashboardTab('projects'),
        });
      }
    });

    events.forEach((ev) => {
      if (
        ev.title.toLowerCase().includes(q) ||
        ev.organizer.toLowerCase().includes(q) ||
        ev.type.toLowerCase().includes(q)
      ) {
        results.push({
          id: `ev-${ev.id}`,
          title: ev.title,
          subtitle: `${ev.type} · ${ev.date}`,
          category: 'Event',
          onSelect: () => {
            setOppTab('events');
            setActiveDashboardTab('opportunities');
          },
        });
      }
    });

    placements.forEach((pl) => {
      if (pl.company.toLowerCase().includes(q) || pl.role.toLowerCase().includes(q)) {
        results.push({
          id: `pl-${pl.id}`,
          title: `${pl.role} at ${pl.company}`,
          subtitle: `${pl.type} · ${pl.location}`,
          category: 'Placement',
          onSelect: () => {
            setOppTab('placements');
            setActiveDashboardTab('opportunities');
          },
        });
      }
    });

    communities.forEach((c) => {
      if (c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)) {
        results.push({
          id: `cg-${c.id}`,
          title: c.name,
          subtitle: `${c.category} · ${c.membersCount} members`,
          category: 'Community',
          onSelect: () => setActiveDashboardTab('community'),
        });
      }
    });

    const normalizedStudentCollege = normalizeCollegeName(studentProfile.college);
    if (normalizedStudentCollege) {
      announcements.forEach((an) => {
        const annCollege = (an.college || an.author.replace(/\s+Office$/i, '')).trim();
        if (
          normalizeCollegeName(annCollege) === normalizedStudentCollege &&
          (an.title.toLowerCase().includes(q) ||
            an.summary.toLowerCase().includes(q) ||
            an.category.toLowerCase().includes(q))
        ) {
          results.push({
            id: `an-${an.id}`,
            title: an.title,
            subtitle: `${an.category} · ${an.date}`,
            category: 'Announcement',
            onSelect: () => setActiveDashboardTab('announcements'),
          });
        }
      });
    }

    STUDENT_NAV.forEach((nav) => {
      if (nav.label.toLowerCase().includes(q)) {
        results.push({
          id: `nav-${nav.id}`,
          title: nav.label,
          subtitle: 'Go to section',
          category: 'Section',
          onSelect: () => setActiveDashboardTab(nav.id),
        });
      }
    });

    return results;
  }, [
    globalSearch,
    studyMaterials,
    projects,
    announcements,
    studentProfile.college,
    events,
    placements,
    communities,
    setActiveDashboardTab,
  ]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateStudentProfile({
      name: profileDraft.name.trim(),
      email: profileDraft.email.trim(),
      rollNo: profileDraft.rollNo.trim().toUpperCase(),
      college: profileDraft.college.trim(),
      branch: profileDraft.branch.trim(),
      semester: profileDraft.semester.trim(),
      section: profileDraft.section.trim(),
      cgpa: profileDraft.cgpa.trim(),
      bio: profileDraft.bio.trim(),
    });
  };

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

  const academicSummary = [
    studentProfile.branch.trim(),
    studentProfile.semester.trim(),
    studentProfile.section?.trim() ? `Section ${studentProfile.section.trim()}` : '',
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
      searchPlaceholder="Search study materials, projects, events, or sections..."
      searchValue={globalSearch}
      onSearchChange={setGlobalSearch}
      searchResults={searchResults}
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
                  events.slice(0, 3).map((ev) => {
                    const safeFormLink = normalizeSafeExternalUrl(ev.formLink);
                    return (
                      <div key={ev.id} className="flex items-center justify-between gap-4 py-3.5">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 truncate">{ev.title}</h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {ev.date} · {ev.mode} · {ev.organizer}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {safeFormLink && ev.registered && (
                            <button
                              type="button"
                              onClick={() => setActiveFormEvent(ev)}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                            >
                              Open Form
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          )}
                          {safeFormLink && !ev.registered ? (
                            <button
                              type="button"
                              onClick={() => handleRegisterWithForm(ev)}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                            >
                              Register
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          ) : (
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
                          )}
                        </div>
                      </div>
                    );
                  })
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
                  communities.slice(0, 3).map((group) => {
                    const isMember =
                      group.joined ||
                      (Array.isArray(group.memberKeys) &&
                        group.memberKeys.includes(studentOwnerKey));
                    const isPending = (group.joinRequests ?? []).some(
                      (r) =>
                        r.status === 'Pending' &&
                        (r.applicantKey === studentOwnerKey ||
                          (Boolean(studentProfile.email.trim()) &&
                            r.applicantEmail.toLowerCase() ===
                              studentProfile.email.trim().toLowerCase()))
                    );

                    return (
                      <div key={group.id} className="flex items-center justify-between gap-3 py-3.5">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 truncate">{group.name}</h3>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {group.membersCount.toLocaleString()} members · {group.category}
                          </p>
                        </div>
                        {isMember ? (
                          <button
                            type="button"
                            onClick={() => toggleJoinCommunity(group.id, studentOwnerKey)}
                            className="shrink-0 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors"
                          >
                            Joined
                          </button>
                        ) : isPending ? (
                          <span className="shrink-0 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                            Pending
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleJoinCommunity(group.id, studentOwnerKey)}
                            className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                          >
                            Ask to Join
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* College Announcements (Same-College Only) */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-base font-bold text-slate-950">
                College Announcements ({collegeMatchedAnnouncements.length})
              </h2>
              <button
                type="button"
                onClick={() => setActiveDashboardTab('announcements')}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                View All
              </button>
            </div>
            {!normalizedStudentCollege ? (
              <div className="py-6 text-center">
                <p className="text-xs font-medium text-slate-700">
                  Add your College Name in Profile &amp; Goals to see announcements from your college.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('profile')}
                  className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Set College in Profile &amp; Goals →
                </button>
              </div>
            ) : collegeMatchedAnnouncements.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No announcements published by {studentProfile.college.trim()} yet.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {collegeMatchedAnnouncements.slice(0, 3).map((an) => (
                  <div key={an.id} className="py-3">
                    <p className="text-[11px] font-semibold text-blue-700">
                      {an.category} · {an.date} · {an.author}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-slate-900">{an.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{an.summary}</p>
                  </div>
                ))}
              </div>
            )}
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
          <form
            onSubmit={handleSaveProfile}
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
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
                  value={profileDraft.name}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Enter your full name"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={profileDraft.email}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, email: e.target.value }))}
                  placeholder="Enter your student email"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">USN</label>
                <input
                  type="text"
                  value={profileDraft.rollNo}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, rollNo: e.target.value.toUpperCase() }))
                  }
                  placeholder="Enter your USN"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">College</label>
                <input
                  type="text"
                  value={profileDraft.college}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, college: e.target.value }))}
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
                  value={profileDraft.branch}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, branch: e.target.value }))}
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
                    value={profileDraft.semester}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, semester: e.target.value }))}
                    placeholder="e.g. Semester 5"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Section
                  </label>
                  <input
                    type="text"
                    value={profileDraft.section}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, section: e.target.value }))}
                    placeholder="e.g. A"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">CGPA</label>
                <input
                  type="text"
                  value={profileDraft.cgpa}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, cgpa: e.target.value }))}
                  placeholder="e.g. 8.5"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bio</label>
                <textarea
                  rows={2}
                  value={profileDraft.bio}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, bio: e.target.value }))}
                  placeholder="Briefly introduce your academic interests and project focus..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                Save Profile Details
              </button>
            </div>
          </form>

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
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newGoalCompany}
                    onChange={(e) => setNewGoalCompany(e.target.value)}
                    placeholder="Target companies"
                    className="w-full min-w-0 sm:flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newGoalTimeline}
                    onChange={(e) => setNewGoalTimeline(e.target.value)}
                    placeholder="Target date"
                    className="w-full min-w-0 sm:w-28 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="w-full sm:w-auto shrink-0 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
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
        <StudyMaterialsSection
          authorName={displayName}
          authorRole="Student"
          collegeName={displayCollege}
          ownerKey={studentOwnerKey}
          defaultSemester={studentProfile.semester || 'Semester 1'}
          searchQuery={globalSearch}
        />
      )}

      {/* 4. COMMUNITY */}
      {activeDashboardTab === 'community' && <CommunityView />}

      {/* 5. PROJECTS & TEAMS */}
      {activeDashboardTab === 'projects' && (
        <ProjectsTeamsSection externalSearch={globalSearch} />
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
                Internships &amp; Placements ({filteredPlacements.length})
              </button>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['All', 'Inter-College', 'Intra-College'] as const).map((scopeOpt) => (
                <button
                  key={scopeOpt}
                  type="button"
                  onClick={() => setOppScopeFilter(scopeOpt)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    oppScopeFilter === scopeOpt
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {scopeOpt}
                </button>
              ))}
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
                {filteredEvents.map((ev) => {
                  const safeFormLink = normalizeSafeExternalUrl(ev.formLink);
                  const scope = ev.scope === 'Intra-College' ? 'Intra-College' : 'Inter-College';
                  return (
                    <div
                      key={ev.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-medium text-slate-500">
                            {ev.type} · {ev.date} · {ev.mode}
                          </p>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                              scope === 'Intra-College'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-blue-200 bg-blue-50 text-blue-700'
                            }`}
                          >
                            {scope === 'Intra-College' ? (
                              <Building2 className="h-3 w-3" />
                            ) : (
                              <Globe className="h-3 w-3" />
                            )}
                            {scope}
                          </span>
                        </div>
                        <h3 className="mt-1 font-display text-base font-bold text-slate-950">
                          {ev.title}
                        </h3>
                        <p className="mt-2 text-xs text-slate-600 leading-relaxed">{ev.description}</p>
                        {ev.imageUrl && (
                          <DownloadableImage
                            src={ev.imageUrl}
                            alt={ev.title}
                            title={ev.title}
                            subtitle={`${ev.type} · ${ev.date} · ${ev.organizer}`}
                            filenamePrefix={`univexa-event-${ev.title}`}
                            maxHeightClassName="max-h-72"
                            containerClassName="mt-3"
                            onNotify={notify}
                          />
                        )}
                        <p className="mt-3 text-xs font-medium text-blue-700">{ev.prizeOrOutcome}</p>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <span className="text-xs text-slate-500 tabular-nums">
                          {ev.organizer} · {ev.registrations}/{ev.capacity} registered
                        </span>
                        <div className="flex items-center gap-2">
                          {safeFormLink && ev.registered && (
                            <button
                              type="button"
                              onClick={() => setActiveFormEvent(ev)}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors whitespace-nowrap"
                            >
                              Open Form
                              <ExternalLink className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {safeFormLink && !ev.registered ? (
                            <button
                              type="button"
                              onClick={() => handleRegisterWithForm(ev)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                            >
                              Register Now
                              <ExternalLink className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleRegisterEvent(ev.id)}
                              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                                ev.registered
                                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'bg-blue-600 text-white hover:bg-blue-700'
                              }`}
                            >
                              {ev.registered ? 'Registered' : 'Register Now'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : filteredPlacements.length === 0 ? (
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
              {filteredPlacements.map((pl) => {
                const scope = pl.scope === 'Intra-College' ? 'Intra-College' : 'Inter-College';
                return (
                <div
                  key={pl.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{pl.company}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pl.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pl.location}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          scope === 'Intra-College'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-blue-200 bg-blue-50 text-blue-700'
                        }`}
                      >
                        {scope === 'Intra-College' ? (
                          <Building2 className="h-3 w-3" />
                        ) : (
                          <Globe className="h-3 w-3" />
                        )}
                        {scope}
                      </span>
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
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 7. COLLEGE ANNOUNCEMENTS (SAME-COLLEGE ONLY) */}
      {activeDashboardTab === 'announcements' && (
        <CollegeAnnouncementsSection
          role="Student"
          userCollege={studentProfile.college}
          searchQuery={globalSearch}
          onConfigureCollege={() => setActiveDashboardTab('profile')}
        />
      )}

      {/* 8. CAREER AI */}
      {activeDashboardTab === 'career' && <CareerPilotView />}

      {/* 8. SETTINGS */}
      {activeDashboardTab === 'settings' && (
        <div className="max-w-2xl space-y-6">
          <AppearanceSettingCard
            onToggleNotify={(isDark) => notify(isDark ? 'Dark mode enabled.' : 'Light mode enabled.')}
          />
          <PasswordSettingsCard onNotify={notify} />
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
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
        </div>
      )}

      {activeFormEvent && normalizeSafeExternalUrl(activeFormEvent.formLink) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-600">
                  Registration Form
                </p>
                <h2 className="mt-0.5 font-display text-lg font-bold text-slate-950">
                  {activeFormEvent.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {activeFormEvent.type} · {activeFormEvent.date} · {activeFormEvent.organizer}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveFormEvent(null)}
                aria-label="Close registration form dialog"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              You have registered for this event. Use the button below to open and complete the
              organizer&apos;s registration form.
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setActiveFormEvent(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <a
                href={normalizeSafeExternalUrl(activeFormEvent.formLink)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Open Registration Form
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
};
