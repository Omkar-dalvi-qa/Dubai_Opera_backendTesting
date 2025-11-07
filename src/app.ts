import express from 'express';
import compression from 'compression';
// Remove unused import
import { logger } from './config/logger';
import {
  securityMiddleware,
  corsMiddleware,
  rateLimiterMiddleware,
  sanitizationMiddleware,
} from './middleware/security';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { healthRoutes } from './modules/common/routes/health';
import rolesRoutes from '@/modules/dashboard/roles/roles.route';
import usersRoutes from '@/modules/dashboard/users/users.route';

/**
 * Express application configuration
 * Sets up middleware, routes, and error handling for enterprise-grade API
 */
const app = express();

// Security middleware (order matters)
app.use(securityMiddleware);
app.use(corsMiddleware);
app.use(rateLimiterMiddleware);

// Compression middleware
app.use(compression() as any);

// Response time header middleware
app.use((_req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    res.set('X-Response-Time', `${duration}ms`);
  });
  next();
});

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Input sanitization
app.use(sanitizationMiddleware);

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  const { method, url, ip } = req;
  const userAgent = req.get('User-Agent') || '';

  logger.info(
    {
      method,
      url,
      ip,
      userAgent,
    },
    'Incoming request',
  );

  // Override res.end to log response
  const originalEnd = res.end;
  res.end = function (this: Response, chunk?: string | Buffer, encoding?: BufferEncoding) {
    const duration = Date.now() - start;
    const { statusCode } = res;

    logger.info(
      {
        method,
        url,
        statusCode,
        duration,
        ip,
      },
      'Request completed',
    );

    originalEnd.call(this, chunk, encoding || 'utf8');
  } as any;

  next();
});

// Health check routes (before auth middleware)
app.use('/health', healthRoutes);

app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/roles', rolesRoutes);

// 404 handler
app.use(notFoundHandler);

// Global error handler (must be last)
app.use(errorHandler);

export { app };
