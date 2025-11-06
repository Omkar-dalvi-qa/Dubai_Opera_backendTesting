import { Request, Response } from 'express';
import { prisma } from '../../../config/prisma';
import { getRedis } from '../../../config/redis';
import { getChannel } from '../../../config/rabbitmq';
import { successResponse, errorResponse } from '../../../utils/response';
import { logger } from '../../../config/logger';

/**
 * Health check controller
 * Provides health, readiness, and liveness endpoints for monitoring
 */
export const healthController = {
  /**
   * Basic health check endpoint
   * @param req - Express request object
   * @param res - Express response object
   * @returns Health status response
   */
  async getHealth(_req: Request, res: Response): Promise<void> {
    successResponse(res, { status: 'ok' }, 'Service is healthy');
  },

  /**
   * Readiness probe endpoint
   * Checks if all external services are available and ready
   * @param req - Express request object
   * @param res - Express response object
   * @returns Readiness status response
   */
  async getReadiness(_req: Request, res: Response): Promise<void> {
    try {
      // Check database connection
      await prisma.$queryRaw`SELECT 1`;
      
      // Check Redis connection
      const redis = getRedis();
      await redis.ping();
      
      // Check RabbitMQ connection
      const channel = getChannel();
      await channel.checkQueue('health_check');

      successResponse(res, {
        status: 'ready',
        services: {
          database: 'connected',
          redis: 'connected',
          rabbitmq: 'connected',
        },
        timestamp: new Date().toISOString(),
      }, 'Service is ready');
    } catch (error) {
      logger.error({ error }, 'Readiness check failed');
      errorResponse(res, 'Service is not ready', 503);
    }
  },

  /**
   * Liveness probe endpoint
   * Checks if the service is alive and responding
   * @param req - Express request object
   * @param res - Express response object
   * @returns Liveness status response
   */
  async getLiveness(_req: Request, res: Response): Promise<void> {
    successResponse(res, {
      status: 'alive',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    }, 'Service is alive');
  },
};
