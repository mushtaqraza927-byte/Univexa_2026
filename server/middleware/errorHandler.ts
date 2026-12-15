import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ApiError } from '../types/api.ts';

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(process.env.NODE_ENV !== 'production' && err.details ? { details: err.details } : {}),
    });
    return;
  }

  const anyErr = err as { status?: number; statusCode?: number; message?: string; code?: string };
  const statusCode =
    Number(anyErr?.statusCode || anyErr?.status) >= 400 &&
    Number(anyErr?.statusCode || anyErr?.status) < 600
      ? Number(anyErr.statusCode || anyErr.status)
      : 500;

  if (statusCode >= 500) {
    console.error('[Univexa API Error]', err);
  }

  const safeMessage =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'An internal server error occurred.'
      : anyErr?.message || 'Request failed.';

  res.status(statusCode).json({
    error: safeMessage,
    ...(anyErr?.code ? { code: anyErr.code } : {}),
  });
};
