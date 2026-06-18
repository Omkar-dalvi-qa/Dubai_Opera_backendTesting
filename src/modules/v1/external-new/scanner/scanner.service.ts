import { prisma } from '@/config/prisma';
import {
  AddonRedeemResponse,
  RedeemAddonPayload,
  RedeemBookingsPayload,
  ScannerAddonRedeemError,
  ScannerTicketRedeemError,
  TicketRedeemResponse,
} from './scanner.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { product_type } from '@prisma/client';
import { AppError } from '@/middleware/errorHandler';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { DateTime } from 'luxon';
import { resolveProductTimezone, buildScheduleSlotStart } from '@/utils/business-timezone.helper';
import {
  assertRedeemableWithinScheduleWindow,
  resolveEarliestEventScheduleStart,
} from './scanner.validators';

type ScannerLogContext = {
  operation: string;
  userId?: number;
  barcode?: string;
  orderNumber?: string;
  redeemType?: 'ticket' | 'addon';
};

function logScannerBookingFetched(ctx: ScannerLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'scanner_booking_fetched',
      module: 'scanner',
      operation: ctx.operation,
      userId: ctx.userId,
      ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'Scanner booking fetched',
  );
}

function logScannerBookingFailed(ctx: ScannerLogContext, error: unknown): void {
  logger.error(
    {
      type: 'scanner_booking_failed',
      module: 'scanner',
      operation: ctx.operation,
      userId: ctx.userId,
      ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
      err: error,
    },
    'Scanner booking failed',
  );
  void capturePosthogException(error, {
    module: 'scanner',
    source: 'scanner.service',
    operation: ctx.operation,
    userId: ctx.userId,
    ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
  });
}

function logScannerRedeemSuccess(ctx: ScannerLogContext): void {
  logger.info(
    {
      type: 'scanner_redeem_success',
      module: 'scanner',
      operation: ctx.operation,
      userId: ctx.userId,
      redeemType: ctx.redeemType,
      ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
    },
    'Scanner redeem successful',
  );
}

function logScannerRedeemFailed(ctx: ScannerLogContext, error: unknown, warnOnly = false): void {
  const payload = {
    type: 'scanner_redeem_failed',
    module: 'scanner',
    operation: ctx.operation,
    userId: ctx.userId,
    redeemType: ctx.redeemType,
    ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
    ...(warnOnly ? {} : { err: error }),
  };

  if (warnOnly) {
    logger.warn(payload, 'Scanner redeem failed');
    return;
  }

  logger.error({ ...payload, err: error }, 'Scanner redeem failed');
  void capturePosthogException(error, {
    module: 'scanner',
    source: 'scanner.service',
    operation: ctx.operation,
    userId: ctx.userId,
    redeemType: ctx.redeemType,
    ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
  });
}

function parseJsonNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.map(v => Number(v)).filter(n => Number.isFinite(n));
}

function bookingRecordIncludesAddon(record: { addon_ids: unknown }, addonId: number): boolean {
  return parseJsonNumberArray(record.addon_ids).includes(addonId);
}

function getAddonRedeemQuantityError(
  redeemQuantity: number,
  itemQuantity: number,
  itemRedeemed: number,
): string | null {
  const itemToBeRedeemed = Math.max(itemQuantity - itemRedeemed, 0);

  if (itemQuantity <= 0) {
    return 'No addon quantity found on this order';
  }

  if (itemToBeRedeemed <= 0) {
    return `All addon units are already redeemed (item_quantity: ${itemQuantity}, item_redeemed: ${itemRedeemed})`;
  }

  if (redeemQuantity > itemToBeRedeemed) {
    return `Cannot redeem ${redeemQuantity} unit(s). Only ${itemToBeRedeemed} remaining (item_quantity: ${itemQuantity}, item_redeemed: ${itemRedeemed}, item_to_be_redeemed: ${itemToBeRedeemed})`;
  }

  if (itemRedeemed + redeemQuantity > itemQuantity) {
    return `Redeem quantity exceeds purchased addon units (item_quantity: ${itemQuantity}, item_redeemed: ${itemRedeemed})`;
  }

  return null;
}

