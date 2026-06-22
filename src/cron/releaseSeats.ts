import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { reservation_item_seat_status, reservation_status } from '@prisma/client';
import * as cron from 'node-cron';

/**
 * Release seats from expired reservations
 * This function finds reservations that have expired (expires_at < current time)
 * and updates their status to EXPIRED, which triggers capacity release via database triggers
 */
export async function releaseExpiredReservations(): Promise<void> {
  try {
    logger.info('Releasing expired reservations');
    const currentDate = new Date();

    // Find all active or on_hold reservations that have expired
    const expiredReservations = await prisma.reservation.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        OR: [
          {
            status: {
              in: [reservation_status.ACTIVE, reservation_status.ON_HOLD],
            },
            expires_at: {
              lt: currentDate,
            },
          },
          {
            status: reservation_status.ON_HOLD,
            reservation_items: {
              some: {
                is_deleted: false,
                is_active: true,
                seat_slot_key: { not: '' },
                seat_status: {
                  in: [reservation_item_seat_status.RESERVED, reservation_item_seat_status.HOLD],
                },
                seat_release_time: {
                  lt: currentDate,
                },
              },
            },
          },
        ],
      },
      select: {
        id: true,
        status: true,
        expires_at: true,
      },
    });

    if (expiredReservations.length === 0) {
      logger.debug('No expired reservations found');
      return;
    }

    logger.info(`Found ${expiredReservations.length} expired reservation(s) to release`);

    // Update all expired reservations to EXPIRED status
    // The database trigger will automatically handle capacity release
    const result = await prisma.reservation.updateMany({
      where: {
        id: {
          in: expiredReservations.map(r => r.id),
        },
      },
      data: {
        status: reservation_status.EXPIRED,
      },
    });

    logger.info(`Successfully released seats from ${result.count} expired reservation(s)`);

    // Log details for monitoring
    if (expiredReservations.length > 0) {
      logger.debug(
        {
          expiredReservationIds: expiredReservations.map(r => r.id),
          count: expiredReservations.length,
        },
        'Expired reservations processed',
      );
    }
  } catch (error) {
    logger.error({ error }, 'Error releasing expired reservations');
  }
}

/**
 * Start the cron job to release expired reservations
 * Runs every 30 seconds using cron syntax
 * Cron format: second minute hour day month day-of-week
 */
export function startReleaseSeatsCron(): cron.ScheduledTask | null {
  logger.info('Starting release seats cron job (runs every 30 seconds)');

  // Run immediately on startup
  releaseExpiredReservations();

  // Schedule cron job to run every 30 seconds
  // Cron syntax: */30 * * * * * means every 30 seconds
  const cronExpression = '*/30 * * * * *';
  const task = cron.schedule(
    cronExpression,
    () => {
      releaseExpiredReservations();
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
