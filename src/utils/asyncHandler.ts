import { Request, Response, NextFunction } from 'express';

/**
 * Async error wrapper middleware
 * Wraps async route handlers to catch and forward errors to the error handler
 * Prevents unhandled promise rejections in async route handlers
 * @param fn - Async function to wrap
 * @returns Wrapped function with error handling
 */
export function asyncHandler(fn: Function) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
