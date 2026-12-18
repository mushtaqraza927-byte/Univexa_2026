import type { NextFunction, Response } from 'express';
import { ApiError, type AuthenticatedRequest, type UserRole } from '../types/api.ts';

export const authorizeRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new ApiError(401, 'Authentication required.', 'UNAUTHORIZED'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new ApiError(
          403,
          `Access denied. This action requires one of: ${allowedRoles.join(', ')}.`,
          'FORBIDDEN'
        )
      );
      return;
    }
    next();
  };
};

export const requireActiveCollegeContext = () => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new ApiError(401, 'Authentication required.', 'UNAUTHORIZED'));
      return;
    }
    if (req.user.role === 'admin') {
      next();
      return;
    }
    if (!req.user.collegeId) {
      next(
        new ApiError(
          403,
          'No verified college association found for your account yet.',
          'COLLEGE_REQUIRED'
        )
      );
      return;
    }
    next();
  };
};

export const requireApprovedInstitutionAccess = () => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new ApiError(401, 'Authentication required.', 'UNAUTHORIZED'));
      return;
    }
    if (req.user.role === 'admin') {
      next();
      return;
    }
    if (req.user.role === 'college') {
      if (!req.user.collegeId) {
        next(new ApiError(403, 'Institution registration is required.', 'COLLEGE_REQUIRED'));
        return;
      }
      if (req.user.collegeVerificationStatus === 'Suspended') {
        next(new ApiError(403, 'This institution account is currently suspended by Admin.', 'COLLEGE_SUSPENDED'));
        return;
      }
      if (req.user.collegeVerificationStatus === 'Rejected') {
        next(new ApiError(403, 'This institution verification request was rejected.', 'COLLEGE_REJECTED'));
        return;
      }
      if (req.user.collegeVerificationStatus !== 'Approved' || req.user.membershipStatus !== 'Active') {
        next(new ApiError(403, 'Your institution registration is pending Admin approval.', 'COLLEGE_PENDING'));
        return;
      }
    }
    if (req.user.role === 'staff') {
      if (req.user.membershipStatus === 'Suspended') {
        next(new ApiError(403, 'Your faculty access has been suspended by your institution.', 'STAFF_SUSPENDED'));
        return;
      }
      if (req.user.membershipStatus !== 'Active') {
        next(new ApiError(403, 'Your faculty account is pending authorization from your institution.', 'STAFF_PENDING'));
        return;
      }
      if (req.user.collegeVerificationStatus === 'Suspended' || req.user.collegeVerificationStatus === 'Rejected') {
        next(new ApiError(403, 'Your associated institution is not active.', 'COLLEGE_INACTIVE'));
        return;
      }
    }
    next();
  };
};
