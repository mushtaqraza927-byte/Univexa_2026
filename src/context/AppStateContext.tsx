import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  INITIAL_ACTIVITY_LOGS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_AUTHORIZED_STAFF,
  INITIAL_AUTHORIZED_STUDENTS,
  INITIAL_CLASS_STUDENTS,
  INITIAL_COLLEGE_PROFILE,
  INITIAL_COMMUNITIES,
  INITIAL_COMMUNITY_POSTS,
  INITIAL_EVENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PENDING_COLLEGES,
  INITIAL_PLACEMENTS,
  INITIAL_PLATFORM_SETTINGS,
  INITIAL_PLATFORM_USERS,
  INITIAL_PROJECTS,
  INITIAL_REGISTERED_STUDENTS,
  INITIAL_REPORTED_ITEMS,
  INITIAL_STAFF_PROFILE,
  INITIAL_STUDENT_PROFILE,
  INITIAL_STUDY_MATERIALS,
  INITIAL_SUSPICIOUS_OPPORTUNITIES,
} from '../data/seedData';
import {
  ActivityLogEntry,
  AppPage,
  AuthorizedStaff,
  AuthorizedStudent,
  ClassStudentRecord,
  CollegeAnnouncement,
  CollegeProfile,
  CommunityGroup,
  CommunityJoinRequest,
  CommunityPost,
  EventHackathon,
  NotificationItem,
  PendingCollege,
  PlacementOpportunity,
  PlatformSettings,
  PlatformUserRecord,
  ProjectJoinRequest,
  ProjectListing,
  RegisteredStudentRecord,
  ReportedItem,
  StaffProfile,
  StudentProfile,
  StudyMaterial,
  SuspiciousOpportunity,
  UserRole,
} from '../types/univexa';
import { supabase } from '../lib/supabase';

export const getStudentIdentityKey = (profile: {
  email?: string;
  rollNo?: string;
  name?: string;
}): string => {
  const email = profile.email?.trim().toLowerCase();
  if (email) return `student:${email}`;
  const rollNo = profile.rollNo?.trim().toLowerCase();
  if (rollNo) return `student:${rollNo}`;
  const name = profile.name?.trim().toLowerCase();
  if (name) return `student:${name}`;
  return 'student:anonymous';
};

