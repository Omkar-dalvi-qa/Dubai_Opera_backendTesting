import * as cron from 'node-cron';
import { Prisma, reservation_status } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { sendBookingConfirmedEmail } from '@/utils/booking-email';
import { generateTicketPdf } from '@/utils/generateTicketPdf';
import { generateReceiptPdf } from '@/utils/generateReceiptPdf';

const EMAIL_BATCH_SIZE = 10;
const EMAIL_JOB_TIMEOUT_MS = 120_000;
const IMP_LOG = true as const;
const EMAIL_CRON_OPERATION = 'retryPendingBookingConfirmationEmails';
let isProcessing = false;

function impEmailFields(impLogKey: string, extra?: Record<string, unknown>) {
  return {
    imp_log: IMP_LOG,
    imp_log_key: impLogKey,
    module: 'external' as const,
    operation: EMAIL_CRON_OPERATION,
    ...extra,
  };
}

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
    // logger.info('Skipped: previous booking confirmation email cron still running');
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
      return;
    }

    // logger.info(`Processing ${pendingReservations.length} reservations`);

    for (const reservation of pendingReservations) {
      let pdfFailureLogged = false;

      try {
        await withTimeout(
          (async () => {
            const orderNumber = reservation.order_number;

            if (!reservation.pdf_generated) {
              const [ticketResult, receiptResult] = await Promise.allSettled([
                generateTicketPdf(orderNumber),
                generateReceiptPdf(orderNumber),
              ]);

              if (ticketResult.status === 'fulfilled') {
                logger.info(
                  {
                    type: 'pdf_generated',
                    ...impEmailFields('external.email.pdf_generated', { orderNumber }),
                  },
                  'PDF generated',
                );
              } else {
                const error = ticketResult.reason;
                pdfFailureLogged = true;
                logger.error(
                  {
                    type: 'pdf_generation_failed',
                    ...impEmailFields('external.email.pdf_generation_failed', { orderNumber }),
                    err: error,
                  },
                  'PDF generation failed',
                );
                void capturePosthogException(error, {
                  ...impEmailFields('external.email.pdf_generation_failed', { orderNumber }),
                  source: 'bookingConfirmedEmail',
                });
                throw error;
              }

              if (receiptResult.status === 'fulfilled') {
                logger.info(
                  {
                    type: 'pdf_generated',
                    ...impEmailFields('external.email.pdf_generated', { orderNumber }),
                  },
                  'PDF generated',
                );
              } else {
                const error = receiptResult.reason;
                pdfFailureLogged = true;
                logger.error(
                  {
                    type: 'pdf_generation_failed',
                    ...impEmailFields('external.email.pdf_generation_failed', { orderNumber }),
                    err: error,
                  },
                  'PDF generation failed',
                );
                void capturePosthogException(error, {
                  ...impEmailFields('external.email.pdf_generation_failed', { orderNumber }),
                  source: 'bookingConfirmedEmail',
                });
                throw error;
              }

              await prisma.reservation.update({
                where: { id: String(reservation.id) },
                data: { pdf_generated: true },
              });
            }

            await sendBookingConfirmedEmail(orderNumber);

            logger.info(
              {
                type: 'external_transaction_email_sent',
                ...impEmailFields('external.email.transaction_email_sent', { orderNumber }),
              },
              'Transaction confirmation email sent',
            );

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
      } catch (error) {
        if (!pdfFailureLogged) {
          logger.error(
            {
              type: 'external_transaction_email_failed',
              ...impEmailFields('external.email.transaction_email_failed', {
                orderNumber: reservation.order_number,
              }),
              err: error,
            },
            'Transaction confirmation email failed',
          );
          void capturePosthogException(error, {
            ...impEmailFields('external.email.transaction_email_failed', {
              orderNumber: reservation.order_number,
            }),
            source: 'bookingConfirmedEmail',
          });
        }

        await releaseClaim(reservation.id);
      }
    }
  } catch (error) {
    logger.error(
      {
        type: 'external_transaction_email_batch_failed',
        ...impEmailFields('external.email.transaction_email_batch_failed'),
        err: error,
      },
      'Transaction confirmation email batch failed',
    );
    void capturePosthogException(error, {
      ...impEmailFields('external.email.transaction_email_batch_failed'),
      source: 'bookingConfirmedEmail',
    });
  } finally {
    isProcessing = false;
  }
}

export function startBookingConfirmedEmailCron(): cron.ScheduledTask | null {
  // logger.info('Starting booking confirmation email cron (every 10 seconds)');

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

  // logger.info('Booking confirmation email cron scheduled successfully');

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
