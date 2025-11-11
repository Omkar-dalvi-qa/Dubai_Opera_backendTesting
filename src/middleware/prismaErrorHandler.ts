// prismaErrorHandler.ts
import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { logger } from '../config/logger';
import { config } from '../config/env';

/**
 * Prisma error handler middleware
 * Should be used **before the general error handler**
 */
export function prismaErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    // Determine affected fields if available
    const target = Array.isArray(err.meta?.['target'])
      ? (err.meta?.['target'] as string[]).join(', ')
      : 'unknown field';

    let message = '';
    switch (err.code) {
      case 'P2002':
        message = `Duplicate value for ${target}.`;
        break;
      case 'P2003':
        message = `Foreign key constraint failed on ${target}.`;
        break;
      case 'P2025':
        message = 'Record not found or already deleted.';
        break;
      default:
        message = `Database error [${err.code}]`;
    }

    // Log the Prisma error
    logger.error(
      {
        error: {
          message,
          code: err.code,
          target,
          type: 'PRISMA_ERROR',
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
      'Prisma error occurred',
    );

    // Respond using res.fail from global response middleware
    res.fail(message, 409, { type: 'PRISMA_ERROR', code: err.code, target });
    return; // end middleware
  }

  // Pass to the general error handler if not a Prisma error
  next(err);
}
