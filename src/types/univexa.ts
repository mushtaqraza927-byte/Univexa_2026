export type UserRole = 'student' | 'college' | 'staff' | 'admin';

export type AppPage =
  | 'home'
  | 'login-select'
  | 'login'
  | 'register'
  | 'explorer-community'
  | 'explorer-career'
  | 'dashboard';

export interface SkillItem {
  name: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
}

export interface CareerGoal {
  id: string;
  title: string;
  targetCompany: string;
  timeline: string;
  progress: number;
}

export interface StudentProfile {
  name: string;
  email: string;
  college: string;
  branch: string;
  semester: string;
  section: string;
  rollNo: string;
  cgpa: string;
  bio: string;
  skills: SkillItem[];
  goals: CareerGoal[];
}

export interface StudyMaterial {
  id: string;
  title: string;
  subject: string;
  semester: string;
  college: string;
  author: string;
  authorRole: 'Student' | 'Staff' | 'College';
  ownerKey?: string;
  resourceType: 'PDF Notes' | 'Question Bank' | 'Lab Manual' | 'Syllabus Copy';
  uploadedAt: string;
  downloads: number;
  approved: boolean;
  summary: string;
  bookmarked?: boolean;
  fileName?: string;
  fileSize?: number;
  fileMimeType?: string;
  filePath?: string;
  fileDataUrl?: string;
  fileObj?: File;
}

export interface CommunityComment {
  id: string;
  author: string;
  authorEmail?: string;
  college: string;
  text: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  author: string;
  authorEmail: string;
  college: string;
  category: 'General Discussion' | 'Colleges' | 'Projects' | 'Discussions';
  communityId?: string;
  communityName?: string;
  content: string;
  tags: string[];
  imageUrl?: string;
  imagePath?: string;
  createdAt: string;
  likes: number;
  shares?: number;
  likedByMe?: boolean;
  comments: CommunityComment[];
}

export interface CommunityJoinRequest {
  id: string;
  applicantKey: string;
  applicantName: string;
  applicantEmail: string;
  applicantCollege: string;
  status: 'Pending' | 'Accepted' | 'Rejected';
  createdAt: string;
}

export interface CommunityGroup {
  id: string;
  name: string;
  membersCount: number;
  category: string;
  description: string;
  joined: boolean;
  memberKeys?: string[];
  joinRequests?: CommunityJoinRequest[];
  ownerKey?: string;
  ownerEmail?: string;
  ownerName?: string;
}

export interface RegisteredStudentRecord {
  id: string;
  studentKey: string;
  name: string;
  email: string;
  rollNo: string;
  college: string;
  branch: string;
  semester: string;
  section: string;
  cgpa: string;
  bio: string;
  skills: SkillItem[];
  eventsJoinedCount?: number;
  registeredAt: string;
}

export interface ProjectTeamMember {
  memberKey: string;
  name: string;
  email: string;
  college: string;
  role: string;
  joinedAt: string;
}

export interface ProjectJoinRequest {
  id: string;
  applicantKey: string;
  applicantName: string;
  applicantEmail: string;
  applicantCollege: string;
  message: string;
  relevantSkills: string;
  reason: string;
  status: 'Pending' | 'Accepted' | 'Rejected';
  createdAt: string;
}

export interface ProjectListing {
  id: string;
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
  teamSize: string;
  description: string;
  status: 'Active' | 'Completed';
  members: ProjectTeamMember[];
  joinRequests: ProjectJoinRequest[];
  createdAt: string;
  joined?: boolean;
}

export type OpportunityScope = 'Inter-College' | 'Intra-College';

export interface EventHackathon {
  id: string;
  title: string;
  organizer: string;
  type: 'Hackathon' | 'Webinar' | 'Workshop' | 'College Fest' | 'Tech Talk';
  scope?: OpportunityScope;
  collegeId?: string | null;
  collegeName?: string;
  date: string;
  mode: string;
  registrations: number;
  capacity: number;
  prizeOrOutcome: string;
  registered?: boolean;
  registeredByKeys?: string[];
  formLink?: string;
  imageUrl?: string;
  imagePath?: string;
  description: string;
}

export interface PlacementOpportunity {
  id: string;
  company: string;
  role: string;
  type: 'Internship' | 'Full-Time Placement';
  scope?: OpportunityScope;
  collegeId?: string | null;
  collegeName?: string;
  location: string;
  stipendOrCtc: string;
  deadline: string;
  minCgpa: string;
  requiredSkills: string[];
  verified: boolean;
  applied?: boolean;
}

export interface CollegeProfile {
  name: string;
  code: string;
  location: string;
  accreditation: string;
  website: string;
  placementEmail: string;
  departments: string[];
  about: string;
}

export interface AuthorizedStaff {
  id: string;
  name: string;
  email: string;
  department: string;
  assignedClasses: string[];
  designation: string;
  status: 'Active' | 'Suspended';
}

export interface AuthorizedStudent {
  id: string;
  name: string;
  email: string;
  rollNo: string;
  branch: string;
  semester: string;
  section: string;
  status: 'Active' | 'Suspended';
}

export interface CollegeAnnouncement {
  id: string;
  title: string;
  category: 'General' | 'Placements' | 'Workshops' | 'Academics';
  date: string;
  author: string;
  college?: string;
  summary: string;
}

export interface ClassStudentRecord {
  id: string;
  rollNo: string;
  name: string;
  classSection: string;
  attendancePct: number;
  cgpa: number;
  assignmentsDone: number;
  assignmentsTotal: number;
  careerReadinessPct: number;
  hackathonsJoined: number;
  skills: string[];
  mentorNote: string;
}

export interface PendingCollege {
  id: string;
  name: string;
  location: string;
  appliedOn: string;
  aisheCode: string;
  officialEmail: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Suspended';
}

export interface PlatformUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  status: 'Active' | 'Suspended';
  joinedOn: string;
}

export interface ReportedItem {
  id: string;
  title: string;
  category: 'Post' | 'Study Resource' | 'Comment';
  reportedBy: string;
  reason: string;
  date: string;
  targetAuthor: string;
  excerpt: string;
  status: 'Open' | 'Dismissed' | 'Removed';
}

export interface SuspiciousOpportunity {
  id: string;
  title: string;
  source: string;
  flagReason: string;
  submittedOn: string;
  externalUrl: string;
  riskLevel: 'High' | 'Medium';
  status: 'Under Review' | 'Verified Safe' | 'Taken Down';
  reportedBy?: string;
}

export interface PlatformSettings {
  autoVerifyAishe: boolean;
  requireStaffApprovalForResources: boolean;
  allowCrossCollegeDirectMessages: boolean;
  maxUploadSizeMb: number;
  moderationSensitivity: 'Standard' | 'Strict';
  maintenanceBanner: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
}

export interface StaffProfile {
  name: string;
  email: string;
  department: string;
  college: string;
}

export interface ActivityLogEntry {
  id: string;
  event: string;
  time: string;
}

export interface PublicCollegeItem {
  id: string;
  name: string;
  location: string;
  aisheCode: string;
  accreditation?: string;
}