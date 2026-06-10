import { createHash, timingSafeEqual } from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '@/middleware/errorHandler';

function hashValue(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

export function verifyInternalDataHash(req: Request, _res: Response, next: NextFunction): void {
  const expectedRaw = String(process.env['INTERNAL_DATA_API_HASH'] ?? '').trim();
  if (!expectedRaw) {
    next(new AppError('INTERNAL_DATA_API_HASH is not configured', 500));
    return;
  }

  const providedRaw = String(
    req.headers['x-internal-secret'] ?? req.query['secret'] ?? req.query['hash'] ?? '',
  ).trim();

  if (!providedRaw) {
    next(new AppError('Unauthorized', 401));
    return;
  }

  const expected = hashValue(expectedRaw);
  const provided = hashValue(providedRaw);

  if (!timingSafeEqual(expected, provided)) {
    next(new AppError('Unauthorized', 401));
    return;
  }

  next();
}
