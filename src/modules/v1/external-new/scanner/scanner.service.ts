import { prisma } from '@/config/prisma';
import { RedeemAddonPayload, RedeemBookingsPayload } from './scanner.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { product_type } from '@prisma/client';
import { AppError } from '@/middleware/errorHandler';
import { logger } from '@/config/logger';
import { DateTime } from 'luxon';
import { resolveProductTimezone, buildScheduleSlotStart } from '@/utils/business-timezone.helper';
import {
  assertRedeemableWithinScheduleWindow,
  resolveEarliestEventScheduleStart,
} from './scanner.validators';

function parseJsonNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.map(v => Number(v)).filter(n => Number.isFinite(n));
}

function parseJsonStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(v => (v == null ? '' : String(v)));
}

function bookingRecordIncludesAddon(record: { addon_ids: unknown }, addonId: number): boolean {
  return parseJsonNumberArray(record.addon_ids).includes(addonId);
}

function assertAddonRedeemQuantityAllowed(
  redeemQuantity: number,
  itemQuantity: number,
  itemRedeemed: number,
): void {
  const itemToBeRedeemed = Math.max(itemQuantity - itemRedeemed, 0);

  if (itemQuantity <= 0) {
    throw new AppError('No addon quantity found on this order', 400);
  }

  if (itemToBeRedeemed <= 0) {
    throw new AppError(
      `All addon units are already redeemed (item_quantity: ${itemQuantity}, item_redeemed: ${itemRedeemed})`,
      400,
    );
  }

  if (redeemQuantity > itemToBeRedeemed) {
    throw new AppError(
      `Cannot redeem ${redeemQuantity} unit(s). Only ${itemToBeRedeemed} remaining (item_quantity: ${itemQuantity}, item_redeemed: ${itemRedeemed}, item_to_be_redeemed: ${itemToBeRedeemed})`,
      400,
    );
  }

  if (itemRedeemed + redeemQuantity > itemQuantity) {
    throw new AppError(
      `Redeem quantity exceeds purchased addon units (item_quantity: ${itemQuantity}, item_redeemed: ${itemRedeemed})`,
      400,
    );
  }
}

function extractAddonLineFromRecord(
  record: {
    addon_ids: unknown;
    addon_names: unknown;
    addon_quantities: unknown;
    addon_unit_prices: unknown;
    addon_total_prices: unknown;
  },
  addonId: number,
  fallbackName: string,
) {
  const ids = parseJsonNumberArray(record.addon_ids);
  const index = ids.indexOf(addonId);
  if (index < 0) return null;

  const names = parseJsonStringArray(record.addon_names);
  const quantities = parseJsonNumberArray(record.addon_quantities);
  const unitPrices = parseJsonNumberArray(record.addon_unit_prices);
  const totalPrices = parseJsonNumberArray(record.addon_total_prices);

  return {
    addon_id: addonId,
    addon_name: names[index] || fallbackName,
    quantity: quantities[index] ?? 0,
    unit_price: unitPrices[index] ?? 0,
    total_price: totalPrices[index] ?? 0,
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
  );
}

export class ScannerService {
  async getBookingDetails(req: AuthenticatedRequest, barcode: string) {
    if (!req.user) {
      throw new Error('User not authenticated');
    }

    logger.info({ barcode }, '[scanner] ticket scan barcode');

    const order_number = await resolveOrderNumberFromBarcode(barcode);

    logger.info({ barcode, order_number }, '[scanner] ticket scan resolved order number');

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

    return grouped;
  }

