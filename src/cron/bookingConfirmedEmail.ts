import * as cron from 'node-cron';
import { reservation_status } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { sendBookingConfirmedEmail } from '@/utils/booking-email';
import { generateTicketPdf } from '@/utils/generateTicketPdf';
import { generateReceiptPdf } from '@/utils/generateReceiptPdf';

const EMAIL_BATCH_SIZE = 25;
const EMAIL_JOB_TIMEOUT_MS = 120_000;
let isProcessing = false;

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

export async function retryPendingBookingConfirmationEmails(): Promise<void> {
  if (isProcessing) {
    logger.info('Skipped: previous cron still running');
    return;
  }

  isProcessing = true;

  try {
    const pendingReservations = await prisma.reservation.findMany({
      where: {
        is_deleted: false,
        customer_id: { not: null },
        email_sent: false,
        status: reservation_status.CONVERTED,
      },
      orderBy: { id: 'asc' },
      take: EMAIL_BATCH_SIZE,
      select: {
        id: true,
        order_number: true,
        email_sent: true,
        pdf_generated: true,
        is_swapped: true,
        is_partially_cancelled: true,
        email_resend_reason: true,
      },
    });

    if (pendingReservations.length === 0) {
      logger.info('No pending reservation to send emails');
      return;
    }

    logger.info(`Processing ${pendingReservations.length} reservations`);
    console.log(`Processing ${pendingReservations.length} reservations`);

    for (const reservation of pendingReservations) {
      try {
        await withTimeout(
          (async () => {
            if (!reservation.pdf_generated) {
              logger.info(`Generating attachments for order ${reservation.order_number}`);

              let ticketError = false;
              let receiptError = false;

              // Run in parallel
              const [ticketResult, receiptResult] = await Promise.allSettled([
                generateTicketPdf(reservation.order_number).catch(err => {
                  ticketError = true;
                  logger.error(
                    { error: err, orderNumber: reservation.order_number },
                    'Ticket PDF generation failed',
                  );
                  return [] as string[];
                }),
                generateReceiptPdf(reservation.order_number).catch(err => {
                  receiptError = true;
                  logger.error(
                    { error: err, orderNumber: reservation.order_number },
                    'Receipt PDF generation failed',
                  );
                  return [] as string[];
                }),
              ]);

              const anyPdfError =
                ticketError ||
                receiptError ||
                ticketResult.status === 'rejected' ||
                receiptResult.status === 'rejected';

              if (anyPdfError) {
                logger.error(
                  { orderNumber: reservation.order_number, ticketError, receiptError },
                  'Attachments generation failed — skipping email, will retry next cycle',
                );
                return;
              }

              // Mark PDF as generated only after both succeed
              await prisma.reservation.update({
                where: { order_number: reservation.order_number },
                data: { pdf_generated: true },
              });

              logger.info(`Attachments generated for order ${reservation.order_number}`);
            }

            // -------------------------------
            // STEP 2: Send Email
            // -------------------------------

            logger.info(`Sending confirmation email for order ${reservation.order_number}`);
            await sendBookingConfirmedEmail(reservation.order_number);

            logger.info(`Email sent for order ${reservation.order_number}`);
          })(),
          EMAIL_JOB_TIMEOUT_MS,
          `Booking confirmation email for order ${reservation.order_number}`,
        );
      } catch (error: any) {
        console.log(error, 'error' + reservation.order_number);
        logger.error(
          {
            error: error?.message ?? error,
            orderNumber: reservation.order_number,
          },
          'Email send failed for order',
        );
      }
    }
  } catch (error: any) {
    console.log(error, 'error');
    logger.error({ error: error.message }, 'Cron batch failed');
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
