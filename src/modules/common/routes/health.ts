import { Router } from 'express';
import { healthController } from '../controllers/health';
import { asyncHandler } from '../../../middleware/asyncHandler';

const router = Router();

/**
 * @route GET /health
 * @description Basic health check endpoint
 * @returns {object} 200 - Health status
 * @example GET /health
 */
router.get('/', asyncHandler(healthController.getHealth));

/**
 * @route GET /health/ready
 * @description Readiness probe for Kubernetes/container orchestration
 * @returns {object} 200 - Service is ready
 * @returns {object} 503 - Service is not ready
 * @example GET /health/ready
 */
router.get('/ready', asyncHandler(healthController.getReadiness));

/**
 * @route GET /health/live
 * @description Liveness probe for Kubernetes/container orchestration
 * @returns {object} 200 - Service is alive
 * @example GET /health/live
 */
router.get('/live', asyncHandler(healthController.getLiveness));

export { router as healthRoutes };