export const normalizeCollegeName = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/['’.]/g, '')
    .replace(/\s*&\s*/g, ' and ')
    .replace(/[,_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const normalizeSafeExternalUrl = (raw?: string): string => {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const schemeMatch = /^([a-zA-Z][a-zA-Z\d+\-.]*):/.exec(trimmed);
  if (schemeMatch && !/^https?$/i.test(schemeMatch[1])) {
    return '';
  }
  const candidate = schemeMatch ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (!parsed.hostname || (parsed.hostname !== 'localhost' && !parsed.hostname.includes('.'))) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
};

const upsertRegisteredStudent = (
  list: RegisteredStudentRecord[],
  profile: StudentProfile,
  previousKey?: string,
  preserveMissingFields = true
): RegisteredStudentRecord[] => {
  const cleanEmail = profile.email.trim();
  const cleanName = profile.name.trim();
  const cleanRoll = profile.rollNo.trim();
  if (
    !cleanEmail &&
    !cleanName &&
    !cleanRoll &&
    !profile.college.trim() &&
    !profile.section.trim() &&
    profile.skills.length === 0
  ) {
    return list;
  }
  const studentKey = getStudentIdentityKey(profile);
  const matchIndex = list.findIndex(
    (item) =>
      item.studentKey === studentKey ||
      (previousKey && item.studentKey === previousKey) ||
      (cleanEmail && item.email.trim().toLowerCase() === cleanEmail.toLowerCase()) ||
      (cleanRoll &&
        item.rollNo.trim().toLowerCase() === cleanRoll.toLowerCase() &&
        (!item.email.trim() || !cleanEmail))
  );

  const existing = matchIndex >= 0 ? list[matchIndex] : null;
  const pickField = (incoming: string, fallback: string) => {
    const trimmed = incoming.trim();
    if (trimmed) return trimmed;
    return preserveMissingFields ? fallback : '';
  };

  const nextRecord: RegisteredStudentRecord = {
    id: existing ? existing.id : `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    studentKey,
    name: cleanName || (existing ? existing.name : 'Student'),
    email: pickField(profile.email, existing ? existing.email : ''),
    rollNo: pickField(profile.rollNo, existing ? existing.rollNo : ''),
    college: pickField(profile.college, existing ? existing.college : ''),
    branch: pickField(profile.branch, existing ? existing.branch : ''),
    semester: pickField(profile.semester, existing ? existing.semester : ''),
    section: pickField(profile.section, existing ? existing.section : ''),
    cgpa: pickField(profile.cgpa, existing ? existing.cgpa : ''),
    bio: pickField(profile.bio, existing ? existing.bio : ''),
    skills: Array.isArray(profile.skills) ? profile.skills : [],
    eventsJoinedCount: existing ? (existing.eventsJoinedCount ?? 0) : 0,
    registeredAt: existing
      ? existing.registeredAt
      : new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
  };

  if (matchIndex >= 0) {
    return list.map((item, idx) => (idx === matchIndex ? nextRecord : item));
  }
  return [nextRecord, ...list];
};

const syncStudentEventCounts = (
  students: RegisteredStudentRecord[],
  events: EventHackathon[]
): RegisteredStudentRecord[] => {
  if (events.length === 0) return students;
  return students.map((stu) => ({
    ...stu,
    eventsJoinedCount: events.filter((ev) =>
      Array.isArray(ev.registeredByKeys) ? ev.registeredByKeys.includes(stu.studentKey) : false
    ).length,
  }));
};

interface PersistedState {
  studentProfile: StudentProfile;
  registeredStudents: RegisteredStudentRecord[];
  staffProfile: StaffProfile;
  studyMaterials: StudyMaterial[];
  communityPosts: CommunityPost[];
  communities: CommunityGroup[];
  projects: ProjectListing[];
  events: EventHackathon[];
  placements: PlacementOpportunity[];
  collegeProfile: CollegeProfile;
  authorizedStaff: AuthorizedStaff[];
  authorizedStudents: AuthorizedStudent[];
  announcements: CollegeAnnouncement[];
  classStudents: ClassStudentRecord[];
  pendingColleges: PendingCollege[];
  platformUsers: PlatformUserRecord[];
  reportedItems: ReportedItem[];
  suspiciousOpportunities: SuspiciousOpportunity[];
  platformSettings: PlatformSettings;
  notifications: NotificationItem[];
  activityLogs: ActivityLogEntry[];
  activeUserEmail?: string;
}

const LEGACY_STORAGE_KEY = 'univexa_frontend_state_v1';
const STORAGE_KEY = 'univexa_frontend_state_v2';

const getInitialPersistedState = (): PersistedState => {
  const defaults: PersistedState = {
    studentProfile: INITIAL_STUDENT_PROFILE,
    registeredStudents: INITIAL_REGISTERED_STUDENTS,
    staffProfile: INITIAL_STAFF_PROFILE,
    studyMaterials: INITIAL_STUDY_MATERIALS,
    communityPosts: INITIAL_COMMUNITY_POSTS,
    communities: INITIAL_COMMUNITIES,
    projects: INITIAL_PROJECTS,
    events: INITIAL_EVENTS,
    placements: INITIAL_PLACEMENTS,
    collegeProfile: INITIAL_COLLEGE_PROFILE,
    authorizedStaff: INITIAL_AUTHORIZED_STAFF,
    authorizedStudents: INITIAL_AUTHORIZED_STUDENTS,
    announcements: INITIAL_ANNOUNCEMENTS,
    classStudents: INITIAL_CLASS_STUDENTS,
    pendingColleges: INITIAL_PENDING_COLLEGES,
    platformUsers: INITIAL_PLATFORM_USERS,
    reportedItems: INITIAL_REPORTED_ITEMS,
    suspiciousOpportunities: INITIAL_SUSPICIOUS_OPPORTUNITIES,
    platformSettings: INITIAL_PLATFORM_SETTINGS,
    notifications: INITIAL_NOTIFICATIONS,
    activityLogs: INITIAL_ACTIVITY_LOGS,
    activeUserEmail: '',
  };
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const normalizedStudentProfile: StudentProfile = {
        ...INITIAL_STUDENT_PROFILE,
        ...(parsed.studentProfile || {}),
        skills: Array.isArray(parsed.studentProfile?.skills) ? parsed.studentProfile.skills : [],
        goals: Array.isArray(parsed.studentProfile?.goals) ? parsed.studentProfile.goals : [],
      };
      let normalizedRegisteredStudents: RegisteredStudentRecord[] = Array.isArray(
        parsed.registeredStudents
      )
        ? parsed.registeredStudents.map((s) => ({
            ...s,
            studentKey: s.studentKey || getStudentIdentityKey(s),
            name: s.name ?? 'Student',
            email: s.email ?? '',
            rollNo: s.rollNo ?? '',
            college: s.college ?? '',
            branch: s.branch ?? '',
            semester: s.semester ?? '',
            section: s.section ?? '',
            cgpa: s.cgpa ?? '',
            bio: s.bio ?? '',
            skills: Array.isArray(s.skills) ? s.skills : [],
            registeredAt: s.registeredAt ?? 'Registered',
          }))
        : defaults.registeredStudents;

      const activeStudentKey = getStudentIdentityKey(normalizedStudentProfile);
      const normalizedEvents: EventHackathon[] = Array.isArray(parsed.events)
        ? parsed.events.map((ev) => {
            const registeredByKeys = Array.isArray(ev.registeredByKeys)
              ? ev.registeredByKeys
              : ev.registered && activeStudentKey !== 'student:anonymous'
              ? [activeStudentKey]
              : [];
            return {
              ...ev,
              formLink: normalizeSafeExternalUrl(ev.formLink) || undefined,
              registeredByKeys,
              registered: registeredByKeys.includes(activeStudentKey),
            };
          })
        : defaults.events;

      normalizedRegisteredStudents = syncStudentEventCounts(
        upsertRegisteredStudent(normalizedRegisteredStudents, normalizedStudentProfile),
        normalizedEvents
      );

      const savedCollegeName = (parsed.collegeProfile?.name || '').trim();
      const normalizedAnnouncements: CollegeAnnouncement[] = Array.isArray(parsed.announcements)
        ? parsed.announcements.map((an) => {
            const rawAnnCollege = (
              an.college ||
              an.author?.replace(/\s+Office$/i, '') ||
              ''
            ).trim();
            const isPlaceholder =
              !rawAnnCollege || normalizeCollegeName(rawAnnCollege) === 'college portal';
            const resolvedCollege = isPlaceholder && savedCollegeName ? savedCollegeName : rawAnnCollege;
            return {
              ...an,
              college: resolvedCollege || undefined,
              author:
                isPlaceholder && savedCollegeName
                  ? `${savedCollegeName} Office`
                  : an.author,
            };
          })
        : defaults.announcements;

      return {
        ...defaults,
        ...parsed,
        studentProfile: normalizedStudentProfile,
        registeredStudents: normalizedRegisteredStudents,
        events: normalizedEvents,
        announcements: normalizedAnnouncements,
        staffProfile: {
          ...INITIAL_STAFF_PROFILE,
          ...(parsed.staffProfile || {}),
        },
        collegeProfile: {
          ...INITIAL_COLLEGE_PROFILE,
          ...(parsed.collegeProfile || {}),
        },
        authorizedStaff: Array.isArray(parsed.authorizedStaff)
          ? parsed.authorizedStaff
          : defaults.authorizedStaff,
        authorizedStudents: Array.isArray(parsed.authorizedStudents)
          ? parsed.authorizedStudents
          : defaults.authorizedStudents,
        pendingColleges: Array.isArray(parsed.pendingColleges)
          ? parsed.pendingColleges
          : defaults.pendingColleges,
        platformSettings: {
          ...INITIAL_PLATFORM_SETTINGS,
          ...(parsed.platformSettings || {}),
        },
        communityPosts: Array.isArray(parsed.communityPosts)
          ? parsed.communityPosts.map((p) => ({
              ...p,
              author: p.author ?? 'Member',
              authorEmail: p.authorEmail ?? '',
              college: p.college ?? '',
              content: p.content ?? '',
              tags: Array.isArray(p.tags) ? p.tags : [],
              comments: Array.isArray(p.comments) ? p.comments : [],
              likes: typeof p.likes === 'number' ? p.likes : 0,
            }))
          : defaults.communityPosts,
        communities: Array.isArray(parsed.communities)
          ? parsed.communities.map((g) => {
              const fallbackKey =
                g.joined && activeStudentKey !== 'student:anonymous' ? [activeStudentKey] : [];
              const memberKeys = Array.isArray(g.memberKeys)
                ? g.memberKeys
                : g.ownerKey && g.joined
                ? Array.from(new Set([g.ownerKey, ...fallbackKey]))
                : fallbackKey;
              return {
                ...g,
                memberKeys,
                joinRequests: Array.isArray(g.joinRequests) ? g.joinRequests : [],
                joined:
                  memberKeys.includes(activeStudentKey) ||
                  (Boolean(g.ownerKey) && g.ownerKey === activeStudentKey),
              };
            })
          : defaults.communities,
        projects: Array.isArray(parsed.projects)
          ? parsed.projects.map((pr) => {
              const members = Array.isArray(pr.members) ? pr.members : [];
              const maxMembers =
                typeof pr.maxMembers === 'number' && pr.maxMembers > 0 ? pr.maxMembers : 4;
              return {
                ...pr,
                title: pr.title ?? 'Untitled Project',
                lead: pr.lead ?? 'Student',
                ownerKey: pr.ownerKey ?? '',
                ownerEmail: pr.ownerEmail ?? '',
                college: pr.college ?? '',
                domain: pr.domain ?? 'General',
                lookingFor: Array.isArray(pr.lookingFor) ? pr.lookingFor : [],
                techStack: Array.isArray(pr.techStack) ? pr.techStack : [],
                timeline: pr.timeline ?? '',
                maxMembers,
                teamSize: pr.teamSize ?? `${members.length || 1} / ${maxMembers} members`,
                description: pr.description ?? '',
                status: pr.status === 'Completed' ? 'Completed' : 'Active',
                members,
                joinRequests: Array.isArray(pr.joinRequests) ? pr.joinRequests : [],
                createdAt: pr.createdAt ?? 'Recently',
              };
            })
          : defaults.projects,
        studyMaterials: Array.isArray(parsed.studyMaterials)
          ? parsed.studyMaterials
          : defaults.studyMaterials,
        suspiciousOpportunities: Array.isArray(parsed.suspiciousOpportunities)
          ? parsed.suspiciousOpportunities
          : defaults.suspiciousOpportunities,
        notifications: Array.isArray(parsed.notifications)
          ? parsed.notifications
          : defaults.notifications,
      };
    }
  } catch {
    // Fallback to clean empty state when storage is unavailable
  }
  return defaults;
};

interface ToastMessage {
  id: string;
  text: string;
}

interface NavSnapshot {
  page: AppPage;
  activeRole: UserRole | null;
  selectedAuthRole: UserRole;
  activeDashboardTab: string;
}

interface AppContextValue extends PersistedState {
  page: AppPage;
  activeRole: UserRole | null;
  selectedAuthRole: UserRole;
  activeDashboardTab: string;
  canGoBack: boolean;
  toasts: ToastMessage[];
  navigateTo: (page: AppPage, options?: { role?: UserRole; tab?: string }) => void;
  goBack: () => void;
  setSelectedAuthRole: (role: UserRole) => void;
  setActiveDashboardTab: (tab: string) => void;
  loginAsRole: (
    role: UserRole,
    customName?: string,
    customEmail?: string,
    customCollege?: string,
    customUsn?: string
  ) => void;
  logout: () => void;
  notify: (text: string) => void;
  dismissToast: (id: string) => void;
  clearWorkspaceData: () => void;

  // Student & Community actions
  updateStudentProfile: (updates: Partial<StudentProfile>) => void;
  toggleBookmarkMaterial: (id: string) => void;
  downloadMaterial: (id: string) => void;
  addStudyMaterial: (material: Omit<StudyMaterial, 'id' | 'downloads' | 'uploadedAt'>) => void;
  deleteStudyMaterial: (id: string, requesterKey: string) => boolean;
  approveStudyMaterial: (id: string) => void;
  createCommunityPost: (post: {
    author: string;
    authorEmail: string;
    college: string;
    category: CommunityPost['category'];
    communityId?: string;
    communityName?: string;
    content: string;
    tags: string[];
    imageUrl?: string;
  }) => void;
  toggleLikePost: (id: string) => void;
  shareCommunityPost: (id: string) => void;
  addCommentToPost: (
    postId: string,
    author: string,
    college: string,
    text: string,
    authorEmail?: string
  ) => void;
  createCommunityGroup: (
    group: Omit<CommunityGroup, 'id' | 'membersCount' | 'joined'> & { joined?: boolean }
  ) => void;
  deleteCommunityGroup: (id: string, requesterKey: string, requesterEmail?: string) => boolean;
  toggleJoinCommunity: (id: string, userKey?: string) => void;
  submitCommunityJoinRequest: (
    communityId: string,
    applicant: {
      applicantKey: string;
      applicantName: string;
      applicantEmail: string;
      applicantCollege: string;
    }
  ) => boolean;
  reviewCommunityJoinRequest: (
    communityId: string,
    requestId: string,
    decision: 'Accepted' | 'Rejected',
    requesterKey: string,
    requesterEmail?: string
  ) => boolean;
  toggleJoinProject: (id: string) => void;
  addProjectListing: (project: {
    title: string;
    lead: string;
    ownerKey: string;
    ownerEmail: string;
    college: string;
    domain: string;
    lookingFor: string[];
    techStack: string[];
    timeline: string;
    maxMembers: number;
    description: string;
  }) => void;
  updateProjectListing: (
    id: string,
    updates: {
      title: string;
      domain: string;
      lookingFor: string[];
      techStack: string[];
      description: string;
      timeline: string;
      maxMembers: number;
    },
    requesterKey: string
  ) => boolean;
  deleteProjectListing: (id: string, requesterKey: string) => boolean;
  markProjectCompleted: (id: string, requesterKey: string) => boolean;
  submitProjectJoinRequest: (
    projectId: string,
    request: {
      applicantKey: string;
      applicantName: string;
      applicantEmail: string;
      applicantCollege: string;
      message: string;
      relevantSkills: string;
      reason: string;
    }
  ) => boolean;
  reviewProjectJoinRequest: (
    projectId: string,
    requestId: string,
    decision: 'Accepted' | 'Rejected',
    requesterKey: string
  ) => boolean;
  toggleRegisterEvent: (id: string) => void;
  addPlacementOpportunity: (opp: Omit<PlacementOpportunity, 'id' | 'applied'>) => void;
  applyPlacement: (id: string) => void;

  // College & Staff actions
  updateCollegeProfile: (updates: Partial<CollegeProfile>) => void;
  updateStaffProfile: (updates: Partial<StaffProfile>) => void;
  addAuthorizedStaff: (staff: Omit<AuthorizedStaff, 'id' | 'status'>) => void;
  importAuthorizedStaff: (
    staffList: Array<Omit<AuthorizedStaff, 'id' | 'status'> & { status?: AuthorizedStaff['status'] }>
  ) => void;
  toggleStaffStatus: (id: string) => void;
  addAuthorizedStudent: (student: Omit<AuthorizedStudent, 'id' | 'status'>) => void;
  importAuthorizedStudents: (
    studentList: Array<Omit<AuthorizedStudent, 'id' | 'status'> & { status?: AuthorizedStudent['status'] }>
  ) => void;
  toggleStudentStatus: (id: string) => void;
  addAnnouncement: (ann: Omit<CollegeAnnouncement, 'id' | 'date'>) => void;
  addEventHackathon: (
    ev: Omit<EventHackathon, 'id' | 'registrations'> & { registrations?: number }
  ) => void;
  updateEventHackathon: (
    id: string,
    updates: Partial<Omit<EventHackathon, 'id' | 'registered' | 'registeredByKeys'>>
  ) => void;
  addClassStudent: (student: Omit<ClassStudentRecord, 'id'>) => void;
  updateStudentMentorNote: (studentId: string, note: string) => void;

  // Admin actions
  addAuthorizedCollege: (college: Omit<PendingCollege, 'id' | 'appliedOn' | 'status'>) => void;
  importAuthorizedColleges: (
    collegeList: Array<
      Omit<PendingCollege, 'id' | 'appliedOn' | 'status'> & {
        appliedOn?: string;
        status?: PendingCollege['status'];
      }
    >
  ) => void;
  toggleCollegeStatus: (id: string) => void;
  reviewPendingCollege: (id: string, status: 'Approved' | 'Rejected' | 'Suspended') => void;
  updateUserRoleOrStatus: (
    id: string,
    updates: Partial<Pick<PlatformUserRecord, 'role' | 'status'>>
  ) => void;
  moderateReportedItem: (id: string, status: 'Dismissed' | 'Removed') => void;
  reportSuspiciousOpportunity: (report: {
    title: string;
    source: string;
    flagReason: string;
    externalUrl?: string;
    riskLevel: 'High' | 'Medium';
    reportedBy?: string;
  }) => void;
  reviewSuspiciousOpportunity: (id: string, status: 'Verified Safe' | 'Taken Down') => void;
  updatePlatformSettings: (updates: Partial<PlatformSettings>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
}

const AppStateContext = createContext<AppContextValue | null>(null);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(getInitialPersistedState);
  const [page, setPage] = useState<AppPage>('home');
  const [activeRole, setActiveRole] = useState<UserRole | null>(null);
  const [selectedAuthRole, setSelectedAuthRole] = useState<UserRole>('student');
  const [activeDashboardTab, setActiveDashboardTabState] = useState<string>('overview');
  const [pendingAuthTarget, setPendingAuthTarget] = useState<{ role: UserRole; tab: string } | null>(
    null
  );
  const [navHistory, setNavHistory] = useState<NavSnapshot[]>([]);
  const navHistoryRef = useRef<NavSnapshot[]>([]);
  const currentNavRef = useRef<NavSnapshot>({
    page: 'home',
    activeRole: null,
    selectedAuthRole: 'student',
    activeDashboardTab: 'overview',
  });
  currentNavRef.current = { page, activeRole, selectedAuthRole, activeDashboardTab };
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Fallback: strip large inline file payloads if localStorage quota is exceeded
      try {
        const compactState: PersistedState = {
          ...state,
          studyMaterials: state.studyMaterials.map(({ fileDataUrl: _omit, ...rest }) => rest),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(compactState));
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [state]);

  const notify = (text: string) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const appendActivity = (prev: PersistedState, event: string): ActivityLogEntry[] => [
    { id: `act-${Date.now()}`, event, time: 'Just now' },
    ...prev.activityLogs.slice(0, 19),
  ];

  const pushNotification = (
    prev: PersistedState,
    title: string,
    detail: string
  ): NotificationItem[] => [
    {
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      detail,
      time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      read: false,
    },
    ...prev.notifications.slice(0, 24),
  ];

  const applyNavSnapshot = (snap: NavSnapshot) => {
    setPage(snap.page);
    setActiveRole(snap.activeRole);
    setSelectedAuthRole(snap.selectedAuthRole);
    setActiveDashboardTabState(snap.activeDashboardTab);
    setPendingAuthTarget(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const handlePopState = () => {
      if (navHistoryRef.current.length > 0) {
        const previous = navHistoryRef.current[navHistoryRef.current.length - 1];
        const next = navHistoryRef.current.slice(0, -1);
        navHistoryRef.current = next;
        setNavHistory(next);
        applyNavSnapshot(previous);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const pushNavHistory = (snap: NavSnapshot) => {
    const next = [...navHistoryRef.current.slice(-49), snap];
    navHistoryRef.current = next;
    setNavHistory(next);
    if (typeof window !== 'undefined' && window.history?.pushState) {
      try {
        window.history.pushState({ univexaNav: true }, '');
      } catch {
        // Ignore restricted history API in sandbox contexts
      }
    }
  };

  const goBack = () => {
    if (navHistoryRef.current.length === 0) return;
    const previous = navHistoryRef.current[navHistoryRef.current.length - 1];
    const next = navHistoryRef.current.slice(0, -1);
    navHistoryRef.current = next;
    setNavHistory(next);
    applyNavSnapshot(previous);
  };

  const setActiveDashboardTab = (nextTab: string) => {
    const current = currentNavRef.current;
    if (nextTab === current.activeDashboardTab) return;
    pushNavHistory(current);
    setActiveDashboardTabState(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateTo = (nextPage: AppPage, options?: { role?: UserRole; tab?: string }) => {
    const current = currentNavRef.current;
    const resolvedRole = options?.role ?? current.selectedAuthRole;
    const resolvedTab = options?.tab ?? current.activeDashboardTab;

    if (
      nextPage !== current.page ||
      resolvedRole !== current.selectedAuthRole ||
      resolvedTab !== current.activeDashboardTab
    ) {
      pushNavHistory(current);
    }

    if (options?.role) {
      setSelectedAuthRole(options.role);
    }
    if (options?.tab) {
      setActiveDashboardTabState(options.tab);
      if (
        (nextPage === 'login' || nextPage === 'register' || nextPage === 'login-select') &&
        options.role
      ) {
        setPendingAuthTarget({ role: options.role, tab: options.tab });
      } else {
        setPendingAuthTarget(null);
      }
    } else if (
      nextPage === 'home' ||
      nextPage === 'login' ||
      nextPage === 'register' ||
      nextPage === 'login-select'
    ) {
      setPendingAuthTarget(null);
    }
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loginAsRole = (
    role: UserRole,
    customName?: string,
    customEmail?: string,
    customCollege?: string,
    customUsn?: string
  ) => {
    pushNavHistory(currentNavRef.current);
    setActiveRole(role);
    setSelectedAuthRole(role);
    const targetTab =
      pendingAuthTarget && pendingAuthTarget.role === role ? pendingAuthTarget.tab : 'overview';
    setActiveDashboardTabState(targetTab);
    setPendingAuthTarget(null);

    const cleanName = customName?.trim() || '';
    const cleanEmail = customEmail?.trim() || '';
    const cleanCollege = customCollege?.trim() || '';
    const cleanUsn = customUsn?.trim() || '';

    setState((prev) => {
      const next: PersistedState = {
        ...prev,
        activeUserEmail: cleanEmail || prev.activeUserEmail || '',
      };
      if (role === 'student') {
        const syncedStudents = upsertRegisteredStudent(
          prev.registeredStudents,
          prev.studentProfile
        );

        const existingStudent = syncedStudents.find(
          (stu) =>
            (cleanEmail && stu.email.trim().toLowerCase() === cleanEmail.toLowerCase()) ||
            (cleanUsn &&
              stu.rollNo.trim().toLowerCase() === cleanUsn.toLowerCase() &&
              (!cleanEmail || !stu.email.trim()))
        );

        const isDifferentEmail =
          Boolean(cleanEmail) &&
          Boolean(prev.studentProfile.email.trim()) &&
          cleanEmail.toLowerCase() !== prev.studentProfile.email.trim().toLowerCase();

        const isDifferentUsn =
          !cleanEmail &&
          Boolean(cleanUsn) &&
          Boolean(prev.studentProfile.rollNo.trim()) &&
          cleanUsn.toLowerCase() !== prev.studentProfile.rollNo.trim().toLowerCase();

        if (existingStudent) {
          const isSameActiveProfile =
            existingStudent.studentKey === getStudentIdentityKey(prev.studentProfile);
          next.studentProfile = {
            ...INITIAL_STUDENT_PROFILE,
            name: cleanName || existingStudent.name,
            email: cleanEmail || existingStudent.email,
            college: cleanCollege || existingStudent.college,
            rollNo: cleanUsn || existingStudent.rollNo,
            branch: existingStudent.branch,
            semester: existingStudent.semester,
            section: existingStudent.section,
            cgpa: existingStudent.cgpa,
            bio: existingStudent.bio,
            skills: existingStudent.skills,
            goals: isSameActiveProfile ? prev.studentProfile.goals : [],
          };
        } else if (isDifferentEmail || isDifferentUsn) {
          next.studentProfile = {
            ...INITIAL_STUDENT_PROFILE,
            name: cleanName,
            email: cleanEmail,
            college: cleanCollege,
            rollNo: cleanUsn,
          };
        } else {
          next.studentProfile = {
            ...prev.studentProfile,
            name: cleanName || prev.studentProfile.name,
            email: cleanEmail || prev.studentProfile.email,
            college: cleanCollege || prev.studentProfile.college,
            rollNo: cleanUsn || prev.studentProfile.rollNo,
          };
        }

        const prevStudentKey = getStudentIdentityKey(prev.studentProfile);
        const nextStudentKey = getStudentIdentityKey(next.studentProfile);
        const updatedEvents = prev.events.map((ev) => {
          const keys = Array.isArray(ev.registeredByKeys)
            ? ev.registeredByKeys
            : ev.registered && prevStudentKey !== 'student:anonymous'
            ? [prevStudentKey]
            : [];
          return {
            ...ev,
            registeredByKeys: keys,
            registered: keys.includes(nextStudentKey),
          };
        });
        next.events = updatedEvents;
        next.registeredStudents = syncStudentEventCounts(
          upsertRegisteredStudent(syncedStudents, next.studentProfile, existingStudent?.studentKey),
          updatedEvents
        );
      } else if (role === 'staff') {
        const isDifferentStaff =
          Boolean(cleanEmail) &&
          Boolean(prev.staffProfile.email.trim()) &&
          cleanEmail.toLowerCase() !== prev.staffProfile.email.trim().toLowerCase();
        const authorizedMatch = cleanEmail
          ? prev.authorizedStaff.find(
              (s) =>
                s.email.trim().toLowerCase() === cleanEmail.toLowerCase() &&
                s.status === 'Active'
            )
          : undefined;
        const resolvedCollege =
          cleanCollege ||
          (authorizedMatch ? prev.collegeProfile.name.trim() : '') ||
          (isDifferentStaff ? '' : prev.staffProfile.college) ||
          (!cleanEmail ? prev.collegeProfile.name.trim() : '');

        next.staffProfile = isDifferentStaff
          ? {
              name: cleanName || authorizedMatch?.name || '',
              email: cleanEmail,
              department: authorizedMatch?.department || '',
              college: resolvedCollege,
            }
          : {
              ...prev.staffProfile,
              name: cleanName || prev.staffProfile.name || authorizedMatch?.name || '',
              email: cleanEmail || prev.staffProfile.email,
              department: prev.staffProfile.department || authorizedMatch?.department || '',
              college: resolvedCollege,
            };
      } else if (role === 'college') {
        const authorizedCollegeMatch = prev.pendingColleges.find(
          (c) =>
            c.status === 'Approved' &&
            ((cleanEmail &&
              (c.officialEmail.trim().toLowerCase() === cleanEmail.toLowerCase() ||
                c.aisheCode.trim().toLowerCase() === cleanEmail.toLowerCase())) ||
              (cleanCollege &&
                normalizeCollegeName(c.name) === normalizeCollegeName(cleanCollege)))
        );
        next.collegeProfile = {
          ...prev.collegeProfile,
          name: cleanCollege || cleanName || authorizedCollegeMatch?.name || prev.collegeProfile.name,
          code: authorizedCollegeMatch?.aisheCode || prev.collegeProfile.code,
          location: authorizedCollegeMatch?.location || prev.collegeProfile.location,
          placementEmail:
            cleanEmail || authorizedCollegeMatch?.officialEmail || prev.collegeProfile.placementEmail,
        };
      }

      const nextActorKey =
        role === 'student'
          ? getStudentIdentityKey(next.studentProfile)
          : role === 'staff'
          ? `staff:${(next.staffProfile.email || next.staffProfile.name || 'staff').trim().toLowerCase()}`
          : role === 'college'
          ? `college:${(next.collegeProfile.placementEmail || next.collegeProfile.name || 'college').trim().toLowerCase()}`
          : `admin:${(cleanEmail || 'admin').toLowerCase()}`;

      next.communities = prev.communities.map((g) => {
        const keys = Array.isArray(g.memberKeys) ? g.memberKeys : [];
        return {
          ...g,
          joined: keys.includes(nextActorKey),
        };
      });

      return next;
    });

    setPage('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const labels: Record<UserRole, string> = {
      student: 'Student Workspace',
      college: 'College Portal',
      staff: 'Staff Portal',
      admin: 'Admin Console',
    };
    notify(`Signed in to ${labels[role]}`);
  };

  const logout = () => {

    void supabase.auth.signOut();

    navHistoryRef.current = [];
    setNavHistory([]);

    setActiveRole(null);
    setPage('home');
    setActiveDashboardTabState('overview');
    setPendingAuthTarget(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('Logged out.');
  };
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user || cancelled) return;

      const { data: profile, error } = await supabase
        .from('profiles')
        .select('role, full_name, college, roll_no')
        .eq('id', user.id)
        .single();
      if (error || !profile || cancelled) return;

      loginAsRole(
        profile.role as UserRole,
        profile.full_name || undefined,
        user.email,
        profile.college || undefined,
        profile.role === 'student' ? profile.roll_no || undefined : undefined
      );
    };

    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);
  const clearWorkspaceData = () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    setState(getInitialPersistedState());
    notify('All saved workspace data cleared.');
  };

  const updateStudentProfile = (updates: Partial<StudentProfile>) => {
    setState((prev) => {
      const prevKey = getStudentIdentityKey(prev.studentProfile);
      const nextProfile: StudentProfile = { ...prev.studentProfile, ...updates };
      const nextKey = getStudentIdentityKey(nextProfile);
      const nextRegistered = upsertRegisteredStudent(
        prev.registeredStudents,
        nextProfile,
        prevKey,
        false
      );

      const nextProjects =
        prevKey !== nextKey
          ? prev.projects.map((pr) => ({
              ...pr,
              ownerKey: pr.ownerKey === prevKey ? nextKey : pr.ownerKey,
              ownerEmail:
                pr.ownerKey === prevKey ? nextProfile.email.trim() || pr.ownerEmail : pr.ownerEmail,
              lead: pr.ownerKey === prevKey ? nextProfile.name.trim() || pr.lead : pr.lead,
              members: pr.members.map((m) =>
                m.memberKey === prevKey
                  ? {
                      ...m,
                      memberKey: nextKey,
                      name: nextProfile.name.trim() || m.name,
                      email: nextProfile.email.trim() || m.email,
                      college: nextProfile.college.trim() || m.college,
                    }
                  : m
              ),
              joinRequests: pr.joinRequests.map((req) =>
                req.applicantKey === prevKey
                  ? {
                      ...req,
                      applicantKey: nextKey,
                      applicantName: nextProfile.name.trim() || req.applicantName,
                      applicantEmail: nextProfile.email.trim() || req.applicantEmail,
                      applicantCollege: nextProfile.college.trim() || req.applicantCollege,
                    }
                  : req
              ),
            }))
          : prev.projects;

      const nextEvents =
        prevKey !== nextKey
          ? prev.events.map((ev) => {
              const keys = Array.isArray(ev.registeredByKeys) ? ev.registeredByKeys : [];
              const migratedKeys = keys.map((k) => (k === prevKey ? nextKey : k));
              return {
                ...ev,
                registeredByKeys: migratedKeys,
                registered: migratedKeys.includes(nextKey),
              };
            })
          : prev.events;

      return {
        ...prev,
        studentProfile: nextProfile,
        registeredStudents: syncStudentEventCounts(nextRegistered, nextEvents),
        projects: nextProjects,
        events: nextEvents,
        activeUserEmail: nextProfile.email.trim() || prev.activeUserEmail,
        notifications: pushNotification(
          prev,
          'Profile Updated',
          'Your academic identity, email, and skills portfolio were saved.'
        ),
      };
    });
    notify('Student profile updated.');
  };

  const updateStaffProfile = (updates: Partial<StaffProfile>) => {
    setState((prev) => ({
      ...prev,
      staffProfile: { ...prev.staffProfile, ...updates },
    }));
    notify('Staff profile updated.');
  };

  const toggleBookmarkMaterial = (id: string) => {
    setState((prev) => ({
      ...prev,
      studyMaterials: prev.studyMaterials.map((m) =>
        m.id === id ? { ...m, bookmarked: !m.bookmarked } : m
      ),
    }));
  };

  const downloadMaterial = (id: string) => {
    const target = state.studyMaterials.find((m) => m.id === id);
    if (target) {
      const link = document.createElement('a');
      if (target.fileDataUrl) {
        link.href = target.fileDataUrl;
        link.download = target.fileName || `${target.title}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        const blob = new Blob(
          [
            `${target.title}\nSubject: ${target.subject} (${target.semester})\nType: ${target.resourceType}\nUploaded by: ${target.author} (${target.college})\n\n${target.summary}`,
          ],
          { type: 'text/plain;charset=utf-8' }
        );
        const url = URL.createObjectURL(blob);
        link.href = url;
        link.download = target.fileName || `${target.title.replace(/[^a-z0-9]+/gi, '_')}.txt`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    }

    setState((prev) => ({
      ...prev,
      studyMaterials: prev.studyMaterials.map((m) =>
        m.id === id ? { ...m, downloads: m.downloads + 1 } : m
      ),
    }));
    notify('Study resource download started.');
  };

  const addStudyMaterial = (material: Omit<StudyMaterial, 'id' | 'downloads' | 'uploadedAt'>) => {
    const item: StudyMaterial = {
      ...material,
      id: `sm-${Date.now()}`,
      downloads: 0,
      uploadedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };
    setState((prev) => ({
      ...prev,
      studyMaterials: [item, ...prev.studyMaterials],
      activityLogs: appendActivity(prev, `Study material uploaded: "${material.title}"`),
      notifications: pushNotification(
        prev,
        'Study Material Uploaded',
        `"${material.title}" (${material.resourceType}) added to Study Materials.`
      ),
    }));
    notify(`Uploaded "${material.title}"`);
  };

  const deleteStudyMaterial = (id: string, requesterKey: string): boolean => {
    const target = state.studyMaterials.find((m) => m.id === id);
    if (!target) return false;
    if (!target.ownerKey || target.ownerKey !== requesterKey) {
      notify('You can only delete study materials uploaded by you.');
      return false;
    }
    setState((prev) => ({
      ...prev,
      studyMaterials: prev.studyMaterials.filter((m) => m.id !== id),
      activityLogs: appendActivity(prev, `Deleted study material: "${target.title}"`),
      notifications: pushNotification(
        prev,
        'Study Material Removed',
        `Removed your uploaded resource "${target.title}".`
      ),
    }));
    notify(`Deleted "${target.title}"`);
    return true;
  };

  const approveStudyMaterial = (id: string) => {
    setState((prev) => ({
      ...prev,
      studyMaterials: prev.studyMaterials.map((m) => (m.id === id ? { ...m, approved: true } : m)),
      activityLogs: appendActivity(prev, 'Approved a study resource for college catalog'),
      notifications: pushNotification(
        prev,
        'Study Resource Approved',
        'A submitted study resource was approved for the campus catalog.'
      ),
    }));
    notify('Study resource approved.');
  };

  const createCommunityPost = (post: {
    author: string;
    authorEmail: string;
    college: string;
    category: CommunityPost['category'];
    communityId?: string;
    communityName?: string;
    content: string;
    tags: string[];
    imageUrl?: string;
  }) => {
    const newPost: CommunityPost = {
      id: `cp-${Date.now()}`,
      author: post.author,
      authorEmail: post.authorEmail,
      college: post.college,
      category: post.category,
      communityId: post.communityId,
      communityName: post.communityName,
      content: post.content,
      tags: post.tags,
      imageUrl: post.imageUrl,
      createdAt: 'Just now',
      likes: 0,
      shares: 0,
      likedByMe: false,
      comments: [],
    };
    setState((prev) => ({
      ...prev,
      communityPosts: [newPost, ...prev.communityPosts],
      activityLogs: appendActivity(
        prev,
        `New community post in ${post.communityName || post.category}`
      ),
      notifications: pushNotification(
        prev,
        'Community Post Shared',
        `Your problem post was shared in ${post.communityName || 'General Discussion'}.`
      ),
    }));
    notify(`Shared post in ${post.communityName || 'General Discussion'}.`);
  };

  const toggleLikePost = (id: string) => {
    setState((prev) => ({
      ...prev,
      communityPosts: prev.communityPosts.map((p) =>
        p.id === id
          ? {
              ...p,
              likedByMe: !p.likedByMe,
              likes: p.likedByMe ? Math.max(0, p.likes - 1) : p.likes + 1,
            }
          : p
      ),
    }));
  };

  const shareCommunityPost = (id: string) => {
    const target = state.communityPosts.find((p) => p.id === id);
    if (target && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(`${target.author} (${target.authorEmail}): ${target.content}`)
        .catch(() => {});
    }
    setState((prev) => ({
      ...prev,
      communityPosts: prev.communityPosts.map((p) =>
        p.id === id ? { ...p, shares: (p.shares ?? 0) + 1 } : p
      ),
    }));
    notify('Post shared and copied to clipboard.');
  };

  const addCommentToPost = (
    postId: string,
    author: string,
    college: string,
    text: string,
    authorEmail?: string
  ) => {
    setState((prev) => ({
      ...prev,
      communityPosts: prev.communityPosts.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: `c-${Date.now()}`,
                  author,
                  authorEmail,
                  college,
                  text,
                  createdAt: 'Just now',
                },
              ],
            }
          : p
      ),
      notifications: pushNotification(
        prev,
        'New Reply Added',
        `${author} replied to a problem in Community.`
      ),
    }));
  };

  const createCommunityGroup = (
    group: Omit<CommunityGroup, 'id' | 'membersCount' | 'joined'> & { joined?: boolean }
  ) => {
    const isJoined = group.joined ?? true;
    const initialMemberKeys =
      isJoined && group.ownerKey
        ? [group.ownerKey]
        : group.ownerKey
        ? [group.ownerKey]
        : [];
    const newGroup: CommunityGroup = {
      ...group,
      id: `cg-${Date.now()}`,
      membersCount: Math.max(1, initialMemberKeys.length),
      joined: isJoined,
      memberKeys: initialMemberKeys,
      joinRequests: [],
    };
    setState((prev) => ({
      ...prev,
      communities: [newGroup, ...prev.communities],
      activityLogs: appendActivity(prev, `Added community "${group.name}"`),
      notifications: pushNotification(
        prev,
        'Community Added',
        `"${group.name}" is now available in Communities.`
      ),
    }));
    notify(`Community "${group.name}" added.`);
  };

  const deleteCommunityGroup = (
    id: string,
    requesterKey: string,
    requesterEmail?: string
  ): boolean => {
    const target = state.communities.find((g) => g.id === id);
    if (!target) return false;
    const isOwnerByKey = Boolean(target.ownerKey) && target.ownerKey === requesterKey;
    const isOwnerByEmail =
      Boolean(requesterEmail) &&
      Boolean(target.ownerEmail) &&
      target.ownerEmail?.toLowerCase() === requesterEmail?.toLowerCase();
    if (!isOwnerByKey && !isOwnerByEmail) {
      notify('You can only delete communities that you created.');
      return false;
    }
    setState((prev) => ({
      ...prev,
      communities: prev.communities.filter((g) => g.id !== id),
      communityPosts: prev.communityPosts.filter((p) => p.communityId !== id),
      activityLogs: appendActivity(prev, `Deleted community "${target.name}"`),
      notifications: pushNotification(
        prev,
        'Community Deleted',
        `Deleted your community "${target.name}".`
      ),
    }));
    notify(`Deleted community "${target.name}".`);
    return true;
  };

  const submitCommunityJoinRequest = (
    communityId: string,
    applicant: {
      applicantKey: string;
      applicantName: string;
      applicantEmail: string;
      applicantCollege: string;
    }
  ): boolean => {
    const target = state.communities.find((g) => g.id === communityId);
    if (!target) return false;
    const memberKeys = Array.isArray(target.memberKeys) ? target.memberKeys : [];
    const requests = Array.isArray(target.joinRequests) ? target.joinRequests : [];
    const isAlreadyMember = memberKeys.includes(applicant.applicantKey) || target.joined;
    if (isAlreadyMember) {
      notify(`You are already a member of "${target.name}".`);
      return false;
    }
    if (
      requests.some(
        (r) =>
          r.status === 'Pending' &&
          (r.applicantKey === applicant.applicantKey ||
            (Boolean(applicant.applicantEmail) &&
              r.applicantEmail.toLowerCase() === applicant.applicantEmail.toLowerCase()))
      )
    ) {
      notify(`Your join request for "${target.name}" is already pending creator approval.`);
      return false;
    }

    const newReq: CommunityJoinRequest = {
      id: `cjr-${Date.now()}`,
      applicantKey: applicant.applicantKey,
      applicantName: applicant.applicantName,
      applicantEmail: applicant.applicantEmail,
      applicantCollege: applicant.applicantCollege,
      status: 'Pending',
      createdAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };

    setState((prev) => ({
      ...prev,
      communities: prev.communities.map((g) =>
        g.id === communityId
          ? { ...g, joinRequests: [newReq, ...(g.joinRequests ?? [])] }
          : g
      ),
      activityLogs: appendActivity(prev, `Requested to join community "${target.name}"`),
      notifications: pushNotification(
        prev,
        'Community Join Request',
        `${applicant.applicantName} (${applicant.applicantEmail || 'No email'}) asked to join "${target.name}".`
      ),
    }));
    notify(`Join request sent to the creator of "${target.name}".`);
    return true;
  };

  const reviewCommunityJoinRequest = (
    communityId: string,
    requestId: string,
    decision: 'Accepted' | 'Rejected',
    requesterKey: string,
    requesterEmail?: string
  ): boolean => {
    const target = state.communities.find((g) => g.id === communityId);
    if (!target) return false;
    const isOwnerByKey = Boolean(target.ownerKey) && target.ownerKey === requesterKey;
    const isOwnerByEmail =
      Boolean(requesterEmail) &&
      Boolean(target.ownerEmail) &&
      target.ownerEmail?.toLowerCase() === requesterEmail?.toLowerCase();
    if (!isOwnerByKey && !isOwnerByEmail) {
      notify('Only the community creator can accept or reject join requests.');
      return false;
    }
    const req = (target.joinRequests ?? []).find((r) => r.id === requestId);
    if (!req) return false;

    const currentActiveKey =
      activeRole === 'student'
        ? getStudentIdentityKey(state.studentProfile)
        : requesterKey;

    setState((prev) => ({
      ...prev,
      communities: prev.communities.map((g) => {
        if (g.id !== communityId) return g;
        const nextRequests = (g.joinRequests ?? []).map((item) =>
          item.id === requestId ? { ...item, status: decision } : item
        );
        const existingMembers = Array.isArray(g.memberKeys) ? g.memberKeys : [];
        let nextMembers = existingMembers;
        let nextCount = g.membersCount;
        if (decision === 'Accepted' && !existingMembers.includes(req.applicantKey)) {
          nextMembers = [...existingMembers, req.applicantKey];
          nextCount = Math.max(g.membersCount + 1, nextMembers.length);
        }
        return {
          ...g,
          joinRequests: nextRequests,
          memberKeys: nextMembers,
          membersCount: nextCount,
          joined: nextMembers.includes(currentActiveKey) || g.joined,
        };
      }),
      activityLogs: appendActivity(
        prev,
        `${decision} ${req.applicantName} to join community "${target.name}"`
      ),
      notifications: pushNotification(
        prev,
        `Community Request ${decision}`,
        `${req.applicantName} (${req.applicantEmail || 'No email'}) was ${decision.toLowerCase()} for "${target.name}".`
      ),
    }));

    notify(
      decision === 'Accepted'
        ? `Accepted ${req.applicantName} into "${target.name}".`
        : `Declined ${req.applicantName}'s request for "${target.name}".`
    );
    return true;
  };

  const toggleJoinCommunity = (id: string, userKey?: string) => {
    const target = state.communities.find((g) => g.id === id);
    if (!target) return;
    const actorKey = userKey || getStudentIdentityKey(state.studentProfile);
    const memberKeys = Array.isArray(target.memberKeys) ? target.memberKeys : [];
    const isCurrentlyMember = target.joined || memberKeys.includes(actorKey);

    if (isCurrentlyMember) {
      setState((prev) => ({
        ...prev,
        communities: prev.communities.map((g) => {
          if (g.id !== id) return g;
          const nextKeys = (g.memberKeys ?? []).filter((k) => k !== actorKey);
          return {
            ...g,
            joined: false,
            memberKeys: nextKeys,
            membersCount: Math.max(0, g.membersCount - 1),
          };
        }),
      }));
      notify(`Left "${target.name}".`);
      return;
    }

    const activeEmail =
      activeRole === 'student'
        ? state.studentProfile.email.trim()
        : activeRole === 'staff'
        ? state.staffProfile.email.trim()
        : activeRole === 'college'
        ? state.collegeProfile.placementEmail.trim()
        : state.activeUserEmail?.trim() || '';
    const activeName =
      activeRole === 'staff'
        ? state.staffProfile.name.trim() || 'Faculty Member'
        : activeRole === 'college'
        ? state.collegeProfile.name.trim() || 'College Admin'
        : state.studentProfile.name.trim() || 'Student Member';
    const activeCollege =
      activeRole === 'staff'
        ? state.staffProfile.college.trim() || 'Campus Faculty'
        : activeRole === 'college'
        ? state.collegeProfile.name.trim() || 'Verified Institution'
        : state.studentProfile.college.trim() || 'Campus Network';

    const isCreator =
      target.ownerKey === actorKey ||
      (Boolean(activeEmail) &&
        Boolean(target.ownerEmail) &&
        target.ownerEmail?.toLowerCase() === activeEmail.toLowerCase());

    if (isCreator) {
      setState((prev) => ({
        ...prev,
        communities: prev.communities.map((g) =>
          g.id === id
            ? {
                ...g,
                joined: true,
                memberKeys: Array.from(new Set([...(g.memberKeys ?? []), actorKey])),
                membersCount: Math.max(1, g.membersCount + 1),
              }
            : g
        ),
      }));
      notify(`Joined "${target.name}".`);
      return;
    }

    submitCommunityJoinRequest(id, {
      applicantKey: actorKey,
      applicantName: activeName,
      applicantEmail: activeEmail,
      applicantCollege: activeCollege,
    });
  };

  const toggleJoinProject = (id: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((pr) =>
        pr.id === id ? { ...pr, joined: !pr.joined } : pr
      ),
    }));
    notify('Project collaboration status updated.');
  };

  const addProjectListing = (project: {
    title: string;
    lead: string;
    ownerKey: string;
    ownerEmail: string;
    college: string;
    domain: string;
    lookingFor: string[];
    techStack: string[];
    timeline: string;
    maxMembers: number;
    description: string;
  }) => {
    const today = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const safeMax = Math.max(1, project.maxMembers || 4);
    const newProj: ProjectListing = {
      ...project,
      id: `pr-${Date.now()}`,
      maxMembers: safeMax,
      teamSize: `1 / ${safeMax} members`,
      status: 'Active',
      members: [
        {
          memberKey: project.ownerKey,
          name: project.lead,
          email: project.ownerEmail,
          college: project.college,
          role: 'Project Lead',
          joinedAt: today,
        },
      ],
      joinRequests: [],
      createdAt: today,
      joined: true,
    };
    setState((prev) => ({
      ...prev,
      projects: [newProj, ...prev.projects],
      activityLogs: appendActivity(prev, `Created project "${project.title}"`),
      notifications: pushNotification(
        prev,
        'Project Created',
        `Your project "${project.title}" is now open for team requests.`
      ),
    }));
    notify(`Created project "${project.title}"`);
  };

  const updateProjectListing = (
    id: string,
    updates: {
      title: string;
      domain: string;
      lookingFor: string[];
      techStack: string[];
      description: string;
      timeline: string;
      maxMembers: number;
    },
    requesterKey: string
  ): boolean => {
    const target = state.projects.find((p) => p.id === id);
    if (!target) return false;
    if (target.ownerKey !== requesterKey) {
      notify('Only the project creator can update this project.');
      return false;
    }
    const minAllowed = Math.max(1, target.members.length);
    if (updates.maxMembers < minAllowed) {
      notify(`Team size cannot be less than current members (${minAllowed}).`);
      return false;
    }
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((pr) =>
        pr.id === id
          ? {
              ...pr,
              ...updates,
              teamSize: `${pr.members.length} / ${updates.maxMembers} members`,
            }
          : pr
      ),
      activityLogs: appendActivity(prev, `Updated project "${updates.title}"`),
      notifications: pushNotification(
        prev,
        'Project Updated',
        `Updated details for "${updates.title}".`
      ),
    }));
    notify(`Updated "${updates.title}"`);
    return true;
  };

  const deleteProjectListing = (id: string, requesterKey: string): boolean => {
    const target = state.projects.find((p) => p.id === id);
    if (!target) return false;
    if (target.ownerKey !== requesterKey) {
      notify('Only the project creator can delete this project.');
      return false;
    }
    setState((prev) => ({
      ...prev,
      projects: prev.projects.filter((pr) => pr.id !== id),
      activityLogs: appendActivity(prev, `Deleted project "${target.title}"`),
      notifications: pushNotification(
        prev,
        'Project Deleted',
        `Permanently deleted "${target.title}".`
      ),
    }));
    notify(`Deleted project "${target.title}"`);
    return true;
  };

  const markProjectCompleted = (id: string, requesterKey: string): boolean => {
    const target = state.projects.find((p) => p.id === id);
    if (!target) return false;
    if (target.ownerKey !== requesterKey) {
      notify('Only the project creator can mark this project as completed.');
      return false;
    }
    if (target.status === 'Completed') return true;
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((pr) =>
        pr.id === id ? { ...pr, status: 'Completed' } : pr
      ),
      activityLogs: appendActivity(prev, `Marked project "${target.title}" as Completed`),
      notifications: pushNotification(
        prev,
        'Project Completed',
        `"${target.title}" was marked as Completed.`
      ),
    }));
    notify(`Marked "${target.title}" as Completed.`);
    return true;
  };

  const submitProjectJoinRequest = (
    projectId: string,
    request: {
      applicantKey: string;
      applicantName: string;
      applicantEmail: string;
      applicantCollege: string;
      message: string;
      relevantSkills: string;
      reason: string;
    }
  ): boolean => {
    const target = state.projects.find((p) => p.id === projectId);
    if (!target) return false;
    if (target.ownerKey === request.applicantKey) {
      notify('You are the owner of this project.');
      return false;
    }
    if (target.status === 'Completed') {
      notify('This project is already marked as Completed.');
      return false;
    }
    if (target.members.some((m) => m.memberKey === request.applicantKey)) {
      notify('You are already a member of this project.');
      return false;
    }
    if (
      target.joinRequests.some(
        (r) => r.applicantKey === request.applicantKey && r.status === 'Pending'
      )
    ) {
      notify('You already have a pending join request for this project.');
      return false;
    }
    if (target.members.length >= target.maxMembers) {
      notify('This project team is currently full.');
      return false;
    }

    const newReq: ProjectJoinRequest = {
      id: `pjr-${Date.now()}`,
      applicantKey: request.applicantKey,
      applicantName: request.applicantName,
      applicantEmail: request.applicantEmail,
      applicantCollege: request.applicantCollege,
      message: request.message,
      relevantSkills: request.relevantSkills,
      reason: request.reason,
      status: 'Pending',
      createdAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };

    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((pr) =>
        pr.id === projectId ? { ...pr, joinRequests: [newReq, ...pr.joinRequests] } : pr
      ),
      activityLogs: appendActivity(
        prev,
        `Requested to join project "${target.title}"`
      ),
      notifications: pushNotification(
        prev,
        'Join Request Sent',
        `${request.applicantName} (${request.applicantEmail || 'No email'}) requested to join "${target.title}".`
      ),
    }));
    notify(`Join request submitted for "${target.title}".`);
    return true;
  };

  const reviewProjectJoinRequest = (
    projectId: string,
    requestId: string,
    decision: 'Accepted' | 'Rejected',
    requesterKey: string
  ): boolean => {
    const target = state.projects.find((p) => p.id === projectId);
    if (!target) return false;
    if (target.ownerKey !== requesterKey) {
      notify('Only the project creator can accept or reject join requests.');
      return false;
    }
    const req = target.joinRequests.find((r) => r.id === requestId);
    if (!req) return false;

    if (decision === 'Accepted' && target.members.length >= target.maxMembers) {
      notify(
        `Team is full (${target.members.length}/${target.maxMembers}). Increase No. of Team Members in Update Project first.`
      );
      return false;
    }

    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((pr) => {
        if (pr.id !== projectId) return pr;
        const updatedRequests = pr.joinRequests.map((item) =>
          item.id === requestId ? { ...item, status: decision } : item
        );
        let updatedMembers = pr.members;
        if (
          decision === 'Accepted' &&
          !pr.members.some((m) => m.memberKey === req.applicantKey)
        ) {
          updatedMembers = [
            ...pr.members,
            {
              memberKey: req.applicantKey,
              name: req.applicantName,
              email: req.applicantEmail,
              college: req.applicantCollege,
              role: 'Team Member',
              joinedAt: new Date().toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }),
            },
          ];
        }
        return {
          ...pr,
          joinRequests: updatedRequests,
          members: updatedMembers,
          teamSize: `${updatedMembers.length} / ${pr.maxMembers} members`,
        };
      }),
      activityLogs: appendActivity(
        prev,
        `${decision} join request from ${req.applicantName} for "${target.title}"`
      ),
      notifications: pushNotification(
        prev,
        `Join Request ${decision}`,
        `${req.applicantName} (${req.applicantEmail || 'No email'}) was ${decision.toLowerCase()} for "${target.title}".`
      ),
    }));
    notify(
      decision === 'Accepted'
        ? `${req.applicantName} is now a team member!`
        : `Declined join request from ${req.applicantName}.`
    );
    return true;
  };

  const toggleRegisterEvent = (id: string) => {
    const ev = state.events.find((item) => item.id === id);
    const activeKey = getStudentIdentityKey(state.studentProfile);
    const existingKeys = ev
      ? Array.isArray(ev.registeredByKeys)
        ? ev.registeredByKeys
        : ev.registered
        ? [activeKey]
        : []
      : [];
    const wasRegistered = ev
      ? existingKeys.includes(activeKey) || Boolean(ev.registered)
      : false;
    const nextRegistered = !wasRegistered;

    setState((prev) => {
      const studentKey = getStudentIdentityKey(prev.studentProfile);
      const nextEvents = prev.events.map((item) => {
        if (item.id !== id) return item;
        const prevKeys = Array.isArray(item.registeredByKeys)
          ? item.registeredByKeys
          : item.registered
          ? [studentKey]
          : [];
        const isAlreadyJoined = prevKeys.includes(studentKey) || Boolean(item.registered);
        const nextKeys = isAlreadyJoined
          ? prevKeys.filter((k) => k !== studentKey)
          : Array.from(new Set([...prevKeys, studentKey]));
        return {
          ...item,
          registered: !isAlreadyJoined,
          registeredByKeys: nextKeys,
          registrations: isAlreadyJoined
            ? Math.max(0, item.registrations - 1)
            : item.registrations + 1,
        };
      });
      const syncedStudents = syncStudentEventCounts(
        upsertRegisteredStudent(prev.registeredStudents, prev.studentProfile),
        nextEvents
      );
      return {
        ...prev,
        events: nextEvents,
        registeredStudents: syncedStudents,
        notifications: ev
          ? pushNotification(
              prev,
              nextRegistered ? 'Event Registered' : 'Event Registration Cancelled',
              `${nextRegistered ? 'Registered for' : 'Cancelled registration for'} "${ev.title}".`
            )
          : prev.notifications,
      };
    });
    notify('Event registration updated.');
  };

  const addPlacementOpportunity = (opp: Omit<PlacementOpportunity, 'id' | 'applied'>) => {
    const newOpp: PlacementOpportunity = {
      ...opp,
      id: `pl-${Date.now()}`,
      applied: false,
    };
    setState((prev) => ({
      ...prev,
      placements: [newOpp, ...prev.placements],
      activityLogs: appendActivity(prev, `Posted opportunity: ${opp.company} — ${opp.role}`),
      notifications: pushNotification(
        prev,
        'New Placement Drive',
        `${opp.company} posted an opening for ${opp.role}.`
      ),
    }));
    notify(`Published placement opportunity at ${opp.company}.`);
  };

  const applyPlacement = (id: string) => {
    const opp = state.placements.find((pl) => pl.id === id);
    setState((prev) => ({
      ...prev,
      placements: prev.placements.map((pl) =>
        pl.id === id ? { ...pl, applied: true } : pl
      ),
      notifications: opp
        ? pushNotification(
            prev,
            'Application Submitted',
            `Applied for ${opp.role} at ${opp.company}.`
          )
        : prev.notifications,
    }));
    notify('Application submitted with your Univexa profile.');
  };

  const updateCollegeProfile = (updates: Partial<CollegeProfile>) => {
    setState((prev) => {
      const prevCollegeNorm = normalizeCollegeName(prev.collegeProfile.name);
      const nextCollegeName = (updates.name ?? prev.collegeProfile.name).trim();
      const shouldSyncAnnouncements =
        updates.name !== undefined && nextCollegeName.length > 0;
      const syncedAnnouncements = shouldSyncAnnouncements
        ? prev.announcements.map((an) => {
            const annCollege = (
              an.college ||
              an.author?.replace(/\s+Office$/i, '') ||
              ''
            ).trim();
            const annNorm = normalizeCollegeName(annCollege);
            const isLegacyOrSameCollege =
              !annNorm || annNorm === 'college portal' || (prevCollegeNorm && annNorm === prevCollegeNorm);
            if (!isLegacyOrSameCollege) return an;
            return {
              ...an,
              college: nextCollegeName,
              author: `${nextCollegeName} Office`,
            };
          })
        : prev.announcements;

      return {
        ...prev,
        collegeProfile: { ...prev.collegeProfile, ...updates },
        announcements: syncedAnnouncements,
      };
    });
    notify('College information saved.');
  };

  const addAuthorizedStaff = (staff: Omit<AuthorizedStaff, 'id' | 'status'>) => {
    const newStaff: AuthorizedStaff = {
      ...staff,
      id: `st-${Date.now()}`,
      status: 'Active',
    };
    setState((prev) => ({
      ...prev,
      authorizedStaff: [newStaff, ...prev.authorizedStaff],
      activityLogs: appendActivity(prev, `Authorized staff account: ${staff.name}`),
    }));
    notify(`Authorized staff account created for ${staff.name}`);
  };

  const importAuthorizedStaff = (
    staffList: Array<Omit<AuthorizedStaff, 'id' | 'status'> & { status?: AuthorizedStaff['status'] }>
  ) => {
    if (staffList.length === 0) return;
    const timestamp = Date.now();
    const newItems: AuthorizedStaff[] = staffList.map((staff, idx) => ({
      ...staff,
      id: `st-${timestamp}-${idx}`,
      status: staff.status === 'Suspended' ? 'Suspended' : 'Active',
    }));
    setState((prev) => ({
      ...prev,
      authorizedStaff: [...newItems, ...prev.authorizedStaff],
      activityLogs: appendActivity(
        prev,
        `Imported ${newItems.length} authorized staff ${newItems.length === 1 ? 'account' : 'accounts'} via CSV`
      ),
    }));
    notify(`Uploaded ${newItems.length} authorized staff ${newItems.length === 1 ? 'row' : 'rows'}.`);
  };

  const toggleStaffStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      authorizedStaff: prev.authorizedStaff.map((s) =>
        s.id === id ? { ...s, status: s.status === 'Active' ? 'Suspended' : 'Active' } : s
      ),
    }));
    notify('Staff account status updated.');
  };

  const addAuthorizedStudent = (student: Omit<AuthorizedStudent, 'id' | 'status'>) => {
    const newItem: AuthorizedStudent = {
      ...student,
      id: `astu-${Date.now()}`,
      status: 'Active',
    };
    setState((prev) => ({
      ...prev,
      authorizedStudents: [newItem, ...prev.authorizedStudents],
      activityLogs: appendActivity(prev, `Authorized student account: ${student.name} (${student.rollNo})`),
    }));
    notify(`Authorized student account created for ${student.name}`);
  };

  const importAuthorizedStudents = (
    studentList: Array<Omit<AuthorizedStudent, 'id' | 'status'> & { status?: AuthorizedStudent['status'] }>
  ) => {
    if (studentList.length === 0) return;
    const timestamp = Date.now();
    const newItems: AuthorizedStudent[] = studentList.map((student, idx) => ({
      ...student,
      id: `astu-${timestamp}-${idx}`,
      status: student.status === 'Suspended' ? 'Suspended' : 'Active',
    }));
    setState((prev) => ({
      ...prev,
      authorizedStudents: [...newItems, ...prev.authorizedStudents],
      activityLogs: appendActivity(
        prev,
        `Imported ${newItems.length} authorized student ${newItems.length === 1 ? 'account' : 'accounts'} via CSV`
      ),
    }));
    notify(`Uploaded ${newItems.length} authorized student ${newItems.length === 1 ? 'row' : 'rows'}.`);
  };

  const toggleStudentStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      authorizedStudents: prev.authorizedStudents.map((s) =>
        s.id === id ? { ...s, status: s.status === 'Active' ? 'Suspended' : 'Active' } : s
      ),
    }));
    notify('Student account status updated.');
  };

  const addAnnouncement = (ann: Omit<CollegeAnnouncement, 'id' | 'date'>) => {
    setState((prev) => {
      const resolvedCollege = ann.college?.trim() || prev.collegeProfile.name.trim();
      const item: CollegeAnnouncement = {
        ...ann,
        college: resolvedCollege || undefined,
        id: `an-${Date.now()}`,
        date: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      };
      return {
        ...prev,
        announcements: [item, ...prev.announcements],
        activityLogs: appendActivity(prev, `Published announcement: "${ann.title}"`),
        notifications: pushNotification(prev, 'New Campus Announcement', ann.title),
      };
    });
    notify(`Published announcement "${ann.title}"`);
  };

  const addEventHackathon = (
    ev: Omit<EventHackathon, 'id' | 'registrations'> & { registrations?: number }
  ) => {
    const safeFormLink = normalizeSafeExternalUrl(ev.formLink);
    const initialRegistrations = Math.max(0, Math.floor(Number(ev.registrations) || 0));
    const item: EventHackathon = {
      ...ev,
      formLink: safeFormLink || undefined,
      id: `ev-${Date.now()}`,
      registrations: initialRegistrations,
      registered: false,
      registeredByKeys: [],
    };
    setState((prev) => ({
      ...prev,
      events: [item, ...prev.events],
      activityLogs: appendActivity(prev, `Published ${ev.type}: "${ev.title}"`),
      notifications: pushNotification(prev, `New ${ev.type}`, `${ev.title} (${ev.date})`),
    }));
    notify(`Published "${ev.title}"`);
  };

  const updateEventHackathon = (
    id: string,
    updates: Partial<Omit<EventHackathon, 'id' | 'registered' | 'registeredByKeys'>>
  ) => {
    setState((prev) => {
      const existing = prev.events.find((ev) => ev.id === id);
      if (!existing) return prev;
      const nextFormLink =
        updates.formLink !== undefined
          ? normalizeSafeExternalUrl(updates.formLink) || undefined
          : existing.formLink;
      const nextCapacity =
        updates.capacity !== undefined
          ? Math.max(1, Number(updates.capacity) || existing.capacity)
          : existing.capacity;
      const nextRegistrations =
        updates.registrations !== undefined
          ? Math.max(0, Math.floor(Number(updates.registrations) || 0))
          : existing.registrations;
      return {
        ...prev,
        events: prev.events.map((ev) =>
          ev.id === id
            ? {
                ...ev,
                ...updates,
                capacity: nextCapacity,
                registrations: nextRegistrations,
                formLink: nextFormLink,
              }
            : ev
        ),
        activityLogs: appendActivity(
          prev,
          `Updated event: "${updates.title?.trim() || existing.title}"`
        ),
      };
    });
    notify('Event details updated.');
  };

  const addClassStudent = (student: Omit<ClassStudentRecord, 'id'>) => {
    const item: ClassStudentRecord = {
      ...student,
      id: `cs-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      classStudents: [item, ...prev.classStudents],
      activityLogs: appendActivity(prev, `Added student ${student.name} (${student.rollNo})`),
    }));
    notify(`Added ${student.name} to ${student.classSection}.`);
  };

  const updateStudentMentorNote = (studentId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      classStudents: prev.classStudents.map((st) =>
        st.id === studentId ? { ...st, mentorNote: note } : st
      ),
    }));
    notify('Mentor note saved for student.');
  };

  const addAuthorizedCollege = (
    college: Omit<PendingCollege, 'id' | 'appliedOn' | 'status'>
  ) => {
    const newCollege: PendingCollege = {
      ...college,
      id: `col-${Date.now()}`,
      appliedOn: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      status: 'Approved',
    };
    setState((prev) => ({
      ...prev,
      pendingColleges: [newCollege, ...prev.pendingColleges],
      activityLogs: appendActivity(prev, `Authorized college account: ${college.name}`),
    }));
    notify(`Authorized college account created for ${college.name}`);
  };

  const importAuthorizedColleges = (
    collegeList: Array<
      Omit<PendingCollege, 'id' | 'appliedOn' | 'status'> & {
        appliedOn?: string;
        status?: PendingCollege['status'];
      }
    >
  ) => {
    if (collegeList.length === 0) return;
    const timestamp = Date.now();
    const todayLabel = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const newItems: PendingCollege[] = collegeList.map((college, idx) => {
      const status: PendingCollege['status'] =
        college.status === 'Pending' ||
        college.status === 'Rejected' ||
        college.status === 'Suspended'
          ? college.status
          : 'Approved';
      return {
        ...college,
        id: `col-${timestamp}-${idx}`,
        appliedOn: college.appliedOn?.trim() || todayLabel,
        status,
      };
    });
    setState((prev) => ({
      ...prev,
      pendingColleges: [...newItems, ...prev.pendingColleges],
      activityLogs: appendActivity(
        prev,
        `Imported ${newItems.length} authorized ${newItems.length === 1 ? 'college' : 'colleges'} via CSV`
      ),
    }));
    notify(
      `Uploaded ${newItems.length} authorized college ${newItems.length === 1 ? 'row' : 'rows'}.`
    );
  };

  const toggleCollegeStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      pendingColleges: prev.pendingColleges.map((c) =>
        c.id === id
          ? { ...c, status: c.status === 'Approved' ? 'Suspended' : 'Approved' }
          : c
      ),
      activityLogs: appendActivity(prev, 'Updated authorized college status'),
    }));
    notify('College account status updated.');
  };

  const reviewPendingCollege = (
    id: string,
    status: 'Approved' | 'Rejected' | 'Suspended'
  ) => {
    setState((prev) => ({
      ...prev,
      pendingColleges: prev.pendingColleges.map((c) => (c.id === id ? { ...c, status } : c)),
      activityLogs: appendActivity(prev, `College verification marked ${status}`),
    }));
    notify(`College verification marked ${status}.`);
  };

  const updateUserRoleOrStatus = (
    id: string,
    updates: Partial<Pick<PlatformUserRecord, 'role' | 'status'>>
  ) => {
    setState((prev) => ({
      ...prev,
      platformUsers: prev.platformUsers.map((u) => (u.id === id ? { ...u, ...updates } : u)),
      activityLogs: appendActivity(prev, 'Updated user role or account status'),
    }));
    notify('User account updated.');
  };

  const moderateReportedItem = (id: string, status: 'Dismissed' | 'Removed') => {
    setState((prev) => ({
      ...prev,
      reportedItems: prev.reportedItems.map((r) => (r.id === id ? { ...r, status } : r)),
      activityLogs: appendActivity(prev, `Moderated reported content (${status})`),
    }));
    notify(`Reported content marked ${status}.`);
  };

  const reportSuspiciousOpportunity = (report: {
    title: string;
    source: string;
    flagReason: string;
    externalUrl?: string;
    riskLevel: 'High' | 'Medium';
    reportedBy?: string;
  }) => {
    const cleanTitle = report.title.trim();
    const cleanReason = report.flagReason.trim();
    if (!cleanTitle || !cleanReason) return;
    const rawUrl = (report.externalUrl ?? '').trim();
    const normalizedUrl = rawUrl ? normalizeSafeExternalUrl(rawUrl) || rawUrl : 'Not provided';
    const newReport: SuspiciousOpportunity = {
      id: `so-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      source: report.source.trim() || 'User Report',
      flagReason: cleanReason,
      submittedOn: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      externalUrl: normalizedUrl,
      riskLevel: report.riskLevel,
      status: 'Under Review',
      reportedBy: report.reportedBy?.trim() || undefined,
    };
    setState((prev) => ({
      ...prev,
      suspiciousOpportunities: [newReport, ...prev.suspiciousOpportunities],
      activityLogs: appendActivity(
        prev,
        `User reported suspicious opportunity: "${cleanTitle}"`
      ),
      notifications: pushNotification(
        prev,
        'Suspicious Opportunity Reported',
        `"${cleanTitle}" was reported for Admin review.`
      ),
    }));
    notify('Report sent to Admin for review.');
  };

  const reviewSuspiciousOpportunity = (id: string, status: 'Verified Safe' | 'Taken Down') => {
    setState((prev) => ({
      ...prev,
      suspiciousOpportunities: prev.suspiciousOpportunities.map((o) =>
        o.id === id ? { ...o, status } : o
      ),
      activityLogs: appendActivity(prev, `Reviewed flagged opportunity (${status})`),
    }));
    notify(`Opportunity marked ${status}.`);
  };

  const updatePlatformSettings = (updates: Partial<PlatformSettings>) => {
    setState((prev) => ({
      ...prev,
      platformSettings: { ...prev.platformSettings, ...updates },
      activityLogs: appendActivity(prev, 'Updated platform system settings'),
    }));
    notify('System settings updated.');
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const clearNotifications = () => {
    setState((prev) => ({
      ...prev,
      notifications: [],
    }));
  };

  return (
    <AppStateContext.Provider
      value={{
        ...state,
        page,
        activeRole,
        selectedAuthRole,
        activeDashboardTab,
        canGoBack: navHistory.length > 0,
        toasts,
        navigateTo,
        goBack,
        setSelectedAuthRole,
        setActiveDashboardTab,
        loginAsRole,
        logout,
        notify,
        dismissToast,
        clearWorkspaceData,
        updateStudentProfile,
        updateStaffProfile,
        toggleBookmarkMaterial,
        downloadMaterial,
        addStudyMaterial,
        deleteStudyMaterial,
        approveStudyMaterial,
        createCommunityPost,
        toggleLikePost,
        shareCommunityPost,
        addCommentToPost,
        createCommunityGroup,
        deleteCommunityGroup,
        toggleJoinCommunity,
        submitCommunityJoinRequest,
        reviewCommunityJoinRequest,
        toggleJoinProject,
        addProjectListing,
        updateProjectListing,
        deleteProjectListing,
        markProjectCompleted,
        submitProjectJoinRequest,
        reviewProjectJoinRequest,
        toggleRegisterEvent,
        addPlacementOpportunity,
        applyPlacement,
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
        addClassStudent,
        updateStudentMentorNote,
        addAuthorizedCollege,
        importAuthorizedColleges,
        toggleCollegeStatus,
        reviewPendingCollege,
        updateUserRoleOrStatus,
        moderateReportedItem,
        reportSuspiciousOpportunity,
        reviewSuspiciousOpportunity,
        updatePlatformSettings,
        markNotificationRead,
        markAllNotificationsRead,
        clearNotifications,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
};

export const useAppState = () => {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used inside AppStateProvider');
  }
  return ctx;
};