function assertAddonRedeemQuantityAllowed(
  redeemQuantity: number,
  itemQuantity: number,
  itemRedeemed: number,
): void {
  const error = getAddonRedeemQuantityError(redeemQuantity, itemQuantity, itemRedeemed);
  if (error) {
    throw new AppError(error, 400);
  }
}

function buildTicketRedeemResponse(
  ticketRecord: Parameters<typeof formatTicketBookingRecord>[0],
  barcode: string,
  redeemed_at?: Date | null,
): TicketRedeemResponse {
  const resolvedRedeemedAt = redeemed_at ?? ticketRecord.redeemed_at;

  return {
    type: 'ticket',
    is_redeemed: true,
    redeemed_at: resolvedRedeemedAt,
    details: formatTicketBookingRecord(
      {
        ...ticketRecord,
        is_redeemed: true,
        redeemed_at: resolvedRedeemedAt,
      },
      barcode,
    ),
  };
}

function buildAddonRedeemResponse(
  details: Awaited<ReturnType<typeof buildAddonDetailsFromBarcode>>,
  redeemed_at?: Date | null,
): AddonRedeemResponse {
  return {
    type: 'addon',
    is_redeemed: details.item_to_be_redeemed === 0,
    redeemed_at: redeemed_at ?? details.addon.redeemed_at,
    details,
  };
}

function formatRedeemedByUser(user: {
  id: number;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
} | null) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    name: [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || null,
  };
}

function formatTicketBookingRecord(
  item: {
    id: number;
    order_number: string | null;
    product_id: number;
    product_name: string;
    business_unit_id: number | null;
    schedule_id: number | null;
    schedule_date: Date | null;
    schedule_start: Date | null;
    schedule_end: Date | null;
    ticket_class_id: number | null;
    ticket_class_name: string | null;
    ticket_type_id: number | null;
    ticket_type_name: string | null;
    seat_id: string | null;
    seat_name: string | null;
    seat_number: string | null;
    zone_name: string | null;
    gate_name: string | null;
    customer_name: string | null;
    customer_email: string | null;
    customer_phone: string | null;
    booking_status: string | null;
    is_redeemed: boolean;
    redeemed_at: Date | null;
  },
  barcode: string,
) {
  return {
    order_number: item.order_number,
    barcode,
    booking_id: item.id,
    product_id: item.product_id,
    product_name: item.product_name,
    business_unit_id: item.business_unit_id,
    schedule_id: item.schedule_id,
    schedule_date: item.schedule_date
      ? DateTime.fromJSDate(item.schedule_date).toFormat('dd-MM-yyyy')
      : null,
    schedule_start: item.schedule_start
      ? DateTime.fromJSDate(item.schedule_start).toFormat('HH:mm')
      : null,
    schedule_end: item.schedule_end
      ? DateTime.fromJSDate(item.schedule_end).toFormat('HH:mm')
      : null,
    ticket_class_id: item.ticket_class_id,
    ticket_class_name: item.ticket_class_name,
    ticket_type_id: item.ticket_type_id,
    ticket_type_name: item.ticket_type_name,
    seat_id: item.seat_id,
    seat_name: item.seat_name,
    seat_number: item.seat_number,
    zone_name: item.zone_name,
    gate_name: item.gate_name,
    customer: {
      name: item.customer_name,
      email: item.customer_email,
      phone: item.customer_phone,
    },
    booking_status: item.booking_status,
    is_redeemed: item.is_redeemed,
    redeemed_at: item.redeemed_at,
  };
}

