import { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger';
import { config } from '../config/env';

/**
 * Custom error class for application-specific errors
 * Provides structured error handling with proper status codes
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly timestamp: string;

  /**
   * Creates a new application error
   * @param message - Error message
   * @param statusCode - HTTP status code
   * @param isOperational - Whether this is an operational error
   */
  constructor(message: string, statusCode: number = 500, isOperational: boolean = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Legacy alias for backward compatibility
 */
export const CustomError = AppError;

/**
 * Global error handler middleware
 * Handles all errors in the application with proper logging and response formatting
 * @param error - Error object
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function errorHandler(error: Error, req: Request, res: Response, _next: NextFunction): void {
  const { statusCode = 500, message, stack } = error as AppError;

  // Log error with context
  logger.error(
    {
      error: {
        message,
        stack: config.IS_DEVELOPMENT ? stack : undefined,
        statusCode,
        timestamp: new Date().toISOString(),
      },
      request: {
        method: req.method,
        url: req.url,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        body: config.IS_DEVELOPMENT ? req.body : undefined,
      },
    },
    'Application error occurred',
  );

  // Don't leak error details in production
  const isDevelopment = config.IS_DEVELOPMENT;
  const errorMessage = isDevelopment ? message : 'Internal Server Error';
  const errorStack = isDevelopment ? stack : undefined;

  res.status(statusCode).json({
    success: false,
    message: errorMessage,
    ...(errorStack && { stack: errorStack }),
    ...(isDevelopment && {
      timestamp: new Date().toISOString(),
      path: req.path,
    }),
  });
}

/**
 * Async error wrapper middleware
 * Wraps async route handlers to catch and forward errors to the error handler
 * @param fn - Async function to wrap
 * @returns Wrapped function with error handling
 */
export function asyncHandler(fn: Function) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * 404 Not Found handler
 * Handles requests to non-existent routes
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  const error = new AppError(`Route ${req.method} ${req.path} not found`, 404);
  next(error);
}
