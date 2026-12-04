import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_ACTIVITY_LOGS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_AUTHORIZED_STAFF,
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
  ReportedItem,
  StaffProfile,
  StudentProfile,
  StudyMaterial,
  SuspiciousOpportunity,
  UserRole,
} from '../types/univexa';

interface PersistedState {
  studentProfile: StudentProfile;
  staffProfile: StaffProfile;
  studyMaterials: StudyMaterial[];
  communityPosts: CommunityPost[];
  communities: CommunityGroup[];
  projects: ProjectListing[];
  events: EventHackathon[];
  placements: PlacementOpportunity[];
  collegeProfile: CollegeProfile;
  authorizedStaff: AuthorizedStaff[];
  announcements: CollegeAnnouncement[];
  classStudents: ClassStudentRecord[];
  pendingColleges: PendingCollege[];
  platformUsers: PlatformUserRecord[];
  reportedItems: ReportedItem[];
  suspiciousOpportunities: SuspiciousOpportunity[];
  platformSettings: PlatformSettings;
  notifications: NotificationItem[];
  activityLogs: ActivityLogEntry[];
}

const LEGACY_STORAGE_KEY = 'univexa_frontend_state_v1';
const STORAGE_KEY = 'univexa_frontend_state_v2';

const getInitialPersistedState = (): PersistedState => {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as PersistedState;
    }
  } catch {
    // Fallback to clean empty state when storage is unavailable
  }
  return {
    studentProfile: INITIAL_STUDENT_PROFILE,
    staffProfile: INITIAL_STAFF_PROFILE,
    studyMaterials: INITIAL_STUDY_MATERIALS,
    communityPosts: INITIAL_COMMUNITY_POSTS,
    communities: INITIAL_COMMUNITIES,
    projects: INITIAL_PROJECTS,
    events: INITIAL_EVENTS,
    placements: INITIAL_PLACEMENTS,
    collegeProfile: INITIAL_COLLEGE_PROFILE,
    authorizedStaff: INITIAL_AUTHORIZED_STAFF,
    announcements: INITIAL_ANNOUNCEMENTS,
    classStudents: INITIAL_CLASS_STUDENTS,
    pendingColleges: INITIAL_PENDING_COLLEGES,
    platformUsers: INITIAL_PLATFORM_USERS,
    reportedItems: INITIAL_REPORTED_ITEMS,
    suspiciousOpportunities: INITIAL_SUSPICIOUS_OPPORTUNITIES,
    platformSettings: INITIAL_PLATFORM_SETTINGS,
    notifications: INITIAL_NOTIFICATIONS,
    activityLogs: INITIAL_ACTIVITY_LOGS,
  };
};

interface ToastMessage {
  id: string;
  text: string;
}

interface AppContextValue extends PersistedState {
  page: AppPage;
  activeRole: UserRole | null;
  selectedAuthRole: UserRole;
  activeDashboardTab: string;
  toasts: ToastMessage[];
  navigateTo: (page: AppPage, options?: { role?: UserRole; tab?: string }) => void;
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
  approveStudyMaterial: (id: string) => void;
  createCommunityPost: (post: {
    author: string;
    college: string;
    category: CommunityPost['category'];
    content: string;
    tags: string[];
  }) => void;
  toggleLikePost: (id: string) => void;
  addCommentToPost: (postId: string, author: string, college: string, text: string) => void;
  createCommunityGroup: (group: Omit<CommunityGroup, 'id' | 'membersCount' | 'joined'>) => void;
  toggleJoinCommunity: (id: string) => void;
  toggleJoinProject: (id: string) => void;
  addProjectListing: (project: Omit<ProjectListing, 'id' | 'joined'>) => void;
  toggleRegisterEvent: (id: string) => void;
  addPlacementOpportunity: (opp: Omit<PlacementOpportunity, 'id' | 'applied'>) => void;
  applyPlacement: (id: string) => void;

  // College & Staff actions
  updateCollegeProfile: (updates: Partial<CollegeProfile>) => void;
  updateStaffProfile: (updates: Partial<StaffProfile>) => void;
  addAuthorizedStaff: (staff: Omit<AuthorizedStaff, 'id' | 'status'>) => void;
  toggleStaffStatus: (id: string) => void;
  addAnnouncement: (ann: Omit<CollegeAnnouncement, 'id' | 'date'>) => void;
  addEventHackathon: (ev: Omit<EventHackathon, 'id' | 'registrations'>) => void;
  addClassStudent: (student: Omit<ClassStudentRecord, 'id'>) => void;
  updateStudentMentorNote: (studentId: string, note: string) => void;