async function buildAddonDetailsFromBarcode(barcode: string) {
  const normalizedBarcode = String(barcode ?? '').trim();

  const addonRow = await prisma.reservation_item_addons.findFirst({
    where: {
      addon_barcode: normalizedBarcode,
      is_deleted: false,
      is_active: true,
    },
    select: {
      id: true,
      addon_id: true,
      addon_barcode: true,
      quantity: true,
      redeemed_quantity: true,
      is_redeemed: true,
      redeemed_at: true,
      unit_price: true,
      total_price: true,
      reservation_item_id: true,
      addon: {
        select: {
          id: true,
          name: true,
          addon_type: true,
          image_url: true,
        },
      },
      reservation: {
        select: {
          id: true,
          order_number: true,
        },
      },
      redeemedBy: {
        select: {
          id: true,
          username: true,
          first_name: true,
          last_name: true,
        },
      },
      reservation_item: {
        select: {
          layout_seat_id: true,
          ticket_class: { select: { name: true } },
        },
      },
    },
  });

  if (!addonRow) {
    throw new AppError('Addon not found for this barcode', 404);
  }

  const bookingRecord = await prisma.booking_record.findFirst({
    where: {
      reservation_item_id: addonRow.reservation_item_id,
      is_deleted: false,
      is_active: true,
    },
  });

  const item_to_be_redeemed = Math.max(addonRow.quantity - addonRow.redeemed_quantity, 0);
  const seat =
    bookingRecord || addonRow.reservation_item
      ? {
          seat_id:
            addonRow.reservation_item?.layout_seat_id ?? bookingRecord?.seat_id ?? null,
          ticket_class_name:
            addonRow.reservation_item?.ticket_class?.name ??
            bookingRecord?.ticket_class_name ??
            null,
        }
      : null;

  return {
    order_number: addonRow.reservation.order_number,
    barcode: normalizedBarcode,
    reservation_item_addon_id: addonRow.id,
    item_quantity: addonRow.quantity,
    item_redeemed: addonRow.redeemed_quantity,
    item_to_be_redeemed,
    event_name: bookingRecord?.product_name ?? null,
    schedule_date: bookingRecord?.schedule_date
      ? DateTime.fromJSDate(bookingRecord.schedule_date).toFormat('dd-MM-yyyy')
      : null,
    schedule_start: bookingRecord?.schedule_start
      ? DateTime.fromJSDate(bookingRecord.schedule_start).toFormat('HH:mm')
      : null,
    schedule_end: bookingRecord?.schedule_end
      ? DateTime.fromJSDate(bookingRecord.schedule_end).toFormat('HH:mm')
      : null,
    customer: {
      name: bookingRecord?.customer_name ?? null,
      email: bookingRecord?.customer_email ?? null,
      phone: bookingRecord?.customer_phone ?? null,
    },
    seats: seat ? [seat] : [],
    addon: {
      id: addonRow.addon.id,
      name: addonRow.addon.name,
      addon_type: addonRow.addon.addon_type,
      image_url: addonRow.addon.image_url,
      unit_price: Number(addonRow.unit_price ?? 0),
      total_price: Number(addonRow.total_price ?? 0),
      is_redeemed: addonRow.is_redeemed,
      redeemed_at: addonRow.redeemed_at,
      redeemed_by: formatRedeemedByUser(addonRow.redeemedBy),
    },
  };
}

function barcodeLookupCandidates(barcode: string, addonId?: number): string[] {
  const normalized = String(barcode ?? '').trim();
  const candidates = [normalized];

  if (addonId != null && Number.isInteger(addonId) && addonId > 0) {
    const suffix = `-${addonId}`;
    if (normalized.endsWith(suffix)) {
      const ticketBarcode = normalized.slice(0, -suffix.length);
      if (ticketBarcode) {
        candidates.push(ticketBarcode);
      }
    }
  }

  return [...new Set(candidates)];
}

async function resolveOrderNumberFromBarcode(
  barcode: string,
  options?: { addonId?: number },
): Promise<string> {
  const normalized = String(barcode ?? '').trim();
  if (!normalized) {
    throw new AppError('Barcode is required', 400);
  }

  const candidates = barcodeLookupCandidates(normalized, options?.addonId);

  for (const candidate of candidates) {
    const record = await prisma.booking_record.findFirst({
      where: {
        is_deleted: false,
        OR: [
          { internal_barcode: candidate },
          { det_barcode: candidate },
          { order_number: candidate },
        ],
      },
      select: { order_number: true },
      orderBy: { id: 'desc' },
    });

    const orderNumber = String(record?.order_number ?? '').trim();
    if (orderNumber) {
      return orderNumber;
    }
  }

  throw new AppError('Booking not found for this barcode', 404);
}

