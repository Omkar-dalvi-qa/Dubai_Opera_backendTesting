import { Request, Response, NextFunction } from 'express';

/**
 * Async error wrapper middleware
 * Wraps async route handlers to catch and forward errors to the error handler
 * This prevents unhandled promise rejections in async route handlers
 */
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
