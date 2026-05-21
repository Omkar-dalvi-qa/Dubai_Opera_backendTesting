import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
// import { booking_record } from '@prisma/client';
import * as cron from 'node-cron';
import { detService } from '@/utils/det.service';

/**
 * Release seats from expired reservations
 * This function finds reservations that have expired (expires_at < current time)
 * and updates their status to EXPIRED, which triggers capacity release via database triggers
 */
export async function syncDetCancelBooking(): Promise<void> {
  logger.info('Syncing DET Cancel Booking performance data');

  const allDETSyncBookingRecords = await await prisma.booking_record.findMany({
    where: { det_status: 'DET_COMPLETED', booking_status: 'CANCELLED' },
  });

  // for (const bookingRecord of allDETSyncBookingRecords) {
  if (allDETSyncBookingRecords.length > 0) {
    const bookingRecord = allDETSyncBookingRecords[0];
      if (!bookingRecord) {
        return;
      }

      const allBookingItems = allDETSyncBookingRecords.filter(
        item => item.reservation_id === bookingRecord.reservation_id,
      );
    try {
      

      await prisma.booking_record.updateMany({
        where: {
          id: {
            in: allBookingItems.map(item => item.id),
          },
        },
        data: {
          det_status: 'DET_PROGRESS',
        },
      });

      const reservationItemsGroups = await prisma.reservation_item.findMany({
        include: {
          event_pricing: true,
        },
        where: { id: { in: allBookingItems.map(item => item.reservation_item_id) } },
      });

      console.log('reservationItemsGroups', reservationItemsGroups.length);
      let finalRefundPrice = 0;
      for (const reservationItem of reservationItemsGroups) {
        console.log('reservationItem', reservationItem);
        finalRefundPrice += Number(reservationItem.event_pricing?.price) * 100;
      }
      console.log('finalRefundPrice', finalRefundPrice);

      const payload: any = {
        Seller: 'AOPRA1',
        refunds: [
          {
            Amount: finalRefundPrice,
            MeansOfPayment: 'EXTERNAL',
          },
        ],
      };
      console.log('payload', payload);

      detService.refundOrder(String(bookingRecord.det_order_id), payload);

      await prisma.booking_record.updateMany({
        where: {
          id: {
            in: allBookingItems.map(item => item.id),
          },
        },
        data: {
          det_status: 'DET_CANCELLED',
        },
      });
    } catch (error) {
      logger.error('Error refunding order', error);
      await prisma.booking_record.updateMany({
        where: {
          id: {
            in: allBookingItems.map(item => item.id),
          },
        },
        data: { det_status: 'DET_COMPLETED' },
        });
      }
  }
}

/**
 * Start the cron job to release expired reservations
 * Runs every 30 seconds using cron syntax
 * Cron format: second minute hour day month day-of-week
 */
export function startDetCancelBookingCron(): cron.ScheduledTask | null {
  logger.info('Starting release seats cron job (runs every 30 seconds)');

  // Run immediately on startup
  syncDetCancelBooking();

  // Schedule cron job to run every 30 seconds
  // Cron syntax: */30 * * * * * means every 30 seconds
  const cronExpression = '*/30 * * * * *';
  const task = cron.schedule(
    cronExpression,
    () => {
      syncDetCancelBooking();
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