export async function validateAddonRedeemScheduleWindow(
  reservationId: string,
  orderNumber: string,
  addonId: number,
): Promise<void> {
  const bookingRecords = await prisma.booking_record.findMany({
    where: {
      reservation_id: reservationId,
      order_number: orderNumber,
      is_deleted: false,
      is_active: true,
      is_addon_purchased: true,
      product_type: product_type.EVENT,
    },
    select: {
      schedule_date: true,
      schedule_start: true,
      schedule_end: true,
      product_id: true,
      addon_ids: true,
    },
  });

  const matchingRecords = bookingRecords.filter(record =>
    bookingRecordIncludesAddon(record, addonId),
  );

  if (!matchingRecords.length) {
    throw new AppError('Addon booking schedule not found for this order', 404);
  }

  const productId = matchingRecords[0]?.product_id;
  if (!productId) {
    throw new AppError('Event schedule start date and time are required to redeem this addon', 400);
  }

  const timezone = await resolveProductTimezone(productId);
  const earliestStart = resolveEarliestEventScheduleStart(matchingRecords, timezone);

  if (!earliestStart) {
    throw new AppError('Event schedule start date and time are required to redeem this addon', 400);
  }

  const primaryRecord = matchingRecords.find(record => {
    if (!record.schedule_date || !record.schedule_start) {
      return false;
    }
    const slotStart = buildScheduleSlotStart(record.schedule_date, record.schedule_start, timezone);
    return slotStart?.isValid && slotStart.toMillis() === earliestStart.toMillis();
  });

  assertRedeemableWithinScheduleWindow(
    primaryRecord?.schedule_date,
    primaryRecord?.schedule_start,
    primaryRecord?.schedule_end,
    timezone,
    'addon',
  );
}

export async function validateBookingRedeemScheduleWindow(
  orderNumber: string,
  filters?: {
    businessUnitId?: number;
    productId?: number;
    bookingIds?: number[];
  },
): Promise<void> {
  const bookingRecords = await prisma.booking_record.findMany({
    where: {
      order_number: orderNumber,
      is_deleted: false,
      is_active: true,
      product_type: product_type.EVENT,
      ...(filters?.businessUnitId != null && { business_unit_id: filters.businessUnitId }),
      ...(filters?.productId != null && { product_id: filters.productId }),
      ...(filters?.bookingIds?.length && { id: { in: filters.bookingIds } }),
    },
    select: {
      schedule_date: true,
      schedule_start: true,
      schedule_end: true,
      product_id: true,
    },
  });

  if (!bookingRecords.length) {
    throw new AppError('Booking schedule not found for this order', 404);
  }

  if (filters?.bookingIds?.length && bookingRecords.length !== filters.bookingIds.length) {
    throw new AppError('Booking schedule not found for one or more booking IDs', 404);
  }

  if (filters?.bookingIds?.length) {
    for (const record of bookingRecords) {
      if (!record.product_id) {
        throw new AppError('Event schedule start date and time are required to redeem', 400);
      }

      const timezone = await resolveProductTimezone(record.product_id);
      assertRedeemableWithinScheduleWindow(
        record.schedule_date,
        record.schedule_start,
        record.schedule_end,
        timezone,
        'ticket',
      );
    }
    return;
  }

  const productId = bookingRecords[0]?.product_id;
  if (!productId) {
    throw new AppError('Event schedule start date and time are required to redeem', 400);
  }

  const timezone = await resolveProductTimezone(productId);
  const earliestStart = resolveEarliestEventScheduleStart(bookingRecords, timezone);

  if (!earliestStart) {
    throw new AppError('Event schedule start date and time are required to redeem', 400);
  }

  const primaryRecord = bookingRecords.find(record => {
    if (!record.schedule_date || !record.schedule_start) {
      return false;
    }
    const slotStart = buildScheduleSlotStart(record.schedule_date, record.schedule_start, timezone);
    return slotStart?.isValid && slotStart.toMillis() === earliestStart.toMillis();
  });

  assertRedeemableWithinScheduleWindow(
    primaryRecord?.schedule_date,
    primaryRecord?.schedule_start,
    primaryRecord?.schedule_end,
    timezone,
    'ticket',
  );
}

