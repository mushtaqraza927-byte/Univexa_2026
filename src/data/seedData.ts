import {
  ActivityLogEntry,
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
  RegisteredStudentRecord,
  ReportedItem,
  StaffProfile,
  StudentProfile,
  StudyMaterial,
  SuspiciousOpportunity,
} from '../types/univexa';

export const INITIAL_STUDENT_PROFILE: StudentProfile = {
  name: '',
  email: '',
  college: '',
  branch: '',
  semester: '',
  section: '',
  rollNo: '',
  cgpa: '',
  bio: '',
  skills: [],
  goals: [],
};

export const INITIAL_STAFF_PROFILE: StaffProfile = {
  name: '',
  email: '',
  department: '',
  college: '',
};

export const INITIAL_STUDY_MATERIALS: StudyMaterial[] = [];

export const INITIAL_COMMUNITY_POSTS: CommunityPost[] = [];

export const INITIAL_COMMUNITIES: CommunityGroup[] = [];

export const INITIAL_PROJECTS: ProjectListing[] = [];

export const INITIAL_REGISTERED_STUDENTS: RegisteredStudentRecord[] = [];

export const INITIAL_EVENTS: EventHackathon[] = [];

export const INITIAL_PLACEMENTS: PlacementOpportunity[] = [];

export const INITIAL_COLLEGE_PROFILE: CollegeProfile = {
  name: '',
  code: '',
  location: '',
  accreditation: '',
  website: '',
  placementEmail: '',
  departments: [],
  about: '',
};

export const INITIAL_AUTHORIZED_STAFF: AuthorizedStaff[] = [];

export const INITIAL_AUTHORIZED_STUDENTS: AuthorizedStudent[] = [];

export const INITIAL_ANNOUNCEMENTS: CollegeAnnouncement[] = [];

export const INITIAL_CLASS_STUDENTS: ClassStudentRecord[] = [];

export const INITIAL_PENDING_COLLEGES: PendingCollege[] = [];

export const INITIAL_PLATFORM_USERS: PlatformUserRecord[] = [];

export const INITIAL_REPORTED_ITEMS: ReportedItem[] = [];

export const INITIAL_SUSPICIOUS_OPPORTUNITIES: SuspiciousOpportunity[] = [];

export const INITIAL_PLATFORM_SETTINGS: PlatformSettings = {
  autoVerifyAishe: false,
  requireStaffApprovalForResources: true,
  allowCrossCollegeDirectMessages: true,
  maxUploadSizeMb: 25,
  moderationSensitivity: 'Strict',
  maintenanceBanner: '',
};

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

export const INITIAL_ACTIVITY_LOGS: ActivityLogEntry[] = [];
