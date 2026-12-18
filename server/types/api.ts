import type { Request } from 'express';

export type UserRole = 'student' | 'college' | 'staff' | 'admin';
export type AccountStatus = 'Active' | 'Suspended' | 'Pending';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  accountStatus: AccountStatus;
  avatarUrl: string | null;
  collegeId: string | null;
  collegeName: string;
  membershipStatus: string | null;
  collegeVerificationStatus?: string | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export class ApiError extends Error {
  statusCode: number;
  code?: string;
  details?: unknown;

  constructor(statusCode: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
