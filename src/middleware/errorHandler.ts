import { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger';
// import { config } from '../config/env';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly timestamp: string;
  public readonly data?: Record<string, unknown>;

  constructor(
    message: string,
    statusCode = 500,
    isOperational = true,
    data?: Record<string, unknown>,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();
    this.data = data;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * General application error handler
 * Should be the last error middleware
 */
function isInvalidJsonBodyError(err: Error): boolean {
  if (!(err instanceof SyntaxError)) {
    return false;
  }
  const parseErr = err as SyntaxError & { status?: number; type?: string };
  return (
    parseErr.type === 'entity.parse.failed' ||
    parseErr.status === 400 ||
    /json/i.test(err.message)
  );
}

export function errorHandler(
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  // const isDevelopment = config.IS_DEVELOPMENT;

  if (isInvalidJsonBodyError(err)) {
    res.fail('Invalid JSON in request body', 400, { type: 'INVALID_JSON' });
    return;
  }

  const statusCode = err instanceof AppError ? err.statusCode : 500;
  // Always expose a non-empty `message` in JSON (clients rely on it in every environment).
  // Stack traces stay development-only below.
  const message =
    typeof err.message === 'string' && err.message.trim().length > 0
      ? err.message
      : 'Internal Server Error';

  logger.error(
    {
      type: 'GENERAL_ERROR',
      // message: err.message,
      // stack: isDevelopment ? err.stack : undefined,
      statusCode,
      request: {
        method: req.method,
        url: req.url,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        // body: isDevelopment ? req.body : undefined,
      },
    },
    'Application error occurred',
  );

  res.fail(message, statusCode, {
    type: 'GENERAL_ERROR',
    ...(err instanceof AppError && err.data ? err.data : {}),
  });
}