export class ScannerService {
  async getBookingDetails(req: AuthenticatedRequest, barcode: string) {
    const ctx: ScannerLogContext = {
      operation: 'getBookingDetails',
      userId: req.user?.id,
      barcode,
    };

    try {
    if (!req.user) {
      throw new Error('User not authenticated');
    }

    const order_number = await resolveOrderNumberFromBarcode(barcode);
    ctx.orderNumber = order_number;

    await validateBookingRedeemScheduleWindow(order_number);

    const booking_record = await prisma.booking_record.findMany({
      where: {
        order_number: order_number,
        is_deleted: false,
        is_active: true,
        product_type: product_type.EVENT,
      },
    });

    if (!booking_record || booking_record.length === 0) {
      throw new AppError('Booking record not found', 404);
    }

    const grouped = booking_record.reduce((acc: any[], item) => {
      // find existing product group
      let product = acc.find(p => p.product_id === item.product_id);

      if (!product) {
        product = {
          product_id: item.product_id,
          product_name: item.product_name,
          quantity: 0,
          tickets: [],
        };
        acc.push(product);
      }

      // increment total quantity
      product.quantity += item.quantity ?? 1;

      // push ticket
      product.tickets.push({
        booking_id: item.id,
        // schedule
        schedule_id: item.schedule_id,
        schedule_date: item.schedule_date
          ? DateTime.fromJSDate(item.schedule_date).toFormat('dd-MM-yyyy')
          : null,

        schedule_start: item.schedule_start
          ? DateTime.fromJSDate(item.schedule_start).toFormat('HH:mm')
          : null,

        schedule_end: item.schedule_end
          ? DateTime.fromJSDate(item.schedule_end).toFormat('HH:mm')
          : null,

        // ticket info
        ticket_class_id: item.ticket_class_id,
        ticket_class_name: item.ticket_class_name,
        ticket_type_id: item.ticket_type_id,
        ticket_type_name: item.ticket_type_name,

        // seat
        seat_id: item.seat_id,
        seat_name: item.seat_name,
        seat_number: item.seat_number,
        zone_name: item.zone_name,
        gate_name: item.gate_name,

        // customer info
        customer_name: item.customer_name,
        customer_email: item.customer_email,
        customer_phone: item.customer_phone,

        // booking info
        booking_status: item.booking_status,
        is_redeemed: item.is_redeemed,
        redeemed_at: item.redeemed_at,
      });

      return acc;
    }, []);

    logScannerBookingFetched(ctx, grouped.length);
    return grouped;
    } catch (error) {
      logScannerBookingFailed(ctx, error);
      throw error;
    }
  }

  async getBookingDetailsWithAddon(req: AuthenticatedRequest, barcode: string) {
    const ctx: ScannerLogContext = {
      operation: 'getBookingDetailsWithAddon',
      userId: req.user?.id,
      barcode,
    };

    try {
    if (!req.user) {
      throw new Error('User not authenticated');
    }

    const normalizedBarcode = String(barcode ?? '').trim();
    if (!normalizedBarcode) {
      throw new AppError('Barcode is required', 400);
    }

    const addonRef = await prisma.reservation_item_addons.findFirst({
      where: {
        addon_barcode: normalizedBarcode,
        is_deleted: false,
        is_active: true,
      },
      select: {
        addon_id: true,
        reservation: {
          select: { id: true, order_number: true },
        },
      },
    });

    if (!addonRef) {
      throw new AppError('Addon not found for this barcode', 404);
    }

    await validateAddonRedeemScheduleWindow(
      addonRef.reservation.id,
      addonRef.reservation.order_number,
      addonRef.addon_id,
    );

    ctx.orderNumber = addonRef.reservation.order_number;

    const details = await buildAddonDetailsFromBarcode(normalizedBarcode);
    logScannerBookingFetched(ctx, 1);
    return details;
    } catch (error) {
      logScannerBookingFailed(ctx, error);
      throw error;
    }
  }

