import * as cron from 'node-cron';
import { payment_status } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { sendBookingConfirmedEmail } from '@/utils/bookingConfirmed.email';
import { generateTicketPdf } from '@/utils/generateTicketPdf';
import { generateReceiptPdf } from '@/utils/generateReceiptPdf';

const EMAIL_BATCH_SIZE = 25;
let isProcessing = false;

export async function retryPendingBookingConfirmationEmails(): Promise<void> {
  if (isProcessing) {
    logger.info('Skipped: previous cron still running');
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
        // OR: [
        //   { meta: { equals: Prisma.DbNull } },
        //   {
        //     meta: {
        //       path: ['pos_split_payment'],
        //       not: true,
        //     },
        //   },
        // ],
      },
      orderBy: { id: 'asc' },
      take: EMAIL_BATCH_SIZE,
      select: {
        id: true,
        pdf_generated: true,
        meta: true,
      },
    });

    const eligibleTransactions = pendingTransactions.filter((tx) => {
      const meta = tx.meta;
      if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return true;
      return (meta as Record<string, unknown>)['pos_split_payment'] !== true;
    });

    if (eligibleTransactions.length === 0) {
      logger.info('No pending transactions to send emails');
      return;
    }

    logger.info(`Processing ${eligibleTransactions.length} transactions`);

    for (const tx of eligibleTransactions) {
      try {
        // -------------------------------
        // STEP 0: DB LOCK (prevents duplicate processing across instances)
        // -------------------------------
        const locked = await prisma.transaction_master.updateMany({
          where: {
            id: tx.id,
            email_sent: false,
          },
          data: {}, // no-op update acts as a lock
        });

        if (locked.count === 0) {
          logger.info(`Skipped (already processing): ${tx.id}`);
          continue;
        }

        // -------------------------------
        // STEP 1: Generate PDFs if needed
        // -------------------------------
        if (!tx.pdf_generated) {
          logger.info(`Generating PDFs for transaction ${tx.id}`);

          let ticketError  = false;
          let receiptError = false;

          // Run in parallel
          const [ticketResult, receiptResult] = await Promise.allSettled([
            generateTicketPdf(tx.id).catch(err => {
              ticketError = true;
              logger.error({ error: err, transactionId: tx.id }, 'Ticket PDF generation failed');
              return [] as string[];
            }),
            generateReceiptPdf(tx.id).catch(err => {
              receiptError = true;
              logger.error({ error: err, transactionId: tx.id }, 'Receipt PDF generation failed');
              return [] as string[];
            }),
          ]);

          const anyPdfError = ticketError || receiptError
            || ticketResult.status  === 'rejected'
            || receiptResult.status === 'rejected';

          if (anyPdfError) {
            logger.error(
              { transactionId: tx.id, ticketError, receiptError },
              'PDF generation failed — skipping email, will retry next cycle',
            );
            continue; // ✅ do NOT mark pdf_generated or email_sent — retry next run
          }

          // ✅ Mark PDF as generated only after both succeed
          await prisma.transaction_master.update({
            where: { id: tx.id },
            data:  { pdf_generated: true },
          });

          logger.info(`PDFs generated for transaction ${tx.id}`);
        }

        // -------------------------------
        // STEP 2: Send Email
        // -------------------------------
        await sendBookingConfirmedEmail(tx.id);

        // -------------------------------
        // STEP 3: Single DB update (atomic)
        // -------------------------------
        await prisma.transaction_master.update({
          where: { id: tx.id },
          data: {
            pdf_generated: true,
            email_sent: true,
          },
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
  logger.info('Starting booking confirmation cron (every 10 seconds)');

  // Run immediately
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