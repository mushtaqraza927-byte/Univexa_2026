import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
import { apiFetch, dataUrlToFile, onSessionExpired, uploadSignedFile } from '../lib/apiClient';
import { parseRecoveryErrorMessage } from '../lib/passwordPolicy';
import { isSupabaseConfigured, supabase } from '../supabaseClient.js';
import {
  ActivityLogEntry,
  AppPage,
  AuthorizedStaff,
  AuthorizedStudent,
  ClassStudentRecord,
  CollegeAnnouncement,
  CollegeProfile,
  CommunityGroup,
  CommunityPost,
  EventHackathon,
  NotificationItem,
  PendingCollege,
  PlacementOpportunity,
  PlatformSettings,
  PlatformUserRecord,
  ProjectListing,
  PublicCollegeItem,
  RegisteredStudentRecord,
  ReportedItem,
  StaffProfile,
  StudentProfile,
  StudyMaterial,
  SuspiciousOpportunity,
  UserRole,
} from '../types/univexa';

const LEGACY_STORAGE_KEY = 'univexa_frontend_state_v1';
const STORAGE_KEY = 'univexa_frontend_state_v2';
const OAUTH_PENDING_ROLE_KEY = 'univexa_pending_oauth_role';
const EPHEMERAL_SESSION_FLAG_KEY = 'univexa_ephemeral_session';
const EPHEMERAL_TAB_ALIVE_KEY = 'univexa_tab_alive';