  async redeemAddon(req: AuthenticatedRequest) {
    const payload = req.body as RedeemAddonPayload;
    const barcode = payload.barcode;
    const ctx: ScannerLogContext = {
      operation: 'redeemAddon',
      userId: req.user?.id,
      barcode,
      redeemType: 'addon',
    };

    try {
    // if (!req.user) {
    //   throw new Error('User not authenticated');
    // }

    const addon_id = Number(payload.addon_id);
    const redeemQuantity = Number(payload.quantity);
    const redeemedByUserId = Number(req?.user?.id);

    if (!Number.isInteger(addon_id) || addon_id <= 0) {
      throw new AppError('Invalid addon id', 400);
    }
    if (!Number.isInteger(redeemQuantity) || redeemQuantity <= 0) {
      throw new AppError('Quantity must be a positive integer', 400);
    }

    const refRecord = await prisma.booking_record.findFirst({
      where: {
        is_deleted: false,
        OR: [{ det_barcode: barcode }, { internal_barcode: barcode }, { order_number: barcode }],
      },
      select: { order_number: true },
    });

    if (!refRecord?.order_number) {
      throw new AppError('Booking not found for this reference code', 404);
    }

    const order_number = refRecord.order_number;
    ctx.orderNumber = order_number;

    const addon = await prisma.addon.findFirst({
      where: { id: addon_id, is_deleted: false, is_active: true },
      select: { id: true, name: true },
    });
    if (!addon) {
      throw new AppError('Addon not found', 404);
    }

    const reservation = await prisma.reservation.findFirst({
      where: {
        order_number,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true, order_number: true },
    });
    if (!reservation) {
      throw new AppError('Reservation not found for this order', 404);
    }

    await validateAddonRedeemScheduleWindow(reservation.id, order_number, addon_id);

    const redeemed_at = new Date();

    const redeemResult = await prisma.$transaction(async tx => {
      const addonRows = await tx.reservation_item_addons.findMany({
        where: {
          reservation_id: reservation.id,
          addon_id,
          is_deleted: false,
          is_active: true,
        },
        orderBy: { id: 'asc' },
        select: {
          id: true,
          quantity: true,
          redeemed_quantity: true,
        },
      });

      if (!addonRows.length) {
        throw new AppError('Addon not found on this order', 404);
      }

      const item_quantity = addonRows.reduce((sum, row) => sum + row.quantity, 0);
      const item_redeemed = addonRows.reduce((sum, row) => sum + row.redeemed_quantity, 0);

      assertAddonRedeemQuantityAllowed(redeemQuantity, item_quantity, item_redeemed);

      let remainingToRedeem = redeemQuantity;
      let appliedTotal = 0;

      for (const row of addonRows) {
        if (remainingToRedeem <= 0) break;

        const unredeemedOnRow = row.quantity - row.redeemed_quantity;
        if (unredeemedOnRow <= 0) continue;

        const redeemOnRow = Math.min(remainingToRedeem, unredeemedOnRow);

        const updated = await tx.reservation_item_addons.updateMany({
          where: {
            id: row.id,
            is_deleted: false,
            is_active: true,
            redeemed_quantity: { lte: row.quantity - redeemOnRow },
          },
          data: {
            redeemed_quantity: { increment: redeemOnRow },
            redeemed_at,
            redeemed_by: redeemedByUserId,
          },
        });

        if (updated.count === 0) {
          throw new AppError(
            'Redeem failed: requested quantity exceeds remaining addon units. Please retry.',
            409,
          );
        }

        const updatedRow = await tx.reservation_item_addons.findUnique({
          where: { id: row.id },
          select: { quantity: true, redeemed_quantity: true },
        });

        if (updatedRow && updatedRow.redeemed_quantity >= updatedRow.quantity) {
          await tx.reservation_item_addons.update({
            where: { id: row.id },
            data: { is_redeemed: true },
          });
        }

        remainingToRedeem -= redeemOnRow;
        appliedTotal += redeemOnRow;
      }

      if (remainingToRedeem > 0 || appliedTotal !== redeemQuantity) {
        throw new AppError('Redeem failed: could not apply the full requested quantity', 409);
      }

      const item_redeemed_after = item_redeemed + appliedTotal;
      const item_to_be_redeemed = item_quantity - item_redeemed_after;

      if (item_redeemed_after > item_quantity) {
        throw new AppError(
          'Redeem failed: redeemed quantity cannot exceed purchased quantity',
          409,
        );
      }

      return {
        item_quantity,
        item_redeemed: item_redeemed_after,
        item_to_be_redeemed,
      };
    });

    logScannerRedeemSuccess(ctx);
    return {
      order_number: reservation.order_number,
      addon_id: addon.id,
      addon_name: addon.name,
      quantity: redeemQuantity,
      item_quantity: redeemResult.item_quantity,
      item_redeemed: redeemResult.item_redeemed,
      item_to_be_redeemed: redeemResult.item_to_be_redeemed,
      is_redeemed: redeemResult.item_to_be_redeemed === 0,
      redeemed_at,
      redeemed_by: {
        id: redeemedByUserId,
        username: req?.user?.username ?? null,
        name:
          [req?.user?.first_name, req?.user?.last_name].filter(Boolean).join(' ').trim() || null,
      },
    };
    } catch (error) {
      logScannerRedeemFailed(ctx, error);
      throw error;
    }
  }

