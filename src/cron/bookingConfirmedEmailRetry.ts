import * as cron from 'node-cron';
import { payment_status } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { sendBookingConfirmedEmail } from '@/utils/bookingConfirmed.email';

const EMAIL_RETRY_BATCH_SIZE = 10;
let isProcessing = false;

export async function retryPendingBookingConfirmationEmails(): Promise<void> {
  if (isProcessing) {
    logger.debug('Booking confirmation email retry skipped because previous run is still active');
    return;
  }

  isProcessing = true;

  try {
    const pendingTransactions = await prisma.transaction_master.findMany({
      where: {
        is_deleted: false,
        customer_id: { not: null },
        email_sent: false,
        payment_status: payment_status.PAID,
      },
      orderBy: { id: 'asc' },
      take: EMAIL_RETRY_BATCH_SIZE,
      select: { id: true },
    });

    if (pendingTransactions.length === 0) {
      logger.debug('No pending booking confirmation emails found');
      return;
    }

    logger.info(
      `Retrying booking confirmation emails for ${pendingTransactions.length} transaction(s) in current batch`,
    );

    for (const tx of pendingTransactions) {
      try {
        await sendBookingConfirmedEmail(tx.id);
      } catch (error) {
        logger.error(
          { error, transactionId: tx.id },
          'Failed to retry booking confirmation email for transaction',
        );
      }
    }
  } catch (error) {
    logger.error({ error }, 'Error running booking confirmation email retry batch');
  } finally {
    isProcessing = false;
  }
}

export function startBookingConfirmedEmailRetryCron(): cron.ScheduledTask | null {
  logger.info('Starting booking confirmation email retry cron job (runs every 10 seconds)');

  // Run immediately on startup.
  retryPendingBookingConfirmationEmails();

  const task = cron.schedule(
    '*/10 * * * * *',
    () => {
      retryPendingBookingConfirmationEmails();
    },
    {
      timezone: 'UTC',
    },
  );

  logger.info('Booking confirmation email retry cron job scheduled successfully');

  (global as any).bookingConfirmedEmailRetryCronTask = task;

  process.on('SIGTERM', () => {
    task.stop();
    logger.info('Booking confirmation email retry cron job stopped');
  });

  process.on('SIGINT', () => {
    task.stop();
    logger.info('Booking confirmation email retry cron job stopped');
  });

  return task;
}