export const getStudentIdentityKey = (profile: {
  id?: string;
  email?: string;
  rollNo?: string;
  name?: string;
}): string => {
  if (profile.id?.trim()) return profile.id.trim();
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

interface WorkspaceState {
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

const createEmptyState = (): WorkspaceState => ({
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
});

interface BootstrapResponse extends Partial<WorkspaceState> {
  user?: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
    accountStatus: string;
    collegeId: string | null;
    collegeName: string;
  };
}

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

interface AppContextValue extends WorkspaceState {
  currentUserId: string | null;
  authInitializing: boolean;
  isPasswordRecovery: boolean;
  setIsPasswordRecovery: (active: boolean) => void;
  authError: string | null;
  setAuthError: (err: string | null) => void;
  publicColleges: PublicCollegeItem[];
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
  bootstrapWorkspace: (options?: {
    redirectToDashboard?: boolean;
    preferredRole?: UserRole;
    accessToken?: string;
  }) => Promise<UserRole | null>;
  setManualAuthInFlight: (inFlight: boolean) => void;
  setSuppressSignOutRedirect: (suppress: boolean) => void;
  refreshPublicDirectory: () => Promise<void>;
  loginAsRole: (
    role: UserRole,
    customName?: string,
    customEmail?: string,
    customCollege?: string,
    customUsn?: string
  ) => void;
  logout: () => Promise<void>;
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
    updates: Pick<PlatformUserRecord, 'status'>
  ) => void;
  moderateReportedItem: (id: string, status: 'Dismissed' | 'Removed') => void;
  reportContent: (payload: {
    targetType: 'Post' | 'Study Resource' | 'Comment';
    targetId: string;
    title: string;
    reason: string;
    targetAuthor: string;
    excerpt: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  reportSuspiciousOpportunity: (report: {
    title: string;
    source: string;
    flagReason: string;
    externalUrl?: string;
    riskLevel: 'High' | 'Medium';
    reportedBy?: string;
  }) => Promise<boolean>;
  reviewSuspiciousOpportunity: (id: string, status: 'Verified Safe' | 'Taken Down') => void;
  updatePlatformSettings: (updates: Partial<PlatformSettings>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
}

const AppStateContext = createContext<AppContextValue | null>(null);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<WorkspaceState>(createEmptyState);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [authInitializing, setAuthInitializing] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const isPasswordRecoveryRef = useRef<boolean>(false);
  isPasswordRecoveryRef.current = isPasswordRecovery;
  const [authError, setAuthError] = useState<string | null>(null);
  const [publicColleges, setPublicColleges] = useState<PublicCollegeItem[]>([]);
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
  const realtimeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAuthTargetRef = useRef(pendingAuthTarget);
  pendingAuthTargetRef.current = pendingAuthTarget;
  const manualAuthInFlightRef = useRef(false);
  const suppressSignOutRedirectRef = useRef(false);
  const oauthPromiseRef = useRef<Promise<void> | null>(null);
  const currentUserIdRef = useRef<string | null>(null);
  currentUserIdRef.current = currentUserId;

  const setManualAuthInFlight = useCallback((inFlight: boolean) => {
    manualAuthInFlightRef.current = inFlight;
  }, []);

  const setSuppressSignOutRedirect = useCallback((suppress: boolean) => {
    suppressSignOutRedirectRef.current = suppress;
  }, []);

  const notify = useCallback((text: string) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshPublicDirectory = useCallback(async () => {
    try {
      const [colRes, setRes] = await Promise.all([
        apiFetch<{ colleges: PublicCollegeItem[] }>('/api/public/colleges', { skipAuth: true }),
        apiFetch<{ maintenanceBanner?: string; maxUploadSizeMb?: number }>('/api/public/settings', {
          skipAuth: true,
        }),
      ]);
      if (Array.isArray(colRes.colleges)) {
        setPublicColleges(colRes.colleges);
      }
      setState((prev) => ({
        ...prev,
        platformSettings: {
          ...prev.platformSettings,
          maintenanceBanner: setRes.maintenanceBanner ?? prev.platformSettings.maintenanceBanner,
          maxUploadSizeMb: setRes.maxUploadSizeMb ?? prev.platformSettings.maxUploadSizeMb,
        },
      }));
    } catch {
      // Backend might be restarting or Supabase unconfigured yet
    }
  }, []);

  const bootstrapWorkspace = useCallback(
    async (options?: {
      redirectToDashboard?: boolean;
      preferredRole?: UserRole;
      accessToken?: string;
    }): Promise<UserRole | null> => {
      try {
        const data = await apiFetch<BootstrapResponse>('/api/auth/bootstrap', {
          accessToken: options?.accessToken,
        });
        const rawRole = (data.user?.role ?? options?.preferredRole ?? 'student')
          .toString()
          .toLowerCase();
        const userRole: UserRole =
          rawRole === 'college' || rawRole === 'staff' || rawRole === 'admin'
            ? rawRole
            : 'student';
        const userId = data.user?.id ?? null;

        setCurrentUserId(userId);
        setActiveRole(userRole);
        setSelectedAuthRole(userRole);
        setState((prev) => ({
          ...prev,
          studentProfile: data.studentProfile ?? prev.studentProfile,
          staffProfile: data.staffProfile ?? prev.staffProfile,
          collegeProfile: data.collegeProfile ?? prev.collegeProfile,
          studyMaterials: data.studyMaterials ?? prev.studyMaterials,
          communities: data.communities ?? prev.communities,
          communityPosts: data.communityPosts ?? prev.communityPosts,
          projects: data.projects ?? prev.projects,
          events: data.events ?? prev.events,
          placements: data.placements ?? prev.placements,
          announcements: data.announcements ?? prev.announcements,
          registeredStudents: data.registeredStudents ?? prev.registeredStudents,
          classStudents: data.classStudents ?? prev.classStudents,
          authorizedStaff: data.authorizedStaff ?? prev.authorizedStaff,
          authorizedStudents: data.authorizedStudents ?? prev.authorizedStudents,
          pendingColleges: data.pendingColleges ?? prev.pendingColleges,
          platformUsers: data.platformUsers ?? prev.platformUsers,
          reportedItems: data.reportedItems ?? prev.reportedItems,
          suspiciousOpportunities: data.suspiciousOpportunities ?? prev.suspiciousOpportunities,
          platformSettings: data.platformSettings ?? prev.platformSettings,
          notifications: data.notifications ?? prev.notifications,
          activityLogs: data.activityLogs ?? prev.activityLogs,
          activeUserEmail: data.user?.email ?? prev.activeUserEmail,
        }));

        setAuthError(null);

        if (options?.redirectToDashboard) {
          const targetSnap = pendingAuthTargetRef.current;
          const targetTab =
            targetSnap && targetSnap.role === userRole ? targetSnap.tab : 'overview';
          setActiveDashboardTabState(targetTab);
          setPendingAuthTarget(null);
          setPage('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        return userRole;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load workspace data.';
        if (options?.redirectToDashboard) {
          setAuthError(msg);
        }
        notify(msg);
        return null;
      }
    },
    [notify]
  );

  // Initial session hydration + Supabase Auth listener + clean up legacy localStorage
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }

    void refreshPublicDirectory();

    if (!isSupabaseConfigured) {
      setAuthInitializing(false);
      return;
    }

    let cancelled = false;

    const readAndClearPendingOAuthRole = (): string | null => {
      let role: string | null = null;
      try {
        role = sessionStorage.getItem(OAUTH_PENDING_ROLE_KEY);
        sessionStorage.removeItem(OAUTH_PENDING_ROLE_KEY);
      } catch {
        // Ignore sessionStorage restrictions
      }
      if (!role) {
        try {
          const raw = localStorage.getItem(OAUTH_PENDING_ROLE_KEY);
          localStorage.removeItem(OAUTH_PENDING_ROLE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as { role?: string; ts?: number };
            if (parsed.role && (!parsed.ts || Date.now() - parsed.ts < 10 * 60 * 1000)) {
              role = parsed.role;
            }
          }
        } catch {
          // Ignore localStorage restrictions
        }
      } else {
        try {
          localStorage.removeItem(OAUTH_PENDING_ROLE_KEY);
        } catch {
          // Ignore
        }
      }
      if (role && ['student', 'college', 'staff', 'admin', 'auto'].includes(role)) {
        return role;
      }
      return null;
    };

    const completeOAuthAndRedirect = (
      session: {
        access_token?: string;
        user: { id?: string; user_metadata?: Record<string, unknown> };
      },
      isOAuthUrlCallback: boolean
    ): Promise<void> => {
      if (cancelled || isPasswordRecoveryRef.current) return Promise.resolve();
      if (oauthPromiseRef.current) return oauthPromiseRef.current;

      const task = (async () => {
        try {
          const pendingRole = readAndClearPendingOAuthRole();
          const shouldOnboard = Boolean(pendingRole) || isOAuthUrlCallback;

          let resolvedPreferredRole: UserRole | undefined =
            pendingRole && pendingRole !== 'auto' ? (pendingRole as UserRole) : undefined;

          if (shouldOnboard) {
            try {
              const onboarding = await apiFetch<{
                ok: boolean;
                role?: UserRole;
                verificationStatus?: string;
                message?: string;
              }>('/api/auth/complete-onboarding', {
                method: 'POST',
                accessToken: session.access_token,
                body: JSON.stringify({
                  mode: 'oauth',
                  requestedRole: pendingRole || 'auto',
                  fullName:
                    (session.user.user_metadata?.full_name as string | undefined) ||
                    (session.user.user_metadata?.name as string | undefined) ||
                    '',
                }),
              });
              if (onboarding.role) {
                resolvedPreferredRole = onboarding.role;
              }
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Account authorization pending.';
              setAuthError(msg);
              notify(msg);
              suppressSignOutRedirectRef.current = true;
              await supabase.auth.signOut().catch(() => {});
              if (!cancelled) {
                setPage('login');
              }
              return;
            }
          }

          if (isOAuthUrlCallback && typeof window !== 'undefined' && window.history?.replaceState) {
            try {
              window.history.replaceState({}, '', window.location.pathname || '/');
            } catch {
              // Ignore history restrictions
            }
          }

          if (!cancelled) {
            const loadedRole = await bootstrapWorkspace({
              redirectToDashboard: true,
              preferredRole: resolvedPreferredRole,
              accessToken: session.access_token,
            });
            if (!loadedRole && !cancelled) {
              suppressSignOutRedirectRef.current = true;
              await supabase.auth.signOut().catch(() => {});
              setPage('login');
            }
          }
        } finally {
          oauthPromiseRef.current = null;
        }
      })();

      oauthPromiseRef.current = task;
      return task;
    };

    const hydrateFromSession = async () => {
      try {
        if (typeof window !== 'undefined') {
          const searchParams = new URLSearchParams(window.location.search);
          const hashParams = new URLSearchParams(
            window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
          );
          const oauthErr = searchParams.get('error') || hashParams.get('error');
          const oauthErrCode = searchParams.get('error_code') || hashParams.get('error_code');
          const oauthErrDesc =
            searchParams.get('error_description') || hashParams.get('error_description');
          if (oauthErr || oauthErrCode || oauthErrDesc) {
            const decodedErr = parseRecoveryErrorMessage({
              error: oauthErr,
              errorCode: oauthErrCode,
              errorDescription: oauthErrDesc,
            });
            setAuthError(decodedErr);
            notify(decodedErr);
            try {
              window.history.replaceState({}, '', window.location.pathname || '/');
            } catch {
              // Ignore history restrictions
            }
            setPage('login');
            setAuthInitializing(false);
            return;
          }
        }

        const hasRecoveryUrlParams =
          typeof window !== 'undefined' &&
          (window.location.hash.includes('type=recovery') ||
            window.location.search.includes('type=recovery'));

        const hasOAuthUrlParams =
          typeof window !== 'undefined' &&
          !hasRecoveryUrlParams &&
          (window.location.hash.includes('access_token') ||
            window.location.search.includes('code='));

        try {
          const wasEphemeral = localStorage.getItem(EPHEMERAL_SESSION_FLAG_KEY) === '1';
          const tabAlive = sessionStorage.getItem(EPHEMERAL_TAB_ALIVE_KEY) === '1';
          if (wasEphemeral && !tabAlive && !hasOAuthUrlParams && !hasRecoveryUrlParams) {
            localStorage.removeItem(EPHEMERAL_SESSION_FLAG_KEY);
            suppressSignOutRedirectRef.current = true;
            await supabase.auth.signOut().catch(() => {});
            return;
          }
          if (wasEphemeral) {
            sessionStorage.setItem(EPHEMERAL_TAB_ALIVE_KEY, '1');
          }
        } catch {
          // Ignore storage restrictions
        }

        const { data } = await supabase.auth.getSession();
        const session = data.session;
        if (!session || cancelled) {
          if (hasRecoveryUrlParams && !cancelled) {
            const expiredMsg =
              'This password reset link is invalid, expired, or has already been used. Please request a new reset email.';
            setAuthError(expiredMsg);
            notify(expiredMsg);
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              try {
                window.history.replaceState({}, '', window.location.pathname || '/');
              } catch {
                // Ignore history restrictions
              }
            }
            setPage('login');
            return;
          }
          if (oauthPromiseRef.current) {
            await oauthPromiseRef.current;
          }
          return;
        }

        if (hasRecoveryUrlParams || isPasswordRecoveryRef.current) {
          isPasswordRecoveryRef.current = true;
          setIsPasswordRecovery(true);
          if (typeof window !== 'undefined' && window.history?.replaceState) {
            try {
              window.history.replaceState({}, '', window.location.pathname || '/');
            } catch {
              // Ignore history restrictions
            }
          }
          setPage('login');
          return;
        }

        await completeOAuthAndRedirect(session, hasOAuthUrlParams);
      } finally {
        if (!cancelled) setAuthInitializing(false);
      }
    };

    void hydrateFromSession();

    const unsubscribeSessionExpired = onSessionExpired(() => {
      if (cancelled || manualAuthInFlightRef.current) return;
      if (currentNavRef.current.page === 'dashboard' || currentUserIdRef.current) {
        suppressSignOutRedirectRef.current = true;
        setCurrentUserId(null);
        setActiveRole(null);
        setState(createEmptyState());
        setActiveDashboardTabState('overview');
        setAuthError('Your session has expired. Please sign in again.');
        setPage('login');
        void supabase.auth.signOut().catch(() => {});
      }
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') {
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        isPasswordRecoveryRef.current = true;
        setIsPasswordRecovery(true);
        if (typeof window !== 'undefined' && window.history?.replaceState) {
          try {
            window.history.replaceState({}, '', window.location.pathname || '/');
          } catch {
            // Ignore history restrictions
          }
        }
        setPage('login');
        return;
      }
      if (event === 'SIGNED_OUT') {
        const wasOnDashboard = currentNavRef.current.page === 'dashboard';
        const shouldRedirectToLogin =
          !manualAuthInFlightRef.current &&
          !suppressSignOutRedirectRef.current &&
          wasOnDashboard;
        suppressSignOutRedirectRef.current = false;
        isPasswordRecoveryRef.current = false;
        setIsPasswordRecovery(false);
        setCurrentUserId(null);
        setActiveRole(null);
        setState(createEmptyState());
        setActiveDashboardTabState('overview');
        if (shouldRedirectToLogin) {
          setAuthError('Your session has expired. Please sign in again.');
          setPage('login');
        }
      } else if (event === 'SIGNED_IN' && session && !manualAuthInFlightRef.current) {
        const isRecovery =
          isPasswordRecoveryRef.current ||
          (typeof window !== 'undefined' &&
            (window.location.hash.includes('type=recovery') ||
              window.location.search.includes('type=recovery')));
        if (isRecovery) {
          isPasswordRecoveryRef.current = true;
          setIsPasswordRecovery(true);
          setPage('login');
          return;
        }
        const isSameUserOnDashboard =
          Boolean(currentUserIdRef.current) &&
          currentUserIdRef.current === session.user?.id &&
          currentNavRef.current.page === 'dashboard';
        if (isSameUserOnDashboard) {
          void bootstrapWorkspace({
            redirectToDashboard: false,
            accessToken: session.access_token,
          });
          return;
        }
        const hasOAuthUrlParams =
          typeof window !== 'undefined' &&
          (window.location.hash.includes('access_token') ||
            window.location.search.includes('code='));
        void completeOAuthAndRedirect(session, hasOAuthUrlParams);
      } else if (event === 'TOKEN_REFRESHED' && session && !manualAuthInFlightRef.current) {
        if (currentUserIdRef.current === session.user?.id) {
          void bootstrapWorkspace({
            redirectToDashboard: false,
            accessToken: session.access_token,
          });
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribeSessionExpired();
      authSub.subscription.unsubscribe();
    };
  }, [bootstrapWorkspace, notify, refreshPublicDirectory]);

  // Supabase Realtime subscriptions for live collaboration when signed in
  useEffect(() => {
    if (!isSupabaseConfigured || !currentUserId) return;

    const scheduleSync = () => {
      if (realtimeTimerRef.current) clearTimeout(realtimeTimerRef.current);
      realtimeTimerRef.current = setTimeout(() => {
        void bootstrapWorkspace();
      }, 650);
    };

    const channel = supabase
      .channel(`univexa-live-${currentUserId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_posts' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_comments' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_join_requests' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'project_join_requests' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'project_members' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'college_announcements' }, scheduleSync)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${currentUserId}`,
        },
        scheduleSync
      )
      .subscribe();

    return () => {
      if (realtimeTimerRef.current) clearTimeout(realtimeTimerRef.current);
      void supabase.removeChannel(channel);
    };
  }, [bootstrapWorkspace, currentUserId]);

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
    setAuthError(null);
    setPage(nextPage === 'register' ? 'login-select' : nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loginAsRole = (
    role: UserRole,
    _customName?: string,
    _customEmail?: string,
    _customCollege?: string,
    _customUsn?: string
  ) => {
    pushNavHistory(currentNavRef.current);
    setActiveRole(role);
    setSelectedAuthRole(role);
    const targetTab =
      pendingAuthTarget && pendingAuthTarget.role === role ? pendingAuthTarget.tab : 'overview';
    setActiveDashboardTabState(targetTab);
    setPendingAuthTarget(null);
    setPage('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const logout = async () => {
    suppressSignOutRedirectRef.current = true;
    navHistoryRef.current = [];
    setNavHistory([]);
    setIsPasswordRecovery(false);
    setAuthError(null);
    setCurrentUserId(null);
    setActiveRole(null);
    setPage('home');
    setActiveDashboardTabState('overview');
    setPendingAuthTarget(null);
    setState(createEmptyState());
    try {
      sessionStorage.removeItem(OAUTH_PENDING_ROLE_KEY);
      sessionStorage.removeItem(EPHEMERAL_TAB_ALIVE_KEY);
    } catch {
      // Ignore
    }
    try {
      localStorage.removeItem(OAUTH_PENDING_ROLE_KEY);
      localStorage.removeItem(EPHEMERAL_SESSION_FLAG_KEY);
    } catch {
      // Ignore
    }
    if (isSupabaseConfigured) {
      await supabase.auth.signOut().catch(() => {});
    }
    void refreshPublicDirectory();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('Logged out.');
  };

  const clearWorkspaceData = () => {
    void bootstrapWorkspace();
    notify('Workspace synced from database.');
  };

  // ---------------- STUDENT & STAFF PROFILE ----------------
  const updateStudentProfile = (updates: Partial<StudentProfile>) => {
    const merged: StudentProfile = { ...state.studentProfile, ...updates };
    setState((prev) => ({
      ...prev,
      studentProfile: merged,
    }));

    void (async () => {
      try {
        const res = await apiFetch<{ studentProfile: StudentProfile }>('/api/student/profile', {
          method: 'PUT',
          body: JSON.stringify({
            name: merged.name,
            rollNo: merged.rollNo,
            college: merged.college,
            branch: merged.branch,
            semester: merged.semester,
            section: merged.section,
            cgpa: merged.cgpa,
            bio: merged.bio,
            skills: merged.skills,
            goals: merged.goals,
          }),
        });
        setState((prev) => ({
          ...prev,
          studentProfile: res.studentProfile,
        }));
        notify('Student profile updated.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to save student profile.');
        void bootstrapWorkspace();
      }
    })();
  };

  const updateStaffProfile = (updates: Partial<StaffProfile>) => {
    const merged = { ...state.staffProfile, ...updates };
    setState((prev) => ({ ...prev, staffProfile: merged }));

    void (async () => {
      try {
        const res = await apiFetch<{ staffProfile: StaffProfile }>('/api/staff/profile', {
          method: 'PUT',
          body: JSON.stringify({
            name: merged.name,
            department: merged.department,
          }),
        });
        setState((prev) => ({ ...prev, staffProfile: res.staffProfile }));
        notify('Staff profile updated.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update staff profile.');
        void bootstrapWorkspace();
      }
    })();
  };

  // ---------------- STUDY MATERIALS ----------------
  const toggleBookmarkMaterial = (id: string) => {
    setState((prev) => ({
      ...prev,
      studyMaterials: prev.studyMaterials.map((m) =>
        m.id === id ? { ...m, bookmarked: !m.bookmarked } : m
      ),
    }));

    void (async () => {
      try {
        const res = await apiFetch<{ bookmarked: boolean }>(`/api/materials/${id}/bookmark`, {
          method: 'POST',
        });
        setState((prev) => ({
          ...prev,
          studyMaterials: prev.studyMaterials.map((m) =>
            m.id === id ? { ...m, bookmarked: res.bookmarked } : m
          ),
        }));
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update bookmark.');
        void bootstrapWorkspace();
      }
    })();
  };

  const downloadMaterial = (id: string) => {
    const target = state.studyMaterials.find((m) => m.id === id);

    void (async () => {
      try {
        const res = await apiFetch<{
          signedUrl: string | null;
          fileName?: string;
          downloads: number;
        }>(`/api/materials/${id}/download-url`, {
          method: 'POST',
        });

        if (res.signedUrl) {
          const link = document.createElement('a');
          link.href = res.signedUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.download = res.fileName || target?.fileName || `${target?.title || 'material'}.pdf`;
          document.body.appendChild(link);
          link.click();
          link.remove();
        } else if (target) {
          const blob = new Blob(
            [
              `${target.title}\nSubject: ${target.subject} (${target.semester})\nType: ${target.resourceType}\nUploaded by: ${target.author} (${target.college})\n\n${target.summary}`,
            ],
            { type: 'text/plain;charset=utf-8' }
          );
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download =
            target.fileName || `${target.title.replace(/[^a-z0-9]+/gi, '_')}.txt`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }

        setState((prev) => ({
          ...prev,
          studyMaterials: prev.studyMaterials.map((m) =>
            m.id === id ? { ...m, downloads: res.downloads } : m
          ),
        }));
        notify('Study resource download started.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to download study material.');
      }
    })();
  };

  const addStudyMaterial = (material: Omit<StudyMaterial, 'id' | 'downloads' | 'uploadedAt'>) => {
    void (async () => {
      try {
        let filePath = material.filePath;
        if (material.fileObj) {
          const uploaded = await uploadSignedFile(
            '/api/materials/upload-url',
            'study-materials',
            material.fileObj
          );
          filePath = uploaded.path;
        } else if (material.fileDataUrl && material.fileName) {
          const converted = await dataUrlToFile(material.fileDataUrl, material.fileName);
          const uploaded = await uploadSignedFile(
            '/api/materials/upload-url',
            'study-materials',
            converted
          );
          filePath = uploaded.path;
        }

        const res = await apiFetch<{ material: StudyMaterial }>('/api/materials', {
          method: 'POST',
          body: JSON.stringify({
            title: material.title,
            subject: material.subject,
            semester: material.semester,
            college: material.college,
            author: material.author,
            authorRole: material.authorRole,
            resourceType: material.resourceType,
            summary: material.summary,
            filePath,
            fileName: material.fileName,
            fileSize: material.fileSize,
            fileMimeType: material.fileMimeType,
          }),
        });

        setState((prev) => ({
          ...prev,
          studyMaterials: [res.material, ...prev.studyMaterials],
        }));
        notify(`Uploaded "${material.title}"`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to upload study material.');
      }
    })();
  };

  const deleteStudyMaterial = (id: string, requesterKey: string): boolean => {
    const target = state.studyMaterials.find((m) => m.id === id);
    if (!target) return false;
    const isOwner =
      (target.ownerKey && (target.ownerKey === requesterKey || target.ownerKey === currentUserId)) ||
      activeRole === 'admin' ||
      activeRole === 'college';
    if (!isOwner) {
      notify('You can only delete study materials uploaded by you.');
      return false;
    }

    setState((prev) => ({
      ...prev,
      studyMaterials: prev.studyMaterials.filter((m) => m.id !== id),
    }));

    void (async () => {
      try {
        await apiFetch(`/api/materials/${id}`, { method: 'DELETE' });
        notify(`Deleted "${target.title}"`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to delete study material.');
        void bootstrapWorkspace();
      }
    })();
    return true;
  };

  const approveStudyMaterial = (id: string) => {
    setState((prev) => ({
      ...prev,
      studyMaterials: prev.studyMaterials.map((m) => (m.id === id ? { ...m, approved: true } : m)),
    }));

    void (async () => {
      try {
        await apiFetch(`/api/materials/${id}/approve`, { method: 'POST' });
        notify('Study resource approved.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to approve material.');
        void bootstrapWorkspace();
      }
    })();
  };

  // ---------------- COMMUNITY ----------------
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
    void (async () => {
      try {
        let imagePath: string | undefined;
        let finalImageUrl = post.imageUrl;

        if (post.imageUrl && post.imageUrl.startsWith('data:image/')) {
          const imgFile = await dataUrlToFile(post.imageUrl, `post_${Date.now()}.png`);
          const uploaded = await uploadSignedFile(
            '/api/community/posts/upload-url',
            'community-uploads',
            imgFile
          );
          imagePath = uploaded.path;
          finalImageUrl = uploaded.publicUrl;
        }

        const res = await apiFetch<{ post: CommunityPost }>('/api/community/posts', {
          method: 'POST',
          body: JSON.stringify({
            category: post.category,
            communityId: post.communityId || null,
            communityName: post.communityName || null,
            content: post.content,
            tags: post.tags,
            imagePath: imagePath || null,
            imageUrl: finalImageUrl || null,
          }),
        });

        setState((prev) => ({
          ...prev,
          communityPosts: [res.post, ...prev.communityPosts],
        }));
        notify(`Shared post in ${post.communityName || 'General Discussion'}.`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to publish post.');
      }
    })();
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

    void (async () => {
      try {
        const res = await apiFetch<{ liked: boolean; likes: number }>(`/api/community/posts/${id}/like`, {
          method: 'POST',
        });
        setState((prev) => ({
          ...prev,
          communityPosts: prev.communityPosts.map((p) =>
            p.id === id ? { ...p, likedByMe: res.liked, likes: res.likes } : p
          ),
        }));
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update like.');
        void bootstrapWorkspace();
      }
    })();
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

    void (async () => {
      try {
        const res = await apiFetch<{ shares: number }>(`/api/community/posts/${id}/share`, {
          method: 'POST',
        });
        setState((prev) => ({
          ...prev,
          communityPosts: prev.communityPosts.map((p) =>
            p.id === id ? { ...p, shares: res.shares } : p
          ),
        }));
        notify('Post shared and copied to clipboard.');
      } catch {
        notify('Post copied to clipboard.');
      }
    })();
  };

  const addCommentToPost = (
    postId: string,
    _author: string,
    _college: string,
    text: string,
    _authorEmail?: string
  ) => {
    void (async () => {
      try {
        const res = await apiFetch<{
          comment: {
            id: string;
            author: string;
            authorEmail?: string;
            college: string;
            text: string;
            createdAt: string;
          };
        }>(`/api/community/posts/${postId}/comments`, {
          method: 'POST',
          body: JSON.stringify({ text }),
        });

        setState((prev) => ({
          ...prev,
          communityPosts: prev.communityPosts.map((p) =>
            p.id === postId ? { ...p, comments: [...p.comments, res.comment] } : p
          ),
        }));
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to post reply.');
      }
    })();
  };

  const createCommunityGroup = (
    group: Omit<CommunityGroup, 'id' | 'membersCount' | 'joined'> & { joined?: boolean }
  ) => {
    void (async () => {
      try {
        const res = await apiFetch<{ group: CommunityGroup }>('/api/community/groups', {
          method: 'POST',
          body: JSON.stringify({
            name: group.name,
            category: group.category,
            description: group.description,
          }),
        });
        setState((prev) => ({
          ...prev,
          communities: [res.group, ...prev.communities],
        }));
        notify(`Community "${group.name}" created.`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to create community.');
      }
    })();
  };

  const deleteCommunityGroup = (
    id: string,
    requesterKey: string,
    requesterEmail?: string
  ): boolean => {
    const target = state.communities.find((g) => g.id === id);
    if (!target) return false;
    const isOwnerByKey =
      Boolean(target.ownerKey) &&
      (target.ownerKey === requesterKey || (currentUserId && target.ownerKey === currentUserId));
    const isOwnerByEmail =
      Boolean(requesterEmail) &&
      Boolean(target.ownerEmail) &&
      target.ownerEmail?.toLowerCase() === requesterEmail?.toLowerCase();

    if (!isOwnerByKey && !isOwnerByEmail && activeRole !== 'admin') {
      notify('You can only delete communities that you created.');
      return false;
    }

    setState((prev) => ({
      ...prev,
      communities: prev.communities.filter((g) => g.id !== id),
      communityPosts: prev.communityPosts.filter((p) => p.communityId !== id),
    }));

    void (async () => {
      try {
        await apiFetch(`/api/community/groups/${id}`, { method: 'DELETE' });
        notify(`Deleted community "${target.name}".`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to delete community.');
        void bootstrapWorkspace();
      }
    })();
    return true;
  };

  const toggleJoinCommunity = (id: string, _userKey?: string) => {
    void (async () => {
      try {
        const res = await apiFetch<{
          action: 'left' | 'requested' | 'already_pending';
          joined: boolean;
          request?: CommunityGroup['joinRequests'] extends Array<infer T> ? T : never;
        }>(`/api/community/groups/${id}/toggle-membership`, {
          method: 'POST',
        });

        if (res.action === 'left') {
          notify('You left the community.');
        } else if (res.action === 'already_pending') {
          notify('Your join request is already pending approval.');
        } else {
          notify('Join request sent to community creator.');
        }
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to update community membership.');
      }
    })();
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
    void (async () => {
      try {
        await apiFetch(`/api/community/groups/${communityId}/join-requests`, {
          method: 'POST',
          body: JSON.stringify({
            applicantName: applicant.applicantName,
            applicantEmail: applicant.applicantEmail || undefined,
            applicantCollege: applicant.applicantCollege,
          }),
        });
        notify('Join request sent to the community creator.');
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to submit join request.');
      }
    })();
    return true;
  };

  const reviewCommunityJoinRequest = (
    communityId: string,
    requestId: string,
    decision: 'Accepted' | 'Rejected',
    _requesterKey: string,
    _requesterEmail?: string
  ): boolean => {
    void (async () => {
      try {
        await apiFetch(`/api/community/groups/${communityId}/requests/${requestId}`, {
          method: 'PATCH',
          body: JSON.stringify({ decision }),
        });
        notify(`Community join request ${decision.toLowerCase()}.`);
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to review join request.');
      }
    })();
    return true;
  };

  // ---------------- PROJECTS ----------------
  const toggleJoinProject = (_id: string) => {
    notify('Submit a join request so the project lead can review and accept your application.');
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
    void (async () => {
      try {
        const res = await apiFetch<{ project: ProjectListing }>('/api/projects', {
          method: 'POST',
          body: JSON.stringify({
            title: project.title,
            domain: project.domain,
            lookingFor: project.lookingFor,
            techStack: project.techStack,
            timeline: project.timeline,
            maxMembers: project.maxMembers,
            description: project.description,
          }),
        });
        setState((prev) => ({
          ...prev,
          projects: [res.project, ...prev.projects],
        }));
        notify(`Created project "${project.title}"`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to create project.');
      }
    })();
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
    if (target.ownerKey !== requesterKey && target.ownerKey !== currentUserId && activeRole !== 'admin') {
      notify('Only the project creator can update this project.');
      return false;
    }

    void (async () => {
      try {
        await apiFetch(`/api/projects/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(updates),
        });
        notify(`Updated "${updates.title}"`);
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update project.');
      }
    })();
    return true;
  };

  const deleteProjectListing = (id: string, requesterKey: string): boolean => {
    const target = state.projects.find((p) => p.id === id);
    if (!target) return false;
    if (target.ownerKey !== requesterKey && target.ownerKey !== currentUserId && activeRole !== 'admin') {
      notify('Only the project creator can delete this project.');
      return false;
    }

    setState((prev) => ({
      ...prev,
      projects: prev.projects.filter((pr) => pr.id !== id),
    }));

    void (async () => {
      try {
        await apiFetch(`/api/projects/${id}`, { method: 'DELETE' });
        notify(`Deleted project "${target.title}"`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to delete project.');
        void bootstrapWorkspace();
      }
    })();
    return true;
  };

  const markProjectCompleted = (id: string, requesterKey: string): boolean => {
    const target = state.projects.find((p) => p.id === id);
    if (!target) return false;
    if (target.ownerKey !== requesterKey && target.ownerKey !== currentUserId && activeRole !== 'admin') {
      notify('Only the project creator can mark this project as completed.');
      return false;
    }

    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((pr) => (pr.id === id ? { ...pr, status: 'Completed' } : pr)),
    }));

    void (async () => {
      try {
        await apiFetch(`/api/projects/${id}/complete`, { method: 'PATCH' });
        notify(`Marked "${target.title}" as Completed.`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to mark project completed.');
        void bootstrapWorkspace();
      }
    })();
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
    void (async () => {
      try {
        await apiFetch(`/api/projects/${projectId}/requests`, {
          method: 'POST',
          body: JSON.stringify({
            message: request.message,
            relevantSkills: request.relevantSkills,
            reason: request.reason,
          }),
        });
        notify('Join request submitted.');
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to submit project request.');
      }
    })();
    return true;
  };

  const reviewProjectJoinRequest = (
    projectId: string,
    requestId: string,
    decision: 'Accepted' | 'Rejected',
    _requesterKey: string
  ): boolean => {
    void (async () => {
      try {
        await apiFetch(`/api/projects/${projectId}/requests/${requestId}`, {
          method: 'PATCH',
          body: JSON.stringify({ decision }),
        });
        notify(`Project join request ${decision.toLowerCase()}.`);
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to review project request.');
      }
    })();
    return true;
  };

  // ---------------- EVENTS & PLACEMENTS ----------------
  const toggleRegisterEvent = (id: string) => {
    void (async () => {
      try {
        const res = await apiFetch<{ registered: boolean; registrations: number }>(
          `/api/events/${id}/register`,
          { method: 'POST' }
        );
        setState((prev) => ({
          ...prev,
          events: prev.events.map((ev) =>
            ev.id === id
              ? {
                  ...ev,
                  registered: res.registered,
                  registrations: res.registrations,
                  registeredByKeys: res.registered
                    ? Array.from(new Set([...(ev.registeredByKeys ?? []), currentUserId || '']))
                    : (ev.registeredByKeys ?? []).filter((k) => k !== currentUserId),
                }
              : ev
          ),
        }));
        notify(res.registered ? 'Registered for event.' : 'Event registration cancelled.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update event registration.');
      }
    })();
  };

  const addPlacementOpportunity = (opp: Omit<PlacementOpportunity, 'id' | 'applied'>) => {
    void (async () => {
      try {
        const res = await apiFetch<{ placement: PlacementOpportunity }>('/api/placements', {
          method: 'POST',
          body: JSON.stringify(opp),
        });
        setState((prev) => ({
          ...prev,
          placements: [res.placement, ...prev.placements],
        }));
        notify(`Published placement opportunity at ${opp.company}.`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to publish placement opportunity.');
      }
    })();
  };

  const applyPlacement = (id: string) => {
    void (async () => {
      try {
        await apiFetch(`/api/placements/${id}/apply`, { method: 'POST' });
        setState((prev) => ({
          ...prev,
          placements: prev.placements.map((pl) => (pl.id === id ? { ...pl, applied: true } : pl)),
        }));
        notify('Application submitted with your Univexa profile.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to submit placement application.');
      }
    })();
  };

  // ---------------- COLLEGE & STAFF MANAGEMENT ----------------
  const updateCollegeProfile = (updates: Partial<CollegeProfile>) => {
    const merged = { ...state.collegeProfile, ...updates };
    setState((prev) => ({ ...prev, collegeProfile: merged }));

    void (async () => {
      try {
        await apiFetch('/api/college/profile', {
          method: 'PUT',
          body: JSON.stringify(merged),
        });
        notify('College information saved.');
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to save college profile.');
      }
    })();
  };

  const addAuthorizedStaff = (staff: Omit<AuthorizedStaff, 'id' | 'status'>) => {
    void (async () => {
      try {
        const res = await apiFetch<{ staff: AuthorizedStaff }>('/api/college/staff', {
          method: 'POST',
          body: JSON.stringify(staff),
        });
        setState((prev) => ({
          ...prev,
          authorizedStaff: [
            res.staff,
            ...prev.authorizedStaff.filter((s) => s.id !== res.staff.id),
          ],
        }));
        notify(`Authorized staff account created for ${staff.name}`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to authorize staff member.');
      }
    })();
  };

  const importAuthorizedStaff = (
    staffList: Array<Omit<AuthorizedStaff, 'id' | 'status'> & { status?: AuthorizedStaff['status'] }>
  ) => {
    if (staffList.length === 0) return;
    void (async () => {
      try {
        const res = await apiFetch<{ count: number }>('/api/college/staff/import', {
          method: 'POST',
          body: JSON.stringify({ staffList }),
        });
        notify(`Uploaded ${res.count} authorized staff records.`);
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to import staff CSV.');
      }
    })();
  };

  const toggleStaffStatus = (id: string) => {
    void (async () => {
      try {
        const res = await apiFetch<{ status: 'Active' | 'Suspended' }>(
          `/api/college/staff/${id}/status`,
          { method: 'PATCH' }
        );
        setState((prev) => ({
          ...prev,
          authorizedStaff: prev.authorizedStaff.map((s) =>
            s.id === id ? { ...s, status: res.status } : s
          ),
        }));
        notify('Staff account status updated.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update staff status.');
      }
    })();
  };

  const addAuthorizedStudent = (student: Omit<AuthorizedStudent, 'id' | 'status'>) => {
    void (async () => {
      try {
        const res = await apiFetch<{ student: AuthorizedStudent }>('/api/college/students', {
          method: 'POST',
          body: JSON.stringify(student),
        });
        setState((prev) => ({
          ...prev,
          authorizedStudents: [
            res.student,
            ...prev.authorizedStudents.filter((s) => s.id !== res.student.id),
          ],
        }));
        notify(`Authorized student account created for ${student.name}`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to authorize student.');
      }
    })();
  };

  const importAuthorizedStudents = (
    studentList: Array<
      Omit<AuthorizedStudent, 'id' | 'status'> & { status?: AuthorizedStudent['status'] }
    >
  ) => {
    if (studentList.length === 0) return;
    void (async () => {
      try {
        const res = await apiFetch<{ count: number }>('/api/college/students/import', {
          method: 'POST',
          body: JSON.stringify({ studentList }),
        });
        notify(`Uploaded ${res.count} authorized student records.`);
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to import students CSV.');
      }
    })();
  };

  const toggleStudentStatus = (id: string) => {
    void (async () => {
      try {
        const res = await apiFetch<{ status: 'Active' | 'Suspended' }>(
          `/api/college/students/${id}/status`,
          { method: 'PATCH' }
        );
        setState((prev) => ({
          ...prev,
          authorizedStudents: prev.authorizedStudents.map((s) =>
            s.id === id ? { ...s, status: res.status } : s
          ),
        }));
        notify('Student account status updated.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update student status.');
      }
    })();
  };

  const addAnnouncement = (ann: Omit<CollegeAnnouncement, 'id' | 'date'>) => {
    void (async () => {
      try {
        const res = await apiFetch<{ announcement: CollegeAnnouncement }>('/api/announcements', {
          method: 'POST',
          body: JSON.stringify(ann),
        });
        setState((prev) => ({
          ...prev,
          announcements: [res.announcement, ...prev.announcements],
        }));
        notify(`Published announcement "${ann.title}"`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to publish announcement.');
      }
    })();
  };

  const addEventHackathon = (
    ev: Omit<EventHackathon, 'id' | 'registrations'> & { registrations?: number }
  ) => {
    void (async () => {
      try {
        let imagePath = ev.imagePath;
        let finalImageUrl = ev.imageUrl;
        if (ev.imageUrl && ev.imageUrl.startsWith('data:image/')) {
          const imgFile = await dataUrlToFile(ev.imageUrl, `event_${Date.now()}.png`);
          const uploaded = await uploadSignedFile('/api/events/upload-url', 'event-images', imgFile);
          imagePath = uploaded.path;
          finalImageUrl = uploaded.publicUrl;
        }

        const res = await apiFetch<{ event: EventHackathon }>('/api/events', {
          method: 'POST',
          body: JSON.stringify({
            ...ev,
            formLink: normalizeSafeExternalUrl(ev.formLink) || null,
            imagePath: imagePath || null,
            imageUrl: finalImageUrl || null,
          }),
        });
        setState((prev) => ({
          ...prev,
          events: [res.event, ...prev.events],
        }));
        notify(`Published "${ev.title}"`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to publish activity.');
      }
    })();
  };

  const updateEventHackathon = (
    id: string,
    updates: Partial<Omit<EventHackathon, 'id' | 'registered' | 'registeredByKeys'>>
  ) => {
    void (async () => {
      try {
        let imagePath = updates.imagePath;
        let finalImageUrl = updates.imageUrl;
        if (updates.imageUrl && updates.imageUrl.startsWith('data:image/')) {
          const imgFile = await dataUrlToFile(updates.imageUrl, `event_${Date.now()}.png`);
          const uploaded = await uploadSignedFile('/api/events/upload-url', 'event-images', imgFile);
          imagePath = uploaded.path;
          finalImageUrl = uploaded.publicUrl;
        }

        await apiFetch(`/api/events/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            ...updates,
            ...(updates.formLink !== undefined
              ? { formLink: normalizeSafeExternalUrl(updates.formLink) || null }
              : {}),
            ...(finalImageUrl !== undefined ? { imageUrl: finalImageUrl || null } : {}),
            ...(imagePath !== undefined ? { imagePath: imagePath || null } : {}),
          }),
        });
        notify('Event details updated.');
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update event.');
      }
    })();
  };

  const addClassStudent = (student: Omit<ClassStudentRecord, 'id'>) => {
    void (async () => {
      try {
        const res = await apiFetch<{ record: ClassStudentRecord }>('/api/staff/class-records', {
          method: 'POST',
          body: JSON.stringify(student),
        });
        setState((prev) => ({
          ...prev,
          classStudents: [res.record, ...prev.classStudents],
        }));
        notify(`Added ${student.name} to ${student.classSection}.`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to add student record.');
      }
    })();
  };

  const updateStudentMentorNote = (studentId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      classStudents: prev.classStudents.map((st) =>
        st.id === studentId ? { ...st, mentorNote: note } : st
      ),
    }));

    void (async () => {
      try {
        await apiFetch(`/api/staff/class-records/${studentId}/note`, {
          method: 'PUT',
          body: JSON.stringify({ note }),
        });
        notify('Mentor note saved for student.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to save mentor note.');
        void bootstrapWorkspace();
      }
    })();
  };

  // ---------------- ADMIN GOVERNANCE ----------------
  const addAuthorizedCollege = (college: Omit<PendingCollege, 'id' | 'appliedOn' | 'status'>) => {
    void (async () => {
      try {
        const res = await apiFetch<{ college: PendingCollege }>('/api/admin/colleges', {
          method: 'POST',
          body: JSON.stringify(college),
        });
        setState((prev) => ({
          ...prev,
          pendingColleges: [
            res.college,
            ...prev.pendingColleges.filter((c) => c.id !== res.college.id),
          ],
        }));
        void refreshPublicDirectory();
        notify(`Authorized college account created for ${college.name}`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to authorize college.');
      }
    })();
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
    void (async () => {
      try {
        const res = await apiFetch<{ count: number }>('/api/admin/colleges/import', {
          method: 'POST',
          body: JSON.stringify({ colleges: collegeList }),
        });
        notify(`Uploaded ${res.count} authorized college records.`);
        void refreshPublicDirectory();
        void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to import colleges CSV.');
      }
    })();
  };

  const toggleCollegeStatus = (id: string) => {
    void (async () => {
      try {
        const res = await apiFetch<{ status: PendingCollege['status'] }>(
          `/api/admin/colleges/${id}/status`,
          { method: 'PATCH' }
        );
        setState((prev) => ({
          ...prev,
          pendingColleges: prev.pendingColleges.map((c) =>
            c.id === id ? { ...c, status: res.status } : c
          ),
        }));
        void refreshPublicDirectory();
        notify('College account status updated.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to toggle college status.');
      }
    })();
  };

  const reviewPendingCollege = (
    id: string,
    status: 'Approved' | 'Rejected' | 'Suspended'
  ) => {
    if (status === 'Suspended') {
      toggleCollegeStatus(id);
      return;
    }
    void (async () => {
      try {
        await apiFetch(`/api/admin/colleges/${id}/review`, {
          method: 'PATCH',
          body: JSON.stringify({ decision: status }),
        });
        setState((prev) => ({
          ...prev,
          pendingColleges: prev.pendingColleges.map((c) => (c.id === id ? { ...c, status } : c)),
        }));
        void refreshPublicDirectory();
        notify(`College verification marked ${status}.`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to review college.');
      }
    })();
  };

  const updateUserRoleOrStatus = (
    id: string,
    updates: Pick<PlatformUserRecord, 'status'>
  ) => {
    void (async () => {
      try {
        await apiFetch(`/api/admin/users/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(updates),
        });
        setState((prev) => ({
          ...prev,
          platformUsers: prev.platformUsers.map((u) => (u.id === id ? { ...u, ...updates } : u)),
        }));
        notify('User account updated.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update user.');
      }
    })();
  };

  const moderateReportedItem = (id: string, status: 'Dismissed' | 'Removed') => {
    void (async () => {
      try {
        await apiFetch(`/api/admin/reports/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ action: status }),
        });
        setState((prev) => ({
          ...prev,
          reportedItems: prev.reportedItems.map((r) => (r.id === id ? { ...r, status } : r)),
        }));
        notify(`Reported content marked ${status}.`);
        if (status === 'Removed') void bootstrapWorkspace();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to moderate item.');
      }
    })();
  };

  const reportContent = async (payload: {
    targetType: 'Post' | 'Study Resource' | 'Comment';
    targetId: string;
    title: string;
    reason: string;
    targetAuthor: string;
    excerpt: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      await apiFetch('/api/community/reports', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      notify('Content reported to Admin for moderation.');
      if (activeRole === 'admin') void bootstrapWorkspace();
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to submit content report.';
      notify(msg);
      return { ok: false, error: msg };
    }
  };

  const reportSuspiciousOpportunity = async (report: {
    title: string;
    source: string;
    flagReason: string;
    externalUrl?: string;
    riskLevel: 'High' | 'Medium';
    reportedBy?: string;
  }): Promise<boolean> => {
    try {
      await apiFetch('/api/public/suspicious-opportunities', {
        method: 'POST',
        body: JSON.stringify(report),
      });
      notify('Report sent to Admin for review.');
      if (activeRole === 'admin') void bootstrapWorkspace();
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to send report.');
      return false;
    }
  };

  const reviewSuspiciousOpportunity = (id: string, status: 'Verified Safe' | 'Taken Down') => {
    void (async () => {
      try {
        await apiFetch(`/api/admin/suspicious-opportunities/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ decision: status }),
        });
        setState((prev) => ({
          ...prev,
          suspiciousOpportunities: prev.suspiciousOpportunities.map((o) =>
            o.id === id ? { ...o, status } : o
          ),
        }));
        notify(`Opportunity marked ${status}.`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to review opportunity.');
      }
    })();
  };

  const updatePlatformSettings = (updates: Partial<PlatformSettings>) => {
    setState((prev) => ({
      ...prev,
      platformSettings: { ...prev.platformSettings, ...updates },
    }));

    void (async () => {
      try {
        const res = await apiFetch<{ settings: PlatformSettings }>('/api/admin/settings', {
          method: 'PATCH',
          body: JSON.stringify(updates),
        });
        setState((prev) => ({ ...prev, platformSettings: res.settings }));
        notify('System settings updated.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to save platform settings.');
      }
    })();
  };

  // ---------------- NOTIFICATIONS ----------------
  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    void apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {});
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    void apiFetch('/api/notifications/mark-all-read', { method: 'POST' }).catch(() => {});
  };

  const clearNotifications = () => {
    setState((prev) => ({
      ...prev,
      notifications: [],
    }));
    void apiFetch('/api/notifications', { method: 'DELETE' }).catch(() => {});
  };

  return (
    <AppStateContext.Provider
      value={{
        ...state,
        currentUserId,
        authInitializing,
        isPasswordRecovery,
        setIsPasswordRecovery,
        authError,
        setAuthError,
        publicColleges,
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
        bootstrapWorkspace,
        setManualAuthInFlight,
        setSuppressSignOutRedirect,
        refreshPublicDirectory,
        loginAsRole,
        logout,
        notify,
        dismissToast,
        clearWorkspaceData,
        updateStudentProfile,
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
        updateStaffProfile,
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
        reportContent,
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
