/** Load and validate env before routes: upload middleware reads `UPLOAD_MAX_FILE_SIZE_MB` at init. */
import './config/env';
import express from 'express';
import compression from 'compression';
import path from 'path';
import { securityMiddleware, corsMiddleware, sanitizationMiddleware } from './middleware/security';
import { accessLogMiddleware } from '@/middleware/accessLog';
import { errorHandler } from '@/middleware/errorHandler';
import { notFoundHandler } from '@/middleware/notFoundHandler';
import { prismaErrorHandler } from '@/middleware/prismaErrorHandler';
// import { healthRoutes } from '@/modules/common/routes/health';

import routesv1 from './routes/v1/index';
import { responseMiddleware } from '@/middleware/response';
import { getDashboardUploadMaxFileSizeMb } from '@/modules/v1/dashboard/upload/upload.config';

/**
 * Express application configuration
 * Sets up middleware, routes, and error handling for enterprise-grade API
 */
const app = express();

// Trust proxy - required when behind a reverse proxy (nginx, load balancer, etc.)
// This allows Express to correctly identify client IPs from X-Forwarded-For headers.
// If uploads still return 413, raise the proxy limit (e.g. nginx `client_max_body_size`) to match or exceed `UPLOAD_MAX_FILE_SIZE_MB`.
app.set('trust proxy', 1);

// Security middleware (order matters)
app.use(securityMiddleware);
app.use(corsMiddleware);
app.use(accessLogMiddleware);

// Compression middleware
app.use(compression() as any);

// Body parsing (multipart uploads use multer; keep JSON/urlencoded at least as large as file uploads)
const jsonBodyLimitMb = Math.max(15, getDashboardUploadMaxFileSizeMb() + 5);
const jsonParser = express.json({ limit: `${jsonBodyLimitMb}mb` });
const urlencodedParser = express.urlencoded({
  extended: true,
  limit: `${jsonBodyLimitMb}mb`,
});

// GET/HEAD must not run JSON parsers — clients (e.g. Postman) often send invalid JSON bodies on GET.
app.use((req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    return next();
  }
  jsonParser(req, res, err => {
    if (err) {
      return next(err);
    }
    urlencodedParser(req, res, next);
  });
});

// Input sanitization
app.use(sanitizationMiddleware);

// Response middleware
app.use(responseMiddleware as express.RequestHandler);

// Serve static files from public folder
app.use('/uploads', express.static(path.join(process.cwd(), 'public', 'uploads')));

// Health check routes (before auth middleware)
// app.use('/health', healthRoutes);

app.use('/endpoint/v1', routesv1);

// 404 handler
app.use(notFoundHandler);

// Prisma error handler (first)
app.use(prismaErrorHandler);

// Global error handler
app.use(errorHandler);

export { app };