  async getBookingDetailsWithAddon(req: AuthenticatedRequest, barcode: string, addon_id: number) {
    if (!req.user) {
      throw new Error('User not authenticated');
    }

    if (!Number.isInteger(addon_id) || addon_id <= 0) {
      throw new AppError('Invalid addon id', 400);
    }

    const order_number = await resolveOrderNumberFromBarcode(barcode, { addonId: addon_id });
    const normalizedOrderNumber = order_number;

    const reservation = await prisma.reservation.findFirst({
      where: {
        order_number: normalizedOrderNumber,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true, order_number: true },
    });

    if (!reservation) {
      throw new AppError('Order not found', 404);
    }

    await validateAddonRedeemScheduleWindow(reservation.id, normalizedOrderNumber, addon_id);

    const bookingExists = await prisma.booking_record.findFirst({
      where: {
        order_number: normalizedOrderNumber,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });

    if (!bookingExists) {
      throw new AppError('No booking found for this order number', 404);
    }

    const addon = await prisma.addon.findFirst({
      where: {
        id: addon_id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        addon_type: true,
        image_url: true,
      },
    });

    if (!addon) {
      throw new AppError('Addon not found', 404);
    }

    const booking_records = await prisma.booking_record.findMany({
      where: {
        order_number: normalizedOrderNumber,
        reservation_id: reservation.id,
        is_deleted: false,
        is_active: true,
        is_addon_purchased: true,
        product_type: product_type.EVENT,
      },
    });

    const matching_records = booking_records.filter(record =>
      bookingRecordIncludesAddon(record, addon_id),
    );

    const primary = matching_records[0];
    if (!primary) {
      throw new AppError('Addon not found on this order', 404);
    }

    let addonQuantity = 0;
    let addonUnitPrice = 0;
    let addonTotalPrice = 0;

    for (const record of matching_records) {
      const line = extractAddonLineFromRecord(record, addon_id, addon.name);
      if (!line) continue;
      addonQuantity += line.quantity;
      addonUnitPrice = line.unit_price;
      addonTotalPrice += line.total_price;
    }

    const addonRows = await prisma.reservation_item_addons.findMany({
      where: {
        reservation_id: reservation.id,
        addon_id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        reservation_item_id: true,
        quantity: true,
        redeemed_quantity: true,
        is_redeemed: true,
        redeemed_at: true,
        redeemed_by: true,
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

    const addonRowByReservationItemId = new Map(
      addonRows.map(row => [row.reservation_item_id, row]),
    );

    const seats = matching_records
      .map(record => {
        const line = extractAddonLineFromRecord(record, addon_id, addon.name);
        if (!line) return null;

        const addonRow = addonRowByReservationItemId.get(record.reservation_item_id);
        const item = addonRow?.reservation_item;

        return {
          seat_id: item?.layout_seat_id ?? record.seat_id ?? null,
          ticket_class_name: item?.ticket_class?.name ?? record.ticket_class_name ?? null,
        };
      })
      .filter((seat): seat is NonNullable<typeof seat> => seat != null);

    const redeemedQuantity = addonRows.reduce((sum, row) => sum + row.redeemed_quantity, 0);
    const totalPurchasedQuantity = addonRows.reduce((sum, row) => sum + row.quantity, 0);
    const item_quantity = totalPurchasedQuantity || addonQuantity;
    const item_redeemed = redeemedQuantity;
    const item_to_be_redeemed = Math.max(item_quantity - item_redeemed, 0);
    const is_redeemed = item_quantity > 0 && item_to_be_redeemed === 0;
    const redeemedRow = addonRows.find(row => row.redeemed_quantity > 0 && row.redeemed_at) ?? null;

    return {
      order_number: reservation.order_number ?? normalizedOrderNumber,
      barcode: barcode,
      item_quantity,
      item_to_be_redeemed,
      item_redeemed,
      event_name: primary.product_name,
      schedule_date: primary.schedule_date
        ? DateTime.fromJSDate(primary.schedule_date).toFormat('dd-MM-yyyy')
        : null,
      schedule_start: primary.schedule_start
        ? DateTime.fromJSDate(primary.schedule_start).toFormat('HH:mm')
        : null,
      schedule_end: primary.schedule_end
        ? DateTime.fromJSDate(primary.schedule_end).toFormat('HH:mm')
        : null,
      customer: {
        name: primary.customer_name,
        email: primary.customer_email,
        phone: primary.customer_phone,
      },
      seats,
      addon: {
        id: addon.id,
        name: addon.name,
        addon_type: addon.addon_type,
        image_url: addon.image_url,
        unit_price: addonUnitPrice,
        total_price: addonTotalPrice,
        is_redeemed,
        redeemed_at: redeemedRow?.redeemed_at ?? null,
        redeemed_by: redeemedRow?.redeemedBy
          ? {
              id: redeemedRow.redeemedBy.id,
              username: redeemedRow.redeemedBy.username,
              name:
                [redeemedRow.redeemedBy.first_name, redeemedRow.redeemedBy.last_name]
                  .filter(Boolean)
                  .join(' ')
                  .trim() || null,
            }
          : null,
      },
    };
  }

  async redeemAddon(req: AuthenticatedRequest) {
    // if (!req.user) {
    //   throw new Error('User not authenticated');
    // }

    const payload = req.body as RedeemAddonPayload;
    const addon_id = Number(payload.addon_id);
    const redeemQuantity = Number(payload.quantity);
    const redeemedByUserId = Number(req?.user?.id);

    if (!Number.isInteger(addon_id) || addon_id <= 0) {
      throw new AppError('Invalid addon id', 400);
    }
    if (!Number.isInteger(redeemQuantity) || redeemQuantity <= 0) {
      throw new AppError('Quantity must be a positive integer', 400);
    }

    const barcode = payload.barcode;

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
  }

  async redeemBookings(req: AuthenticatedRequest) {
    if (!req.user) {
      throw new Error('User not authenticated');
    }

    const payload = req.body as RedeemBookingsPayload;
    const barcode = String(payload.barcode ?? '').trim();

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
      return this.redeemTicketByBarcode(ticketRecord);
    }

    const addonRow = await prisma.reservation_item_addons.findFirst({
      where: {
        addon_barcode: barcode,
        is_deleted: false,
        is_active: true,
      },
      include: {
        addon: { select: { id: true, name: true } },
        reservation: { select: { id: true, order_number: true } },
      },
    });

    if (addonRow) {
      return this.redeemAddonByBarcode(req, addonRow);
    }

    throw new AppError('Booking not found for this barcode', 404);
  }

  private async redeemTicketByBarcode(ticketRecord: {
    id: number;
    order_number: string | null;
    is_redeemed: boolean;
    product_id: number;
    product_name: string;
    seat_number: string | null;
    seat_name: string | null;
    ticket_class_name: string | null;
    business_unit_id: number | null;
  }) {
    if (ticketRecord.is_redeemed) {
      throw new AppError('Ticket already redeemed', 400);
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
      },
      data: { is_redeemed: true, redeemed_at },
    });

    if (updated.count === 0) {
      throw new AppError('Ticket already redeemed', 409);
    }

    return {
      type: 'ticket' as const,
      order_number,
      booking_id: ticketRecord.id,
      product_id: ticketRecord.product_id,
      product_name: ticketRecord.product_name,
      seat_number: ticketRecord.seat_number,
      seat_name: ticketRecord.seat_name,
      ticket_class_name: ticketRecord.ticket_class_name,
      business_unit_id: ticketRecord.business_unit_id,
      is_redeemed: true,
      redeemed_at,
    };
  }

  private async redeemAddonByBarcode(
    req: AuthenticatedRequest,
    addonRow: {
      addon_id: number;
      addon_barcode: string | null;
      addon: { id: number; name: string };
      reservation: { id: string; order_number: string };
    },
  ) {
    const redeemedByUserId = Number(req.user?.id);
    const order_number = addonRow.reservation.order_number;
    const addon_id = addonRow.addon_id;

    await validateAddonRedeemScheduleWindow(addonRow.reservation.id, order_number, addon_id);

    const redeemed_at = new Date();

    const redeemResult = await prisma.$transaction(async tx => {
      const addonRows = await tx.reservation_item_addons.findMany({
        where: {
          reservation_id: addonRow.reservation.id,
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
      const redeemQuantity = item_quantity - item_redeemed;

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

      return {
        item_quantity,
        item_redeemed: item_redeemed_after,
        item_to_be_redeemed,
        quantity: redeemQuantity,
      };
    });

    return {
      type: 'addon' as const,
      order_number,
      addon_id: addonRow.addon.id,
      addon_name: addonRow.addon.name,
      addon_barcode: addonRow.addon_barcode,
      quantity: redeemResult.quantity,
      item_quantity: redeemResult.item_quantity,
      item_redeemed: redeemResult.item_redeemed,
      item_to_be_redeemed: redeemResult.item_to_be_redeemed,
      is_redeemed: redeemResult.item_to_be_redeemed === 0,
      redeemed_at,
      redeemed_by: {
        id: redeemedByUserId,
        username: req.user?.username ?? null,
        name: [req.user?.first_name, req.user?.last_name].filter(Boolean).join(' ').trim() || null,
      },
    };
  }
}
