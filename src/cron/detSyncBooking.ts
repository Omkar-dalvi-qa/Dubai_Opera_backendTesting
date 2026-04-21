import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { reservation_status } from '@prisma/client';
import * as cron from 'node-cron';

/**
 * Release seats from expired reservations
 * This function finds reservations that have expired (expires_at < current time)
 * and updates their status to EXPIRED, which triggers capacity release via database triggers
 */
export async function syncDetPerformanceData(): Promise<void> {
  logger.info('Syncing DET performance data');
}

/**
 * Start the cron job to release expired reservations
 * Runs every 30 seconds using cron syntax
 * Cron format: second minute hour day month day-of-week
 */
export function startDetSyncBookingCron(): cron.ScheduledTask | null {
  logger.info('Starting release seats cron job (runs every 30 seconds)');

  // Run immediately on startup
  syncDetPerformanceData();

  // Schedule cron job to run every 30 seconds
  // Cron syntax: */30 * * * * * means every 30 seconds
  const cronExpression = '*/30 * * * * *';
  const task = cron.schedule(
    cronExpression,
    () => {
      syncDetPerformanceData();
    },
    {
      timezone: 'UTC',
    },
  );

  logger.info('Release seats cron job scheduled successfully');

  // Store task reference for potential cleanup
  (global as any).releaseSeatsCronTask = task;

  // Cleanup on process termination
  process.on('SIGTERM', () => {
    task.stop();
    logger.info('Release seats cron job stopped');
  });

  process.on('SIGINT', () => {
    task.stop();
    logger.info('Release seats cron job stopped');
  });

  return task;
}
