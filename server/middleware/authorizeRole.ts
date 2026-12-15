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