  // Admin actions
  reviewPendingCollege: (id: string, status: 'Approved' | 'Rejected') => void;
  updateUserRoleOrStatus: (
    id: string,
    updates: Partial<Pick<PlatformUserRecord, 'role' | 'status'>>
  ) => void;
  moderateReportedItem: (id: string, status: 'Dismissed' | 'Removed') => void;
  reviewSuspiciousOpportunity: (id: string, status: 'Verified Safe' | 'Taken Down') => void;
  updatePlatformSettings: (updates: Partial<PlatformSettings>) => void;
  markAllNotificationsRead: () => void;
}

const AppStateContext = createContext<AppContextValue | null>(null);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(getInitialPersistedState);
  const [page, setPage] = useState<AppPage>('home');
  const [activeRole, setActiveRole] = useState<UserRole | null>(null);
  const [selectedAuthRole, setSelectedAuthRole] = useState<UserRole>('student');
  const [activeDashboardTab, setActiveDashboardTab] = useState<string>('overview');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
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

  const navigateTo = (nextPage: AppPage, options?: { role?: UserRole; tab?: string }) => {
    if (options?.role) {
      setSelectedAuthRole(options.role);
    }
    if (options?.tab) {
      setActiveDashboardTab(options.tab);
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
    setActiveRole(role);
    setSelectedAuthRole(role);
    setActiveDashboardTab('overview');

    const cleanName = customName?.trim() || '';
    const cleanEmail = customEmail?.trim() || '';
    const cleanCollege = customCollege?.trim() || '';
    const cleanUsn = customUsn?.trim() || '';

    setState((prev) => {
      const next = { ...prev };
      if (role === 'student') {
        next.studentProfile = {
          ...prev.studentProfile,
          name: cleanName || prev.studentProfile.name,
          email: cleanEmail || prev.studentProfile.email,
          college: cleanCollege || prev.studentProfile.college,
          rollNo: cleanUsn || prev.studentProfile.rollNo,
        };
      } else if (role === 'staff') {
        next.staffProfile = {
          ...prev.staffProfile,
          name: cleanName || prev.staffProfile.name,
          email: cleanEmail || prev.staffProfile.email,
          college: cleanCollege || prev.staffProfile.college,
        };
      } else if (role === 'college') {
        next.collegeProfile = {
          ...prev.collegeProfile,
          name: cleanCollege || cleanName || prev.collegeProfile.name,
          placementEmail: cleanEmail || prev.collegeProfile.placementEmail,
        };
      }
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
    setActiveRole(null);
    setPage('home');
    setActiveDashboardTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('Logged out.');
  };

  const clearWorkspaceData = () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    setState(getInitialPersistedState());
    notify('All saved workspace data cleared.');
  };

  const updateStudentProfile = (updates: Partial<StudentProfile>) => {
    setState((prev) => ({
      ...prev,
      studentProfile: { ...prev.studentProfile, ...updates },
    }));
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
    setState((prev) => ({
      ...prev,
      studyMaterials: prev.studyMaterials.map((m) =>
        m.id === id ? { ...m, downloads: m.downloads + 1 } : m
      ),
    }));
    notify('Study resource prepared for download.');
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
    }));
    notify(`Uploaded "${material.title}"`);
  };

  const approveStudyMaterial = (id: string) => {
    setState((prev) => ({
      ...prev,
      studyMaterials: prev.studyMaterials.map((m) => (m.id === id ? { ...m, approved: true } : m)),
      activityLogs: appendActivity(prev, 'Approved a study resource for college catalog'),
    }));
    notify('Study resource approved.');
  };

  const createCommunityPost = (post: {
    author: string;
    college: string;
    category: CommunityPost['category'];
    content: string;
    tags: string[];
  }) => {
    const newPost: CommunityPost = {
      id: `cp-${Date.now()}`,
      author: post.author,
      college: post.college,
      category: post.category,
      content: post.content,
      tags: post.tags,
      createdAt: 'Just now',
      likes: 0,
      likedByMe: false,
      comments: [],
    };
    setState((prev) => ({
      ...prev,
      communityPosts: [newPost, ...prev.communityPosts],
      activityLogs: appendActivity(prev, `New community post in ${post.category}`),
    }));
    notify('Published post to Intercollege Community.');
  };

  const toggleLikePost = (id: string) => {
    setState((prev) => ({
      ...prev,
      communityPosts: prev.communityPosts.map((p) =>
        p.id === id
          ? {
              ...p,
              likedByMe: !p.likedByMe,
              likes: p.likedByMe ? p.likes - 1 : p.likes + 1,
            }
          : p
      ),
    }));
  };

  const addCommentToPost = (postId: string, author: string, college: string, text: string) => {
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
                  college,
                  text,
                  createdAt: 'Just now',
                },
              ],
            }
          : p
      ),
    }));
  };

  const createCommunityGroup = (
    group: Omit<CommunityGroup, 'id' | 'membersCount' | 'joined'>
  ) => {
    const newGroup: CommunityGroup = {
      ...group,
      id: `cg-${Date.now()}`,
      membersCount: 1,
      joined: true,
    };
    setState((prev) => ({
      ...prev,
      communities: [newGroup, ...prev.communities],
      activityLogs: appendActivity(prev, `Created community "${group.name}"`),
    }));
    notify(`Created community "${group.name}".`);
  };

  const toggleJoinCommunity = (id: string) => {
    setState((prev) => ({
      ...prev,
      communities: prev.communities.map((g) =>
        g.id === id
          ? {
              ...g,
              joined: !g.joined,
              membersCount: g.joined ? Math.max(0, g.membersCount - 1) : g.membersCount + 1,
            }
          : g
      ),
    }));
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

  const addProjectListing = (project: Omit<ProjectListing, 'id' | 'joined'>) => {
    const newProj: ProjectListing = {
      ...project,
      id: `pr-${Date.now()}`,
      joined: true,
    };
    setState((prev) => ({
      ...prev,
      projects: [newProj, ...prev.projects],
      activityLogs: appendActivity(prev, `Published project "${project.title}"`),
    }));
    notify(`Published project "${project.title}"`);
  };

  const toggleRegisterEvent = (id: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === id
          ? {
              ...ev,
              registered: !ev.registered,
              registrations: ev.registered
                ? Math.max(0, ev.registrations - 1)
                : ev.registrations + 1,
            }
          : ev
      ),
    }));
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
    }));
    notify(`Published placement opportunity at ${opp.company}.`);
  };

  const applyPlacement = (id: string) => {
    setState((prev) => ({
      ...prev,
      placements: prev.placements.map((pl) =>
        pl.id === id ? { ...pl, applied: true } : pl
      ),
    }));
    notify('Application submitted with your Univexa profile.');
  };

  const updateCollegeProfile = (updates: Partial<CollegeProfile>) => {
    setState((prev) => ({
      ...prev,
      collegeProfile: { ...prev.collegeProfile, ...updates },
    }));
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

  const toggleStaffStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      authorizedStaff: prev.authorizedStaff.map((s) =>
        s.id === id ? { ...s, status: s.status === 'Active' ? 'Suspended' : 'Active' } : s
      ),
    }));
    notify('Staff account status updated.');
  };

  const addAnnouncement = (ann: Omit<CollegeAnnouncement, 'id' | 'date'>) => {
    const item: CollegeAnnouncement = {
      ...ann,
      id: `an-${Date.now()}`,
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };
    setState((prev) => ({
      ...prev,
      announcements: [item, ...prev.announcements],
      activityLogs: appendActivity(prev, `Published announcement: "${ann.title}"`),
    }));
    notify(`Published announcement "${ann.title}"`);
  };

  const addEventHackathon = (ev: Omit<EventHackathon, 'id' | 'registrations'>) => {
    const item: EventHackathon = {
      ...ev,
      id: `ev-${Date.now()}`,
      registrations: 0,
    };
    setState((prev) => ({
      ...prev,
      events: [item, ...prev.events],
      activityLogs: appendActivity(prev, `Published ${ev.type}: "${ev.title}"`),
    }));
    notify(`Published "${ev.title}"`);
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

  const reviewPendingCollege = (id: string, status: 'Approved' | 'Rejected') => {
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

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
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
        toasts,
        navigateTo,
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
        approveStudyMaterial,
        createCommunityPost,
        toggleLikePost,
        addCommentToPost,
        createCommunityGroup,
        toggleJoinCommunity,
        toggleJoinProject,
        addProjectListing,
        toggleRegisterEvent,
        addPlacementOpportunity,
        applyPlacement,
        updateCollegeProfile,
        addAuthorizedStaff,
        toggleStaffStatus,
        addAnnouncement,
        addEventHackathon,
        addClassStudent,
        updateStudentMentorNote,
        reviewPendingCollege,
        updateUserRoleOrStatus,
        moderateReportedItem,
        reviewSuspiciousOpportunity,
        updatePlatformSettings,
        markAllNotificationsRead,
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
