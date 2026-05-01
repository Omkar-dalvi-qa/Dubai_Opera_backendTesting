import * as cron from 'node-cron';
import { payment_status } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { Prisma } from '@prisma/client';
import { logger } from '@/config/logger';
import { sendBookingConfirmedEmail } from '@/utils/bookingConfirmed.email';
import { generateTicketPdf } from '@/utils/generateTicketPdf';
import { generateReceiptPdf } from '@/utils/generateReceiptPdf';

const EMAIL_BATCH_SIZE = 50;
let isProcessing = false;

export async function retryPendingBookingConfirmationEmails(): Promise<void> {
  if (isProcessing) {
    logger.debug('Skipped: previous cron still running');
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
        OR: [
          { meta: { equals: Prisma.DbNull } },
          {
            meta: {
              path: ['pos_split_finalize'],
              equals: true,
            },
          },
        ],
      },
      orderBy: { id: 'asc' },
      take: EMAIL_BATCH_SIZE,
      select: {
        id: true,
        pdf_generated: true,
      },
    });

    if (pendingTransactions.length === 0) {
      logger.debug('No pending emails');
      return;
    }

    logger.info(`Processing ${pendingTransactions.length} transactions`);

    for (const tx of pendingTransactions) {
      try {
        // STEP 1: Generate PDFs if not already generated
        if (!tx.pdf_generated) {
          logger.info(`Generating PDF attachments for transaction ${tx.id}`);

          try {
            await generateTicketPdf(tx.id);
            await generateReceiptPdf(tx.id);

            await prisma.transaction_master.update({
              where: { id: tx.id },
              data: { pdf_generated: true },
            });

            logger.info(`PDF attachments generated for transaction ${tx.id}`);
          } catch (pdfError) {
            logger.error(
              { error: pdfError, transactionId: tx.id },
              'PDF generation failed, skipping email',
            );
            continue; // skip email if PDF fails
          }
        }

        // STEP 2: Send Email
        await sendBookingConfirmedEmail(tx.id);

        await prisma.transaction_master.update({
          where: { id: tx.id },
          data: { email_sent: true },
        });

        logger.info(`Email sent for transaction ${tx.id}`);
      } catch (error) {
        logger.error(
          { error, transactionId: tx.id },
          'Failed processing transaction',
        );
      }
    }
  } catch (error) {
    logger.error({ error }, 'Cron batch failed');
  } finally {
    isProcessing = false;
  }
}

export function startBookingConfirmedEmailCron(): cron.ScheduledTask | null {
  logger.info('Starting cron (every 10 seconds)');

  retryPendingBookingConfirmationEmails();

  const task = cron.schedule(
    '*/10 * * * * *',
    () => {
      retryPendingBookingConfirmationEmails();
    },
    { timezone: 'UTC' },
  );

  return task;
}