  async redeemBookings(req: AuthenticatedRequest) {
    const payload = req.body as RedeemBookingsPayload;
    const barcode = String(payload.barcode ?? '').trim();
    const ctx: ScannerLogContext = {
      operation: 'redeemBookings',
      userId: req.user?.id,
      barcode,
    };

    try {
    if (!req.user) {
      throw new Error('User not authenticated');
    }

    if (!barcode) {
      throw new AppError('Barcode is required', 400);
    }

    const ticketRecord = await prisma.booking_record.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        OR: [{ det_barcode: barcode }, { internal_barcode: barcode }],
      },
    });

    if (ticketRecord) {
      ctx.redeemType = 'ticket';
      ctx.orderNumber = ticketRecord.order_number ?? undefined;
      return this.redeemTicketByBarcode(barcode, ticketRecord, ctx);
    }

    const addonRow = await prisma.reservation_item_addons.findFirst({
      where: {
        addon_barcode: barcode,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        addon_id: true,
        addon_barcode: true,
        quantity: true,
        redeemed_quantity: true,
        addon: { select: { id: true, name: true } },
        reservation: { select: { id: true, order_number: true } },
      },
    });

    if (addonRow) {
      ctx.redeemType = 'addon';
      ctx.orderNumber = addonRow.reservation.order_number;
      return this.redeemAddonByBarcode(req, addonRow, ctx);
    }

    throw new AppError('Booking not found for this barcode', 404);
    } catch (error) {
      if (error instanceof ScannerTicketRedeemError || error instanceof ScannerAddonRedeemError) {
        logScannerRedeemFailed(ctx, error, true);
        throw error;
      }
      if (ctx.redeemType) {
        logScannerRedeemFailed(ctx, error);
      } else {
        logScannerBookingFailed(ctx, error);
      }
      throw error;
    }
  }

  private async redeemTicketByBarcode(
    barcode: string,
    ticketRecord: {
      id: number;
      order_number: string | null;
      is_redeemed: boolean;
      redeemed_at: Date | null;
      product_id: number;
      product_name: string;
      business_unit_id: number | null;
      schedule_id: number | null;
      schedule_date: Date | null;
      schedule_start: Date | null;
      schedule_end: Date | null;
      ticket_class_id: number | null;
      ticket_class_name: string | null;
      ticket_type_id: number | null;
      ticket_type_name: string | null;
      seat_id: string | null;
      seat_name: string | null;
      seat_number: string | null;
      zone_name: string | null;
      gate_name: string | null;
      customer_name: string | null;
      customer_email: string | null;
      customer_phone: string | null;
      booking_status: string | null;
    },
    ctx: ScannerLogContext,
  ) {
    if (ticketRecord.is_redeemed) {
      throw new ScannerTicketRedeemError(
        'Ticket already redeemed',
        buildTicketRedeemResponse(ticketRecord, barcode),
      );
    }

    const order_number = String(ticketRecord.order_number ?? '').trim();
    if (!order_number) {
      throw new AppError('Order number not found for this ticket', 404);
    }

    await validateBookingRedeemScheduleWindow(order_number, {
      bookingIds: [ticketRecord.id],
    });

    const redeemed_at = new Date();

    const updated = await prisma.booking_record.updateMany({
      where: {
        id: ticketRecord.id,
        is_deleted: false,
        is_active: true,
        is_redeemed: false,
        OR: [{ det_barcode: barcode }, { internal_barcode: barcode }],
      },
      data: { is_redeemed: true, redeemed_at },
    });

    if (updated.count === 0) {
      const refreshedTicket = await prisma.booking_record.findFirst({
        where: {
          id: ticketRecord.id,
          is_deleted: false,
          is_active: true,
        },
      });

      if (refreshedTicket) {
        throw new ScannerTicketRedeemError(
          'Ticket already redeemed',
          buildTicketRedeemResponse(refreshedTicket, barcode),
          409,
        );
      }

      throw new AppError('Ticket already redeemed', 409);
    }

    logScannerRedeemSuccess(ctx);
    return buildTicketRedeemResponse(
      {
        ...ticketRecord,
        is_redeemed: true,
        redeemed_at,
      },
      barcode,
      redeemed_at,
    );
  }

  private async redeemAddonByBarcode(
    req: AuthenticatedRequest,
    addonRow: {
      id: number;
      addon_id: number;
      addon_barcode: string | null;
      quantity: number;
      redeemed_quantity: number;
      addon: { id: number; name: string };
      reservation: { id: string; order_number: string };
    },
    ctx: ScannerLogContext,
  ) {
    const redeemedByUserId = Number(req.user?.id);
    const order_number = addonRow.reservation.order_number;

    await validateAddonRedeemScheduleWindow(
      addonRow.reservation.id,
      order_number,
      addonRow.addon_id,
    );

    const addonBarcode = String(addonRow.addon_barcode ?? '').trim();
    const details = await buildAddonDetailsFromBarcode(addonBarcode);
    const addonRedeemResponse = buildAddonRedeemResponse(details);

    const redeemQuantity = addonRow.quantity - addonRow.redeemed_quantity;
    const quantityError = getAddonRedeemQuantityError(
      redeemQuantity,
      addonRow.quantity,
      addonRow.redeemed_quantity,
    );

    if (quantityError) {
      throw new ScannerAddonRedeemError(quantityError, addonRedeemResponse);
    }

    const redeemed_at = new Date();

    try {
      await prisma.$transaction(async tx => {
        const updated = await tx.reservation_item_addons.updateMany({
          where: {
            id: addonRow.id,
            is_deleted: false,
            is_active: true,
            redeemed_quantity: { lte: addonRow.quantity - redeemQuantity },
          },
          data: {
            redeemed_quantity: { increment: redeemQuantity },
            redeemed_at,
            redeemed_by: redeemedByUserId,
          },
        });

        if (updated.count === 0) {
          throw new AppError(
            'Redeem failed: addon already redeemed or quantity exceeded. Please retry.',
            409,
          );
        }

        const updatedRow = await tx.reservation_item_addons.findUnique({
          where: { id: addonRow.id },
          select: { quantity: true, redeemed_quantity: true },
        });

        if (!updatedRow) {
          throw new AppError('Addon row not found after redeem', 404);
        }

        if (updatedRow.redeemed_quantity >= updatedRow.quantity) {
          await tx.reservation_item_addons.update({
            where: { id: addonRow.id },
            data: { is_redeemed: true },
          });
        }
      });
    } catch (error) {
      if (error instanceof ScannerAddonRedeemError) {
        throw error;
      }

      const refreshedDetails = await buildAddonDetailsFromBarcode(addonBarcode);
      const refreshedResponse = buildAddonRedeemResponse(refreshedDetails);

      if (error instanceof AppError) {
        throw new ScannerAddonRedeemError(error.message, refreshedResponse, error.statusCode);
      }

      throw error;
    }

    const refreshedDetails = await buildAddonDetailsFromBarcode(addonBarcode);

    logScannerRedeemSuccess(ctx);
    return buildAddonRedeemResponse(refreshedDetails, redeemed_at);
  }
}
