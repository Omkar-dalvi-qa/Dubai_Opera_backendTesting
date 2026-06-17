import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from '../config/env';
import { logger } from '../config/logger';

/** Restrictive Permissions-Policy for API responses (Helmet does not set this header). */
const PERMISSIONS_POLICY =
  'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), interest-cohort=()';

/**
 * Helmet security headers
 */
export function securityMiddleware(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);

  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:', "http://localhost:3001"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  })(req, res, next);
}

/**
 * CORS middleware
 */
export function corsMiddleware(req: Request, _res: Response, next: NextFunction): void {
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      // console.log('origin ====>', origin);
      // console.log('config.CORS_ORIGINS ====>', config.CORS_ORIGINS);
      // console.log('config.CORS_ORIGINS.includes(origin) ====>', config.CORS_ORIGINS.includes(origin));
      if (config.CORS_ORIGINS.includes(origin)) return callback(null, true);
      // console.log('callback(new Error("Not allowed by CORS"), false) ====>');
      logger.warn({ origin }, 'CORS blocked request from unauthorized origin');
      return callback(new Error('Not allowed by CORS'), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-Response-Time',
      /** External distributor / website → `POST /external/...` (see `verifyExternalAccessKey`). */
      'X-Access-Key-Secret',
    ],
    exposedHeaders: ['X-Response-Time'],
    maxAge: 86400,
  })(req, _res, next);
}

const RATE_LIMIT_WINDOW_MS = 60_000;

/**
 * Per-minute rate limiter (separate instance per route = independent bucket per IP per mount).
 */
export function createPerMinuteRateLimiter(maxRequests: number) {
  return rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    max: maxRequests,
    message: {
      success: false,
      message: 'Too many requests from this IP, please try again later.',
      retryAfter: Math.ceil(RATE_LIMIT_WINDOW_MS / 1000),
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger.warn(
        {
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          path: req.path,
          max: maxRequests,
          windowMs: RATE_LIMIT_WINDOW_MS,
        },
        'Rate limit exceeded',
      );

      res.status(429).json({
        success: false,
        message: 'Too many requests from this IP, please try again later.',
        retryAfter: Math.ceil(RATE_LIMIT_WINDOW_MS / 1000),
      });
    },
  });
}

/**
 * Input sanitization middleware
 */
export function sanitizationMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') req.body = sanitizeObject(req.body);
  if (req.query && typeof req.query === 'object') req.query = sanitizeObject(req.query) as any;
  next();
}

function sanitizeObject(obj: unknown): any {
  if (typeof obj === 'string') {
    return obj
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .replace(/eval\s*\(/gi, '')
      .replace(/expression\s*\(/gi, '')
      .trim();
  }
  if (Array.isArray(obj)) return obj.map(sanitizeObject);
  if (obj && typeof obj === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) sanitized[key] = sanitizeObject(value);
    return sanitized;
  }
  return obj;
}
