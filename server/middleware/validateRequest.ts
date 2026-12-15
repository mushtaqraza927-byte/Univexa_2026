import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { ApiError } from '../types/api.ts';

export const validateBody = <T>(schema: ZodSchema<T>) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      next(
        new ApiError(
          400,
          firstIssue?.message || 'Invalid request payload.',
          'VALIDATION_ERROR',
          parsed.error.flatten()
        )
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
};

export const validateQuery = <T>(schema: ZodSchema<T>) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      next(
        new ApiError(
          400,
          firstIssue?.message || 'Invalid query parameters.',
          'VALIDATION_ERROR',
          parsed.error.flatten()
        )
      );
      return;
    }
    req.query = parsed.data as Request['query'];
    next();
  };
};
