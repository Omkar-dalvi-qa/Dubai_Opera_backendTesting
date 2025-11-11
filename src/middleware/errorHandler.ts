import { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger';
import { config } from '../config/env';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly timestamp: string;

  constructor(message: string, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * General application error handler
 * Should be the last error middleware
 */
export function errorHandler(
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const isDevelopment = config.IS_DEVELOPMENT;
  const statusCode = (err as AppError).statusCode || 500;
  const message =
    isDevelopment || (err as AppError).isOperational ? err.message : 'Internal Server Error';

  logger.error(
    {
      type: 'GENERAL_ERROR',
      message: err.message,
      stack: isDevelopment ? err.stack : undefined,
      statusCode,
      request: {
        method: req.method,
        url: req.url,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        body: isDevelopment ? req.body : undefined,
      },
    },
    'Application error occurred',
  );

  res.fail(message, statusCode, {
    type: 'GENERAL_ERROR',
    ...(isDevelopment && { stack: err.stack }),
  });
}
