import { Prisma, email_resend_reason } from '@prisma/client';
import { prisma } from '@/config/prisma';
// import { sendBookingConfirmedEmail } from '@/utils/booking-email/confirm-email';
import { logProductAudit } from '@/utils/product-audit';

// ─── Types ───────────────────────────────────────────────────────────────────

export type SwapCheckInput = {
  scheduleId: number;
  newStart: string | Date;
  newEnd: string | Date;
};

export type SwapCheckResult = {
  hasOverlap: boolean;
  overlapWith: string | null; // product label of the clashing occurrence
  hasBookings: boolean;
  bookingCount: number; // booking_record rows on this schedule
  reservationCount: number; // distinct reservations
  customerCount: number; // distinct customer emails
};

export type SwapInput = SwapCheckInput & {
  sendEmail?: boolean;
  performedBy?: number | null;
};

export type SwapResult = {
  oldScheduleId: number;
  newScheduleId: number;
  movedReservationItems: number;
  movedBookingRecords: number;
  movedTickets: number;
  emailsSent: number;
};

const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
function dayCodeFromUtcDate(date: Date): string {
  return DAY_CODES[date.getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6];
}

function toDate(value: string | Date): Date {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid date/time supplied');
  }
  return d;
}

// ─── Overlap + booking check ───────────────────────────────────────────────────

/**
 * Validates a proposed new date/time for a schedule and reports the booking impact.
 * Overlap is checked against other products' occurrences on the SAME screen, mirroring
 * the validation already done in ProductService.syncEventConfigs.
 */
export async function checkScheduleSwap(input: SwapCheckInput): Promise<SwapCheckResult> {
  const { scheduleId } = input;
  const newStart = toDate(input.newStart);
  const newEnd = toDate(input.newEnd);

  const schedule = await prisma.schedule.findFirst({
    where: { id: scheduleId, is_deleted: false },
    select: { id: true, product_id: true },
  });
  if (!schedule) {
    throw new Error(`Schedule ${scheduleId} not found`);
  }

  // The occurrence (event_config) for this schedule tells us the screen to check overlap on.
  const eventConfig = await prisma.event_config.findFirst({
    where: { schedule_id: scheduleId, is_deleted: false },
    select: { id: true, screen_id: true },
  });

  let hasOverlap = false;
  let overlapWith: string | null = null;

  if (eventConfig?.screen_id != null) {
    const sameScreenConfigs = await prisma.event_config.findMany({
      where: {
        is_deleted: false,
        screen_id: eventConfig.screen_id,
        product_id: { not: schedule.product_id },
        id: { not: eventConfig.id },
      },
      select: {
        product_id: true,
        product: { select: { name: true } },
        start_datetime: true,
        end_datetime: true,
      },
    });

    const clash = sameScreenConfigs.find((conf) => {
      if (!conf.start_datetime || !conf.end_datetime) return false;
      const existingStart = new Date(conf.start_datetime).getTime();
      const existingEnd = new Date(conf.end_datetime).getTime();
      return newStart.getTime() < existingEnd && newEnd.getTime() > existingStart;
    });

    if (clash) {
      hasOverlap = true;
      overlapWith =
        (clash.product?.name && String(clash.product.name).trim()) ||
        `Product #${clash.product_id}`;
    }
  }

  // Booking impact for this schedule.
  const items = await prisma.reservation_item.findMany({
    where: { schedule_id: scheduleId },
    select: { reservation_id: true },
  });
  const reservationIds = [...new Set(items.map((i) => i.reservation_id))];

  const bookingCount = await prisma.booking_record.count({
    where: { schedule_id: scheduleId, is_deleted: false },
  });

  let customerCount = 0;
  if (reservationIds.length > 0) {
    const reservations = await prisma.reservation.findMany({
      where: { id: { in: reservationIds } },
      select: { email: true, customer: { select: { email: true } } },
    });
    const emails = new Set<string>();
    for (const r of reservations) {
      const e = (r.customer?.email || r.email || '').trim().toLowerCase();
      if (e) emails.add(e);
    }
    customerCount = emails.size;
  }

  return {
    hasOverlap,
    overlapWith,
    hasBookings: bookingCount > 0 || reservationIds.length > 0,
    bookingCount,
    reservationCount: reservationIds.length,
    customerCount,
  };
}

