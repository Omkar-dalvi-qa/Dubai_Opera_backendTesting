import { Request, Response, NextFunction } from 'express';
import { accessLogger } from '@/config/logger';

/**
 * Writes one structured line per HTTP request when the response finishes.
 * Destination is month-scoped (see accessLogger in config/logger.ts).
 */
export function accessLogMiddleware(req: Request, res: Response, next: NextFunction): void {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationNs = process.hrtime.bigint() - start;
    const durationMs = Math.round(Number(durationNs) / 1e5) / 10;

    accessLogger.info(
      {
        type: 'http_access',
        method: req.method,
        path: req.originalUrl || req.url,
        statusCode: res.statusCode,
        durationMs,
        contentLength: res.get('content-length'),
        ip: req.ip,
        userAgent: req.get('user-agent'),
      },
      `${req.method} ${req.originalUrl || req.url} ${res.statusCode} ${durationMs}ms`,
    );
  });

  next();
}
