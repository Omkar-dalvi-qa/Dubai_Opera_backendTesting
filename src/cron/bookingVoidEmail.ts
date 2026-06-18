import * as cron from 'node-cron';
import { reservation_status } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { sendBookingVoidEmail } from '@/utils/booking-email';

const EMAIL_BATCH_SIZE = 10;
let isProcessing = false;

export async function retryPendingBookingVoidEmails(): Promise<void> {
  if (isProcessing) {
    logger.info('Skipped: previous void email cron still running');
    return;
  }

  const smtpCred = await prisma.organization.findFirst({
    where: { id: 1 },
    select: {
      smtp_host: true,
      smtp_password: true,
      smtp_from_email: true,
      smtp_from_name: true,
    },
  });

  const senderEmail = smtpCred?.smtp_from_email;

  if (!senderEmail) {
    // logger.info('SMTP host not configured. Cannot send email.');
    return;
  }

  isProcessing = true;

  try {
    const pendingReservations = await prisma.reservation.findMany({
      where: {
        is_deleted: false,
        customer_id: { not: null },
        email_sent: false,
        status: reservation_status.CANCELLED,
      },
      orderBy: { id: 'asc' },
      take: EMAIL_BATCH_SIZE,
      select: {
        id: true,
        order_number: true,
        email_sent: true,
      },
    });

    if (pendingReservations.length === 0) {
      // logger.info('No pending void reservations to send emails');
      return;
    }

    // logger.info(`Processing ${pendingReservations.length} void reservations`);

    for (const reservation of pendingReservations) {
      try {
        await sendBookingVoidEmail(
          reservation.order_number,
          'Booking Cancelled'
        );

        // logger.info(`Void email sent for order ${reservation.order_number}`);
      } catch (error: any) {
        // logger.error(
        //   { error: error?.message ?? error, orderNumber: reservation.order_number },
        //   'Void email send failed for order',
        // );
      }
    }
  } catch (error: any) {
    // logger.error({ error: error.message }, 'Void email cron batch failed');
  } finally {
    isProcessing = false;
  }
}

export function startBookingVoidEmailCron(): cron.ScheduledTask | null {
  // logger.info('Starting booking void email cron (every 10 seconds)');

  // Run immediately on startup
  retryPendingBookingVoidEmails();

  const task = cron.schedule(
    '*/10 * * * * *',
    () => {
      retryPendingBookingVoidEmails();
    },
    { timezone: 'UTC' },
  );

  return task;
}