// ─── Swap (move/repoint to a new schedule, cancel the old) ──────────────────────

/**
 * Moves an existing schedule's date/time by creating a NEW schedule row at the target
 * datetime, repointing every schedule-keyed table (config + bookings) to it, updating the
 * denormalized date fields on booking rows/tickets, then deactivating the OLD schedule.
 *
 * All FK repoints happen inside one transaction. Emails are sent AFTER commit so a mail
 * failure never rolls back the swap.
 */
export async function performScheduleSwap(input: SwapInput): Promise<SwapResult> {
  const { scheduleId, sendEmail, performedBy } = input;
  const newStart = toDate(input.newStart);
  const newEnd = toDate(input.newEnd);

  // Block overlap up-front (re-check inside service so direct API callers are guarded too).
  const check = await checkScheduleSwap(input);
  if (check.hasOverlap) {
    throw new Error(
      `Schedule conflict on this screen — overlaps with ${check.overlapWith ?? 'another event'}.`,
    );
  }

  const old = await prisma.schedule.findFirst({
    where: { id: scheduleId, is_deleted: false },
  });
  if (!old) {
    throw new Error(`Schedule ${scheduleId} not found`);
  }

  const { result, affectedOrderNumbers } = await prisma.$transaction(
    async (tx) => {
      // 1. Create the new schedule at the target datetime (copy metadata).
      const created = await tx.schedule.create({
        data: {
          name: old.name,
          business_unit_id: old.business_unit_id,
          product_id: old.product_id,
          days_of_week: dayCodeFromUtcDate(newStart),
          time_slots: old.time_slots,
          start_datetime: newStart,
          end_datetime: newEnd,
          det_performance_code: old.det_performance_code,
          is_active: true,
          is_deleted: false,
        },
        select: { id: true },
      });
      const newId = created.id;

      const where = { schedule_id: scheduleId };

      // 2. Repoint every schedule-keyed CONFIG table to the new schedule.
      await tx.event_config.updateMany({
        where,
        data: { schedule_id: newId, start_datetime: newStart, end_datetime: newEnd },
      });
      await tx.event_pricing_schedule.updateMany({ where, data: { schedule_id: newId } });
      await tx.schedule_capacity_record.updateMany({ where, data: { schedule_id: newId } });
      await tx.schedule_price_card.updateMany({ where, data: { schedule_id: newId } });
      await tx.schedule_price_override.updateMany({ where, data: { schedule_id: newId } });
      await tx.schedule_sale_channel_override.updateMany({ where, data: { schedule_id: newId } });
      await tx.addon_schedule_stock.updateMany({ where, data: { schedule_id: newId } });
      await tx.seats.updateMany({ where, data: { schedule_id: newId } });
      await tx.layout_geometry.updateMany({ where, data: { schedule_id: newId } });
      await tx.screen_layout_override.updateMany({ where, data: { schedule_id: newId } });
      await tx.screen_layout_capacity.updateMany({ where, data: { schedule_id: newId } });
      await tx.voucher_schedule_usage.updateMany({ where, data: { schedule_id: newId } });

      // DET tables (no inter-row id remap needed — we move all rows together).
      await tx.det_event.updateMany({ where, data: { schedule_id: newId } });
      await tx.det_event_category.updateMany({ where, data: { schedule_id: newId } });
      await tx.det_event_section.updateMany({ where, data: { schedule_id: newId } });
      await tx.det_event_price_type.updateMany({ where, data: { schedule_id: newId } });
      await tx.det_event_ticket_price.updateMany({ where, data: { schedule_id: newId } });

      // 3. Repoint BOOKINGS + cascade denormalized date fields.
      const dayCode = dayCodeFromUtcDate(newStart);

      const movedItems = await tx.reservation_item.updateMany({
        where,
        data: {
          schedule_id: newId,
          date: newStart,
          start_time: newStart,
          end_time: newEnd,
        },
      });

      const movedBookings = await tx.booking_record.updateMany({
        where: { schedule_id: scheduleId, is_deleted: false },
        data: {
          schedule_id: newId,
          schedule_date: newStart,
          schedule_day: dayCode,
          schedule_start: newStart,
          schedule_end: newEnd,
        },
      });

      const movedTickets = await tx.ticket.updateMany({
        where,
        data: { schedule_id: newId, valid_from: newStart, valid_until: newEnd },
      });

      // 4. Deactivate (cancel) the OLD schedule.
      await tx.schedule.update({
        where: { id: scheduleId },
        data: { is_active: false, is_deleted: true },
      });

      // 5. Collect affected order numbers for email + audit.
      const items = await tx.reservation_item.findMany({
        where: { schedule_id: newId },
        select: { reservation_id: true },
      });
      const reservationIds = [...new Set(items.map((i) => i.reservation_id))];
      const reservations =
        reservationIds.length > 0
          ? await tx.reservation.findMany({
              where: { id: { in: reservationIds } },
              select: { order_number: true },
            })
          : [];
      const orderNumbers = [
        ...new Set(reservations.map((r) => r.order_number).filter(Boolean)),
      ] as string[];

      // 6. Audit log.
      await tx.schedule_swap_log.create({
        data: {
          product_id: old.product_id,
          old_schedule_id: scheduleId,
          new_schedule_id: newId,
          old_start: old.start_datetime,
          old_end: old.end_datetime,
          new_start: newStart,
          new_end: newEnd,
          affected_reservations: reservationIds.length,
          affected_bookings: movedBookings.count,
          email_requested: Boolean(sendEmail),
          performed_by: performedBy ?? null,
        },
      });

      return {
        result: {
          oldScheduleId: scheduleId,
          newScheduleId: newId,
          movedReservationItems: movedItems.count,
          movedBookingRecords: movedBookings.count,
          movedTickets: movedTickets.count,
          emailsSent: 0,
        } satisfies SwapResult,
        affectedOrderNumbers: orderNumbers,
      };
    },
    { timeout: 120000 },
  );

  // 7. Post-commit: notify customers (isolated per order; failures don't roll back).
  let emailsSent = 0;
  if (sendEmail && affectedOrderNumbers.length > 0) {
    for (const orderNumber of affectedOrderNumbers) {
      try {
        await prisma.reservation.updateMany({
          where: { order_number: orderNumber },
          data: { 
            email_resend_reason: email_resend_reason.SCHEDULE_SWAP,
            email_sent: false,
            pdf_generated: false,
          },
        });
        // await sendBookingConfirmedEmail(orderNumber, { forceResend: true });
        emailsSent += 1;
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[schedule-swap] email failed for ${orderNumber}:`, err);
      }
    }
    await prisma.schedule_swap_log.updateMany({
      where: { new_schedule_id: result.newScheduleId },
      data: { emails_sent: emailsSent },
    });
  }

  // Product activity log (surfaces in Event Details → Logs tab).
  await logProductAudit({
    userId: performedBy ?? null,
    productId: old.product_id,
    action: 'SCHEDULE_SWAP',
    changes: [
      {
        field: 'schedule_start',
        before: old.start_datetime,
        after: newStart,
      },
      {
        field: 'schedule_end',
        before: old.end_datetime,
        after: newEnd,
      },
    ],
    meta: {
      old_schedule_id: result.oldScheduleId,
      new_schedule_id: result.newScheduleId,
      moved_reservations: result.movedReservationItems,
      moved_bookings: result.movedBookingRecords,
      moved_tickets: result.movedTickets,
      email_requested: Boolean(sendEmail),
      emails_sent: emailsSent,
    },
  });

  return { ...result, emailsSent };
}

// Keep Prisma import referenced for typed transaction client if needed later.
export type _TxClient = Prisma.TransactionClient;
