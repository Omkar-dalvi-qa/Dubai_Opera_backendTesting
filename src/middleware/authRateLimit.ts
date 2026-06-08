import { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { logger } from '@/config/logger';

const WINDOW_MS = 60_000;

function createUserKeyedRateLimiter(options: {
  max: number;
  keyPrefix: string;
  getKey: (req: Request) => string;
  message: string;
}) {
  return rateLimit({
    windowMs: WINDOW_MS,
    max: options.max,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    keyGenerator: (req) => `${options.keyPrefix}:${options.getKey(req)}`,
    handler: (req, res) => {
      logger.warn(
        {
          ip: req.ip,
          path: req.originalUrl,
          key: options.getKey(req),
          max: options.max,
        },
        'Auth rate limit exceeded',
      );

      res.status(429).json({
        success: false,
        message: options.message,
        retryAfter: Math.ceil(WINDOW_MS / 1000),
      });
    },
  });
}

export const authLoginRateLimit = createUserKeyedRateLimiter({
  max: 10,
  keyPrefix: 'login',
  getKey: (req) => req.body.username.toLowerCase().trim(),
  message: 'Too many login attempts. Please try again later.',
});

export const authForgotPasswordRateLimit = createUserKeyedRateLimiter({
  max: 10,
  keyPrefix: 'forgot',
  getKey: (req) => req.body.email_or_username.toLowerCase().trim(),
  message: 'Too many password reset requests. Please try again later.',
});

export const authResetPasswordRateLimit = createUserKeyedRateLimiter({
  max: 10,
  keyPrefix: 'reset',
  getKey: (req) => req.body.token.toLowerCase().trim(),
  message: 'Too many password reset attempts. Please try again later.',
});
