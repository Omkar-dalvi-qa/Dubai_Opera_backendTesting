import { Request, Response, NextFunction } from 'express';
import { logger, POSTHOG_SEND } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { DetApiError } from '@/utils/det.service';
// import { config } from '../config/env';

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

function captureAppErrorForPosthog(
  err: Error | AppError,
  req: Request,
  details: { message: string; statusCode: number; errorType: string },
): void {
  void capturePosthogException(err, {
    imp_log: true,
    imp_log_key: `app.error.${details.statusCode}`,
    module: 'middleware',
    source: 'errorHandler',
    type: details.errorType,
    error_message: details.message,
    statusCode: details.statusCode,
    isOperational: err instanceof AppError ? err.isOperational : false,
    method: req.method,
    url: req.originalUrl || req.url,
    ip: req.ip,
  });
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

  const statusCode =
    err instanceof AppError
      ? err.statusCode
      : err instanceof DetApiError
        ? err.statusCode
        : 500;
  // Always expose a non-empty `message` in JSON (clients rely on it in every environment).
  // Stack traces stay development-only below.
  const message =
    typeof err.message === 'string' && err.message.trim().length > 0
      ? err.message
      : 'Internal Server Error';

  logger.error(
    {
      ...POSTHOG_SEND,
      type: 'GENERAL_ERROR',
      imp_log_key: `app.error.${statusCode}`,
      module: 'middleware',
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

  captureAppErrorForPosthog(err, req, {
    message,
    statusCode,
    errorType: 'GENERAL_ERROR',
  });

  res.fail(message, statusCode, {
    type: err instanceof DetApiError ? 'DET_API_ERROR' : 'GENERAL_ERROR',
    ...(err instanceof DetApiError && {
      det_api_response: err.detResponse,
      det_method: err.method,
      det_path: err.path,
    }),
    // ...(isDevelopment && { stack: err.stack }),
  });
}
