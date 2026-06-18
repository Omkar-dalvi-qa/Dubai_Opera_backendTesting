import * as cron from 'node-cron';
import { Prisma, reservation_status } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { sendBookingConfirmedEmail } from '@/utils/booking-email';
import { generateTicketPdf } from '@/utils/generateTicketPdf';
import { generateReceiptPdf } from '@/utils/generateReceiptPdf';

const EMAIL_BATCH_SIZE = 10;
const EMAIL_JOB_TIMEOUT_MS = 120_000;
let isProcessing = false;

interface ClaimedReservation {
  id: number;
  order_number: string;
  email_sent: boolean;
  pdf_generated: boolean;
  is_swapped: boolean;
  is_partially_cancelled: boolean;
  email_resend_reason: string | null;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new Error(`${label} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function claimPendingReservations(limit: number): Promise<ClaimedReservation[]> {
  const token = `email-${process.pid}-${Date.now()}`;

  return prisma.$transaction(async tx => {
    const rows = await tx.$queryRaw<ClaimedReservation[]>(Prisma.sql`
      SELECT
        id,
        order_number,
        email_sent,
        pdf_generated,
        is_swapped,
        is_partially_cancelled,
        email_resend_reason
      FROM reservation
      WHERE
        is_deleted = false
        AND customer_id IS NOT NULL
        AND email_sent = false
        AND status = ${reservation_status.CONVERTED}
        AND (email_processing = false OR email_processing IS NULL)
      ORDER BY id ASC
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    `);

    if (rows.length === 0) return [];

    const ids = rows.map(r => r.id);

    await tx.$executeRaw(
      Prisma.sql`
        UPDATE reservation
        SET
          email_processing = true,
          email_processing_started_at = NOW(),
          email_processing_token = ${token}
        WHERE id IN (${Prisma.join(ids)})
      `,
    );

    return rows;
  });
}

async function releaseClaim(id: number) {
  await prisma.reservation.update({
    where: { id: String(id) },
    data: {
      email_processing: false,
      email_processing_started_at: null,
      email_processing_token: null,
    },
  });
}

export async function retryPendingBookingConfirmationEmails(): Promise<void> {
  if (isProcessing) {
    logger.info('Skipped: previous booking confirmation email cron still running');
    return;
  }

  isProcessing = true;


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

  try {
    const pendingReservations = await claimPendingReservations(EMAIL_BATCH_SIZE);

    if (pendingReservations.length === 0) {
      // logger.info('No pending reservation to send emails');
      return;
    }

    logger.info(`Processing ${pendingReservations.length} reservations`);

    for (const reservation of pendingReservations) {
      try {
        await withTimeout(
          (async () => {
            if (!reservation.pdf_generated) {
              const [ticketResult, receiptResult] = await Promise.allSettled([
                generateTicketPdf(reservation.order_number),
                generateReceiptPdf(reservation.order_number),
              ]);

              const anyPdfError =
                ticketResult.status === 'rejected' ||
                receiptResult.status === 'rejected';

              if (anyPdfError) {
                throw new Error(`PDF generation failed for ${reservation.order_number}`);
              }

              await prisma.reservation.update({
                where: { id: String(reservation.id) },
                data: { pdf_generated: true },
              });
            }

            await sendBookingConfirmedEmail(reservation.order_number);

            await prisma.reservation.update({
              where: { id: String(reservation.id) },
              data: {
                email_sent: true,
                email_processing: false,
                email_processing_started_at: null,
                email_processing_token: null,
              },
            });
          })(),
          EMAIL_JOB_TIMEOUT_MS,
          `Booking confirmation email for order ${reservation.order_number}`,
        );
      } catch (error: any) {
        logger.error(
          {
            error: error?.message ?? error,
            orderNumber: reservation.order_number,
          },
          'Email send failed for order',
        );

        await releaseClaim(reservation.id);
      }
    }
  } catch (error: any) {
    logger.error({ error: error.message }, 'Cron batch failed');
  } finally {
    isProcessing = false;
  }
}

export function startBookingConfirmedEmailCron(): cron.ScheduledTask | null {
  logger.info('Starting booking confirmation email cron (every 10 seconds)');

  retryPendingBookingConfirmationEmails().catch(error => {
    logger.error(
      { error: error instanceof Error ? error.message : error },
      'Initial booking confirmation email run failed',
    );
  });

  const cronExpression = '*/10 * * * * *';

  const task = cron.schedule(
    cronExpression,
    () => {
      retryPendingBookingConfirmationEmails().catch(error => {
        logger.error(
          { error: error instanceof Error ? error.message : error },
          'Scheduled booking confirmation email run failed',
        );
      });
    },
    {
      timezone: 'UTC',
    },
  );

  logger.info('Booking confirmation email cron scheduled successfully');

  (global as any).bookingConfirmedEmailCronTask = task;

  process.on('SIGTERM', () => {
    task.stop();
    logger.info('Booking confirmation email cron stopped');
  });

  process.on('SIGINT', () => {
    task.stop();
    logger.info('Booking confirmation email cron stopped');
  });

  return task;
}