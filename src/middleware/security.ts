import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from '../config/env';
// SanitizedObject type not used in this simplified version
import { logger } from '../config/logger';

/**
 * Security middleware configuration
 * Implements comprehensive security headers and CORS protection
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function securityMiddleware(req: Request, _res: Response, next: NextFunction): void {
  // Helmet security headers
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
  })(req, _res, next);
}

/**
 * CORS configuration with enterprise security
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function corsMiddleware(req: Request, _res: Response, next: NextFunction): void {
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, etc.)
      if (!origin) return callback(null, true);
      
      if (config.CORS_ORIGINS.includes(origin)) {
        return callback(null, true);
      }
      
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
    ],
    exposedHeaders: ['X-Response-Time'],
    maxAge: 86400, // 24 hours
  })(req, _res, next);
}

/**
 * Rate limiting middleware with enterprise configuration
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function rateLimiterMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const limiter = rateLimit({
    windowMs: config.RATE_LIMIT.WINDOW_MS,
    max: config.RATE_LIMIT.MAX_REQUESTS,
    message: {
      success: false,
      message: 'Too many requests from this IP, please try again later.',
      retryAfter: Math.ceil(config.RATE_LIMIT.WINDOW_MS / 1000),
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger.warn({
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        path: req.path,
      }, 'Rate limit exceeded');
      
      res.status(429).json({
        success: false,
        message: 'Too many requests from this IP, please try again later.',
        retryAfter: Math.ceil(config.RATE_LIMIT.WINDOW_MS / 1000),
      });
    },
  });

  limiter(req, _res, next);
}

/**
 * Input sanitization middleware
 * Removes potentially dangerous characters and patterns
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function sanitizationMiddleware(req: Request, _res: Response, next: NextFunction): void {
  // Sanitize request body
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  
  // Sanitize query parameters
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query) as any;
  }
  
  next();
}

/**
 * Recursively sanitizes object properties
 * Removes script tags, dangerous characters, and normalizes strings
 * @param obj - Object to sanitize
 * @returns Sanitized object
 */
function sanitizeObject(obj: unknown): any {
  if (typeof obj === 'string') {
    return obj
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Remove script tags
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .replace(/on\w+\s*=/gi, '') // Remove event handlers
      .replace(/eval\s*\(/gi, '') // Remove eval calls
      .replace(/expression\s*\(/gi, '') // Remove CSS expressions
      .trim();
  }
  
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }
  
  if (obj && typeof obj === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      sanitized[key] = sanitizeObject(value);
    }
    return sanitized;
  }
  
  return obj;
}
