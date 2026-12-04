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
  activeUserEmail?: string;
}

const LEGACY_STORAGE_KEY = 'univexa_frontend_state_v1';
const STORAGE_KEY = 'univexa_frontend_state_v2';

const getInitialPersistedState = (): PersistedState => {
  const defaults: PersistedState = {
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
    activeUserEmail: '',
  };
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        ...defaults,
        ...parsed,
        studentProfile: {
          ...INITIAL_STUDENT_PROFILE,
          ...(parsed.studentProfile || {}),
        },
        staffProfile: {
          ...INITIAL_STAFF_PROFILE,
          ...(parsed.staffProfile || {}),
        },
        collegeProfile: {
          ...INITIAL_COLLEGE_PROFILE,
          ...(parsed.collegeProfile || {}),
        },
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
        communities: Array.isArray(parsed.communities) ? parsed.communities : defaults.communities,
        studyMaterials: Array.isArray(parsed.studyMaterials)
          ? parsed.studyMaterials
          : defaults.studyMaterials,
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
  deleteCommunityGroup: (id: string, requesterKey: string) => boolean;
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
  const [activeDashboardTab, setActiveDashboardTab] = useState<string>('overview');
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
      const next: PersistedState = {
        ...prev,
        activeUserEmail: cleanEmail || prev.activeUserEmail || '',
      };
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
      notifications: pushNotification(
        prev,
        'Profile Updated',
        'Your academic identity and profile details were saved.'
      ),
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
    const newGroup: CommunityGroup = {
      ...group,
      id: `cg-${Date.now()}`,
      membersCount: isJoined ? 1 : 1,
      joined: isJoined,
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

  const deleteCommunityGroup = (id: string, requesterKey: string): boolean => {
    const target = state.communities.find((g) => g.id === id);
    if (!target) return false;
    if (!target.ownerKey || target.ownerKey !== requesterKey) {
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

  const toggleJoinCommunity = (id: string) => {
    const target = state.communities.find((g) => g.id === id);
    const nextJoined = target ? !target.joined : true;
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
    if (target) {
      notify(nextJoined ? `Joined "${target.name}".` : `Left "${target.name}".`);
    }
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
      notifications: pushNotification(
        prev,
        'Project Idea Published',
        `Your project "${project.title}" is now visible to intercollege teammates.`
      ),
    }));
    notify(`Published project "${project.title}"`);
  };

  const toggleRegisterEvent = (id: string) => {
    const ev = state.events.find((item) => item.id === id);
    const nextRegistered = ev ? !ev.registered : true;
    setState((prev) => ({
      ...prev,
      events: prev.events.map((item) =>
        item.id === id
          ? {
              ...item,
              registered: !item.registered,
              registrations: item.registered
                ? Math.max(0, item.registrations - 1)
                : item.registrations + 1,
            }
          : item
      ),
      notifications: ev
        ? pushNotification(
            prev,
            nextRegistered ? 'Event Registered' : 'Event Registration Cancelled',
            `${nextRegistered ? 'Registered for' : 'Cancelled registration for'} "${ev.title}".`
          )
        : prev.notifications,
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
      notifications: pushNotification(prev, 'New Campus Announcement', ann.title),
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
      notifications: pushNotification(prev, `New ${ev.type}`, `${ev.title} (${ev.date})`),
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
        deleteStudyMaterial,
        approveStudyMaterial,
        createCommunityPost,
        toggleLikePost,
        shareCommunityPost,
        addCommentToPost,
        createCommunityGroup,
        deleteCommunityGroup,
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
