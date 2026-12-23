import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FolderKanban,
  GraduationCap,
  Inbox,
  Mail,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { getStudentIdentityKey, useAppState } from '../../context/AppStateContext';
import { ProjectListing } from '../../types/univexa';
import { isExcludedStudentDirectoryEmail } from '../../lib/directoryFilters';

interface ProjectsTeamsSectionProps {
  externalSearch?: string;
}

interface ProjectFormState {
  title: string;
  domain: string;
  lookingFor: string;
  techStack: string;
  description: string;
  timeline: string;
  maxMembers: string;
}

const EMPTY_PROJECT_FORM: ProjectFormState = {
  title: '',
  domain: '',
  lookingFor: '',
  techStack: '',
  description: '',
  timeline: '',
  maxMembers: '4',
};

const formatIsoToDisplayDate = (rawDate: string): string => {
  const trimmed = rawDate.trim();
  if (!trimmed) return 'Flexible Timeline';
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
  if (!trimmed || trimmed.toLowerCase() === 'flexible timeline') return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const ProjectsTeamsSection: React.FC<ProjectsTeamsSectionProps> = ({
  externalSearch = '',
}) => {
  const {
    currentUserId,
    studentProfile,
    registeredStudents,
    events,
    projects,
    addProjectListing,
    updateProjectListing,
    deleteProjectListing,
    markProjectCompleted,
    submitProjectJoinRequest,
    reviewProjectJoinRequest,
    notify,
  } = useAppState();

  const [activeSubTab, setActiveSubTab] = useState<'all' | 'mine' | 'students'>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Completed'>('All');
  const [collegeFilter, setCollegeFilter] = useState<string>('All');

  // Create / Update project form state
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projectForm, setProjectForm] = useState<ProjectFormState>(EMPTY_PROJECT_FORM);

  // Confirm delete state (avoids window.confirm inside iframe)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Expanded requests / team panel per project card
  const [expandedRequestsFor, setExpandedRequestsFor] = useState<Record<string, boolean>>({});

  // Join Request modal state
  const [joiningProject, setJoiningProject] = useState<ProjectListing | null>(null);
  const [joinForm, setJoinForm] = useState({
    message: '',
    relevantSkills: '',
    reason: '',
  });

  const currentStudentKey = currentUserId || getStudentIdentityKey(studentProfile);
  const currentName = studentProfile.name.trim() || 'Student';
  const currentEmail = studentProfile.email.trim();
  const currentCollege = studentProfile.college.trim() || 'Univexa Campus';

  const combinedQuery = (localSearch || externalSearch).trim().toLowerCase();

  const isOwnerOf = (proj: ProjectListing) =>
    proj.ownerKey === currentStudentKey ||
    (Boolean(currentEmail) &&
      Boolean(proj.ownerEmail) &&
      proj.ownerEmail.toLowerCase() === currentEmail.toLowerCase());

  const isMemberOf = (proj: ProjectListing) =>
    proj.members.some(
      (m) =>
        m.memberKey === currentStudentKey ||
        (Boolean(currentEmail) &&
          Boolean(m.email) &&
          m.email.toLowerCase() === currentEmail.toLowerCase())
    );

  const getMyRequestFor = (proj: ProjectListing) =>
    proj.joinRequests.find(
      (r) =>
        r.applicantKey === currentStudentKey ||
        (Boolean(currentEmail) &&
          Boolean(r.applicantEmail) &&
          r.applicantEmail.toLowerCase() === currentEmail.toLowerCase())
    );

  const filteredProjects = useMemo(() => {
    return projects.filter((pr) => {
      if (statusFilter !== 'All' && pr.status !== statusFilter) return false;
      if (activeSubTab === 'mine') {
        const mine = isOwnerOf(pr) || isMemberOf(pr) || Boolean(getMyRequestFor(pr));
        if (!mine) return false;
      }
      if (!combinedQuery) return true;
      return (
        pr.title.toLowerCase().includes(combinedQuery) ||
        pr.domain.toLowerCase().includes(combinedQuery) ||
        pr.college.toLowerCase().includes(combinedQuery) ||
        pr.lead.toLowerCase().includes(combinedQuery) ||
        pr.description.toLowerCase().includes(combinedQuery) ||
        pr.timeline.toLowerCase().includes(combinedQuery) ||
        pr.lookingFor.some((r) => r.toLowerCase().includes(combinedQuery)) ||
        pr.techStack.some((t) => t.toLowerCase().includes(combinedQuery))
      );
    });
  }, [projects, statusFilter, activeSubTab, combinedQuery, currentStudentKey, currentEmail]);

  const myProjectsCount = useMemo(
    () =>
      projects.filter(
        (pr) => isOwnerOf(pr) || isMemberOf(pr) || Boolean(getMyRequestFor(pr))
      ).length,
    [projects, currentStudentKey, currentEmail]
  );

  const visibleRegisteredStudents = useMemo(
    () => registeredStudents.filter((stu) => !isExcludedStudentDirectoryEmail(stu.email)),
    [registeredStudents]
  );

  const collegeFilterOptions = useMemo(() => {
    const unique = new Set<string>();
    visibleRegisteredStudents.forEach((stu) => {
      const label = stu.college.trim();
      if (label) unique.add(label);
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [visibleRegisteredStudents]);

  const filteredRegisteredStudents = useMemo(() => {
    return visibleRegisteredStudents.filter((stu) => {
      if (collegeFilter !== 'All' && stu.college.trim().toLowerCase() !== collegeFilter.toLowerCase()) {
        return false;
      }
      if (!combinedQuery) return true;
      return (
        stu.name.toLowerCase().includes(combinedQuery) ||
        stu.email.toLowerCase().includes(combinedQuery) ||
        stu.college.toLowerCase().includes(combinedQuery) ||
        stu.branch.toLowerCase().includes(combinedQuery) ||
        stu.rollNo.toLowerCase().includes(combinedQuery) ||
        stu.skills.some((sk) => sk.name.toLowerCase().includes(combinedQuery))
      );
    });
  }, [visibleRegisteredStudents, collegeFilter, combinedQuery]);

  const openCreateForm = () => {
    setEditingProjectId(null);
    setProjectForm(EMPTY_PROJECT_FORM);
    setShowProjectForm(true);
    setActiveSubTab('mine');
  };

  const openEditForm = (proj: ProjectListing) => {
    setEditingProjectId(proj.id);
    setProjectForm({
      title: proj.title,
      domain: proj.domain,
      lookingFor: proj.lookingFor.join(', '),
      techStack: proj.techStack.join(', '),
      description: proj.description,
      timeline: parseDisplayDateToIso(proj.timeline),
      maxMembers: String(proj.maxMembers),
    });
    setActiveSubTab('mine');
    setShowProjectForm(true);
  };

  const handleSaveProjectForm = (e: React.FormEvent) => {
    e.preventDefault();
    const title = projectForm.title.trim();
    const domain = projectForm.domain.trim();
    const description = projectForm.description.trim();
    const timeline = projectForm.timeline.trim();
    const parsedMax = Number.parseInt(projectForm.maxMembers, 10);

    if (!title || !domain || !description) {
      notify('Please fill in Project Title, Domain, and Project Description.');
      return;
    }
    if (Number.isNaN(parsedMax) || parsedMax < 1 || parsedMax > 30) {
      notify('No. of Team Members must be between 1 and 30.');
      return;
    }

    const lookingFor = projectForm.lookingFor
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const techStack = projectForm.techStack
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const formattedTimeline = formatIsoToDisplayDate(timeline);

    if (editingProjectId) {
      const ok = updateProjectListing(
        editingProjectId,
        {
          title,
          domain,
          lookingFor,
          techStack,
          description,
          timeline: formattedTimeline,
          maxMembers: parsedMax,
        },
        currentStudentKey
      );
      if (ok) {
        setShowProjectForm(false);
        setEditingProjectId(null);
        setProjectForm(EMPTY_PROJECT_FORM);
      }
    } else {
      addProjectListing({
        title,
        lead: currentName,
        ownerKey: currentStudentKey,
        ownerEmail: currentEmail,
        college: currentCollege,
        domain,
        lookingFor,
        techStack,
        timeline: formattedTimeline,
        maxMembers: parsedMax,
        description,
      });
      setActiveSubTab('mine');
      setShowProjectForm(false);
      setProjectForm(EMPTY_PROJECT_FORM);
    }
  };

  const openJoinModal = (proj: ProjectListing) => {
    setJoiningProject(proj);
    setJoinForm({
      message: '',
      relevantSkills: studentProfile.skills.map((s) => s.name).join(', '),
      reason: '',
    });
  };

  const handleSubmitJoinRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joiningProject) return;
    if (!joinForm.message.trim() || !joinForm.relevantSkills.trim() || !joinForm.reason.trim()) {
      notify('Please complete Message, Relevant Skills, and Why you want to join.');
      return;
    }

    const ok = submitProjectJoinRequest(joiningProject.id, {
      applicantKey: currentStudentKey,
      applicantName: currentName,
      applicantEmail: currentEmail,
      applicantCollege: currentCollege,
      message: joinForm.message.trim(),
      relevantSkills: joinForm.relevantSkills.trim(),
      reason: joinForm.reason.trim(),
    });
    if (ok) {
      setJoiningProject(null);
      setJoinForm({ message: '', relevantSkills: '', reason: '' });
    }
  };

  const toggleRequestsPanel = (projectId: string) => {
    setExpandedRequestsFor((prev) => ({
      ...prev,
      [projectId]: !prev[projectId],
    }));
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-950">
              Projects &amp; Teams
            </h1>
            <p className="text-xs text-slate-500">
              Create intercollege projects, manage join requests, and discover registered students
              by their skills portfolio.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('mine');
              if (showProjectForm && !editingProjectId) {
                setShowProjectForm(false);
              } else {
                openCreateForm();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Project
          </button>
        </div>

        {/* Sub-tabs + Search & Status filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveSubTab('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeSubTab === 'all'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Projects ({projects.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('mine')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeSubTab === 'mine'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Projects &amp; Requests ({myProjectsCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('students')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeSubTab === 'students'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Registered Students ({visibleRegisteredStudents.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={
                  activeSubTab === 'students'
                    ? 'Search students, colleges, skills...'
                    : 'Search title, domain, tech stack...'
                }
                className="w-56 sm:w-64 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => setLocalSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeSubTab === 'students' ? (
              collegeFilterOptions.length > 0 && (
                <select
                  value={collegeFilter}
                  onChange={(e) => setCollegeFilter(e.target.value)}
                  aria-label="Filter students by college"
                  className="max-w-[200px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
                >
                  <option value="All">All Colleges</option>
                  {collegeFilterOptions.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              )
            ) : (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Active' | 'Completed')}
                aria-label="Filter projects by status"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                <option value="All">All Status</option>
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Project Form */}
      {showProjectForm && activeSubTab === 'mine' && (
        <form
          onSubmit={handleSaveProjectForm}
          className="rounded-xl border border-blue-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                {editingProjectId ? 'Update Project' : 'Add New Project'}
              </h2>
              <p className="text-xs text-slate-500">
                {editingProjectId
                  ? 'Update your project details, required roles, timeline, or team capacity.'
                  : 'Provide clear project details so interested students can request to join your team.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowProjectForm(false);
                setEditingProjectId(null);
              }}
              aria-label="Close form"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Title <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={projectForm.title}
                onChange={(e) => setProjectForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Name of the project"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Domain <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                list="univexa-domain-options"
                value={projectForm.domain}
                onChange={(e) => setProjectForm((p) => ({ ...p, domain: e.target.value }))}
                placeholder="AI, EdTech, FinTech, Data, etc."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <datalist id="univexa-domain-options">
                <option value="AI" />
                <option value="EdTech" />
                <option value="FinTech" />
                <option value="Data" />
                <option value="HealthTech" />
                <option value="Cybersecurity" />
                <option value="IoT" />
                <option value="Web / SaaS" />
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Looking for Roles
              </label>
              <input
                type="text"
                value={projectForm.lookingFor}
                onChange={(e) => setProjectForm((p) => ({ ...p, lookingFor: e.target.value }))}
                placeholder="Comma-separated roles (e.g. Frontend Dev, ML Engineer, UI Designer)"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tech Stack
              </label>
              <input
                type="text"
                value={projectForm.techStack}
                onChange={(e) => setProjectForm((p) => ({ ...p, techStack: e.target.value }))}
                placeholder="Comma-separated technologies (e.g. React, Python, PostgreSQL)"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hackathon / Goal Timeline <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                required
                value={projectForm.timeline}
                onChange={(e) => setProjectForm((p) => ({ ...p, timeline: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                No. of Team Members <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                required
                min={1}
                max={30}
                value={projectForm.maxMembers}
                onChange={(e) => setProjectForm((p) => ({ ...p, maxMembers: e.target.value }))}
                placeholder="Maximum team size"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Description <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={projectForm.description}
                onChange={(e) => setProjectForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Describe what you are building, key problem solved, and expected deliverables..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => {
                setShowProjectForm(false);
                setEditingProjectId(null);
              }}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {editingProjectId ? 'Save Project Updates' : 'Create Project'}
            </button>
          </div>
        </form>
      )}

      {/* REGISTERED STUDENTS VIEW (Requirement D) */}
      {activeSubTab === 'students' ? (
        filteredRegisteredStudents.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <GraduationCap className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-900">
              {visibleRegisteredStudents.length === 0
                ? 'No registered students recorded yet'
                : 'No students match your filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Students registered across colleges will appear here with their email and skills
              portfolio.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRegisteredStudents.map((stu) => {
              const isMe = stu.studentKey === currentStudentKey;
              const joinedFromEvents = events.filter((ev) =>
                Array.isArray(ev.registeredByKeys)
                  ? ev.registeredByKeys.includes(stu.studentKey)
                  : isMe && Boolean(ev.registered)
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
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-base font-bold text-slate-950 truncate">
                            {stu.name || 'Student'}
                          </h3>
                          {isMe && (
                            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                              You
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 truncate">
                          {[stu.college, stu.branch, stu.semester, stu.section ? `Sec ${stu.section}` : '']
                            .filter(Boolean)
                            .join(' · ') || 'Campus Student'}
                        </p>
                      </div>
                      {stu.rollNo && (
                        <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                          {stu.rollNo}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                      <span className="text-xs font-medium text-slate-800 truncate">
                        {stu.email || 'Email not provided'}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-800">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                        Events Joined
                      </span>
                      <span className="font-display text-sm font-bold text-slate-800 tabular-nums">
                        {eventsJoinedCount}
                      </span>
                    </div>

                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          <Sparkles className="h-3 w-3 text-blue-600" />
                          Skills Portfolio ({stu.skills.length})
                        </span>
                      </div>

                      {stu.skills.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-2.5 text-xs text-slate-400">
                          No skills added yet in Profiles &amp; Goals.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {stu.skills.map((skill) => (
                            <span
                              key={skill.name}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
                            >
                              <span>{skill.name}</span>
                              <span className="text-[10px] text-slate-400">· {skill.level}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {stu.bio && (
                    <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500 line-clamp-2">
                      {stu.bio}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : /* PROJECTS LIST VIEW (Requirements A, B, C) */
      filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <FolderKanban className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-900">
            {projects.length === 0
              ? 'No projects created yet'
              : activeSubTab === 'mine'
              ? 'No projects or join requests under your account yet'
              : 'No matching projects found'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Create a project to recruit teammates across campuses or browse active teams to request
            to join.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredProjects.map((proj) => {
            const owner = isOwnerOf(proj);
            const member = isMemberOf(proj);
            const myReq = getMyRequestFor(proj);
            const isFull = proj.members.length >= proj.maxMembers;
            const pendingRequests = proj.joinRequests.filter((r) => r.status === 'Pending');
            const isExpanded = Boolean(expandedRequestsFor[proj.id]);

            return (
              <div
                key={proj.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                        {proj.domain}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${
                          proj.status === 'Completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {proj.status === 'Completed' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {proj.status}
                      </span>
                      {owner && (
                        <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                          Creator
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-slate-600 tabular-nums">
                      {proj.members.length} / {proj.maxMembers} members
                    </span>
                  </div>

                  {/* Title & Description */}
                  <h3 className="mt-3 font-display text-base font-bold text-slate-950">
                    {proj.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {proj.description}
                  </p>

                  {/* Timeline & Metadata */}
                  <div className="mt-4 space-y-2 rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs">
                    <div className="flex items-center gap-2 text-slate-700">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>
                        <span className="font-semibold">Hackathon / Timeline:</span>{' '}
                        {proj.timeline || 'Flexible'}
                      </span>
                    </div>
                    <p className="text-slate-700">
                      <span className="font-semibold">Looking for Roles:</span>{' '}
                      {proj.lookingFor.length > 0 ? proj.lookingFor.join(', ') : 'Open Collaborators'}
                    </p>
                    <p className="text-slate-700">
                      <span className="font-semibold">Tech Stack:</span>{' '}
                      {proj.techStack.length > 0 ? proj.techStack.join(' · ') : 'Flexible'}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-slate-500">
                      <span>
                        Lead: <strong className="text-slate-800">{proj.lead}</strong> ({proj.college})
                      </span>
                      {proj.ownerEmail && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Mail className="h-3 w-3 text-slate-400" />
                          {proj.ownerEmail}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Team Members Roster */}
                  {proj.members.length > 0 && (
                    <div className="mt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                        Team Members ({proj.members.length}/{proj.maxMembers})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {proj.members.map((m) => (
                          <span
                            key={m.memberKey + m.joinedAt}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700"
                            title={m.email || m.college}
                          >
                            <UserCheck className="h-3 w-3 text-emerald-600" />
                            {m.name}
                            <span className="text-slate-400">· {m.role}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Non-owner Request Status Banner */}
                  {!owner && myReq && (
                    <div
                      className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                        myReq.status === 'Accepted'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : myReq.status === 'Rejected'
                          ? 'border-rose-200 bg-rose-50 text-rose-800'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      <p className="font-semibold">
                        Your Join Request Status: {myReq.status}
                      </p>
                      <p className="mt-0.5 text-[11px] opacity-90">
                        Submitted skills: {myReq.relevantSkills}
                      </p>
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="mt-4 border-t border-slate-100 pt-3.5">
                  {owner ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleRequestsPanel(proj.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                            pendingRequests.length > 0
                              ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Inbox className="h-3.5 w-3.5" />
                          Join Requests ({pendingRequests.length} Pending / {proj.joinRequests.length})
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(proj)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Update Project
                          </button>

                          {proj.status !== 'Completed' && (
                            <button
                              type="button"
                              onClick={() => markProjectCompleted(proj.id, currentStudentKey)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark as Completed
                            </button>
                          )}

                          {confirmDeleteId === proj.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteProjectListing(proj.id, currentStudentKey);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(proj.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Owner Join Requests Drawer */}
                      {isExpanded && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-slate-900">
                              Incoming Join Requests ({proj.joinRequests.length})
                            </p>
                            <button
                              type="button"
                              onClick={() => toggleRequestsPanel(proj.id)}
                              className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                            >
                              Hide
                            </button>
                          </div>

                          {proj.joinRequests.length === 0 ? (
                            <p className="py-3 text-center text-xs text-slate-500">
                              No students have requested to join this project yet.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {proj.joinRequests.map((req) => (
                                <div
                                  key={req.id}
                                  className="rounded-lg border border-slate-200 bg-white p-3 space-y-2"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                      <p className="text-xs font-bold text-slate-950">
                                        {req.applicantName}{' '}
                                        <span className="font-normal text-slate-500">
                                          ({req.applicantCollege})
                                        </span>
                                      </p>
                                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-blue-700">
                                        <Mail className="h-3 w-3 shrink-0" />
                                        {req.applicantEmail || 'Email not provided'}
                                      </p>
                                    </div>
                                    <span
                                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                        req.status === 'Accepted'
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : req.status === 'Rejected'
                                          ? 'bg-rose-50 text-rose-700'
                                          : 'bg-amber-50 text-amber-700'
                                      }`}
                                    >
                                      {req.status}
                                    </span>
                                  </div>

                                  <div className="space-y-1 text-xs text-slate-600">
                                    <p>
                                      <span className="font-semibold text-slate-800">
                                        Introduction:
                                      </span>{' '}
                                      {req.message}
                                    </p>
                                    <p>
                                      <span className="font-semibold text-slate-800">
                                        Relevant Skills:
                                      </span>{' '}
                                      {req.relevantSkills}
                                    </p>
                                    <p>
                                      <span className="font-semibold text-slate-800">
                                        Why they want to join:
                                      </span>{' '}
                                      {req.reason}
                                    </p>
                                  </div>

                                  {req.status === 'Pending' && (
                                    <div className="flex items-center justify-end gap-2 pt-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          reviewProjectJoinRequest(
                                            proj.id,
                                            req.id,
                                            'Rejected',
                                            currentStudentKey
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                      >
                                        <XCircle className="h-3.5 w-3.5" />
                                        Reject
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          reviewProjectJoinRequest(
                                            proj.id,
                                            req.id,
                                            'Accepted',
                                            currentStudentKey
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                                      >
                                        <Check className="h-3.5 w-3.5" />
                                        Accept
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Non-owner Join Action */
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] text-slate-400">
                        Posted {proj.createdAt}
                      </span>

                      {member ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Team Member
                        </span>
                      ) : myReq?.status === 'Pending' ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800">
                          <Clock className="h-3.5 w-3.5" />
                          Request Pending
                        </span>
                      ) : proj.status === 'Completed' ? (
                        <span className="rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-600">
                          Project Completed
                        </span>
                      ) : isFull ? (
                        <span className="rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-600">
                          Team Full
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openJoinModal(proj)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Request to Join
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* JOIN REQUEST MODAL (Requirement C) */}
      {joiningProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="join-project-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2
                  id="join-project-modal-title"
                  className="font-display text-base font-bold text-slate-950"
                >
                  Request to Join: {joiningProject.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Lead: {joiningProject.lead} · {joiningProject.domain} ·{' '}
                  {joiningProject.members.length}/{joiningProject.maxMembers} members
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJoiningProject(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-xs text-slate-700">
              Submitting as <strong className="text-slate-950">{currentName}</strong>{' '}
              <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
                (<Mail className="h-3 w-3" />
                {currentEmail || 'Add email in Profile & Goals'})
              </span>
              . Your email will be visible to the project owner.
            </div>

            <form onSubmit={handleSubmitJoinRequest} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Message / Introduction <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={joinForm.message}
                  onChange={(e) => setJoinForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Introduce yourself, your academic background, and experience..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Relevant Skills <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={joinForm.relevantSkills}
                  onChange={(e) => setJoinForm((p) => ({ ...p, relevantSkills: e.target.value }))}
                  placeholder="e.g. React, TypeScript, Node.js, UI Design"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Why do you want to join? <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={joinForm.reason}
                  onChange={(e) => setJoinForm((p) => ({ ...p, reason: e.target.value }))}
                  placeholder="Explain which role you'd like to take on and how you can contribute..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setJoiningProject(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Send className="h-3.5 w-3.5" />
                  Submit Join Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
