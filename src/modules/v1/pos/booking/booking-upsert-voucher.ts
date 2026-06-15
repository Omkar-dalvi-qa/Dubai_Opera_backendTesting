/**
 * Upsert-time voucher apply/remove logic (standalone; does not import voucher-promotion).
 * Wired from {@link BookingService.applyVoucher} / {@link BookingService.removeVoucher}.
 */
import {
  DayOfWeek,
  EventPricingCompTicket,
  Prisma,
  TaxType,
  VenueType,
  product_type,
} from '@prisma/client';
import moment from 'moment-timezone';

import type { UpsertReservationOptions, VoucherPayload } from './booking.types';

/** Avoid circular imports with {@link BookingService}. */
export type BookingTaxProvider = {
  getTaxRateByLeafVenue(tx: Prisma.TransactionClient, venue: any): Promise<any>;
};

// ---------------------------------------------------------------------------

export interface PriceCardVoucherRollback {
  version: 1;
  reservation_sub_total: number;
  reservation_tax_amount: number;
  sale_channel_id?: number | null;
  lines: Array<{
    reservation_item_id: number;
    unit_price: number;
    tax_amount: number;
    total_price: number;
    is_tax_exclusive: boolean;
    event_pricing_id?: number | null;
    taxes: Array<{
      tax_type_id: number;
      tax_nature: string | null;
      tax_value: number;
      tax_amount: number;
    }>;
  }>;
}

export type BookingVoucherTotals = {
  sub_total: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
};

export type BookingApplyVoucherResult = BookingVoucherTotals & {
  discounts: Record<string, unknown>[];
};

// ---------------------------------------------------------------------------

const DAY_MAP: Record<string, DayOfWeek> = {
  SUN: DayOfWeek.SUN,
  MON: DayOfWeek.MON,
  TUE: DayOfWeek.TUE,
  WED: DayOfWeek.WED,
  THU: DayOfWeek.THU,
  FRI: DayOfWeek.FRI,
  SAT: DayOfWeek.SAT,
};

function dateToDayOfWeek(date: Date): DayOfWeek | null {
  const key = date.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
  return DAY_MAP[key] ?? null;
}

function ruRound(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function leafVenueForProduct(
  businessUnitId: number | null,
  locationId: number | null,
  subLocationId: number | null,
): { id: number | null; type: VenueType | null } {
  if (!businessUnitId) return { id: null, type: null };
  if (subLocationId) return { id: subLocationId, type: VenueType.SUB_LOCATION };
  if (locationId) return { id: locationId, type: VenueType.LOCATION };
  return { id: businessUnitId, type: VenueType.BUSINESS_UNIT };
}

function buildBoundary(datePart: Date, timePart: Date | null | undefined, boundary: 'start' | 'end'): Date {
  const BUSINESS_TZ = 'Asia/Kolkata';
  const dateInIst = moment.utc(datePart).tz(BUSINESS_TZ).format('YYYY-MM-DD');
  const timeInIst = timePart
    ? moment.utc(timePart).format('HH:mm:ss.SSS')
    : boundary === 'start'
      ? '00:00:00.000'
      : '23:59:59.999';
  return moment.tz(`${dateInIst} ${timeInIst}`, 'YYYY-MM-DD HH:mm:ss.SSS', BUSINESS_TZ).toDate();
}

function getWindow(voucher: any): { startAt: Date; endAt: Date } {
  return {
    startAt: buildBoundary(new Date(voucher.valid_from as Date), voucher.time_start ?? null, 'start'),
    endAt: buildBoundary(new Date(voucher.valid_until as Date), voucher.time_end ?? null, 'end'),
  };
}

function isTemporal(voucher: any, at: Date, dayOfWeek: DayOfWeek | null): boolean {
  const { startAt, endAt } = getWindow(voucher);
  if (at < startAt || at > endAt) return false;
  const ymd = at.toISOString().split('T')[0] as string;
  if ((voucher.blackout_dates ?? []).some((d: string) => d === ymd || d.startsWith(ymd))) return false;
  const validDays: DayOfWeek[] = voucher.valid_days ?? [];
  if (validDays.length > 0 && dayOfWeek && !validDays.includes(dayOfWeek)) return false;
  return true;
}

function lineIsEvent(item: any): boolean {
  return item?.product_type === product_type.EVENT || item?.product?.product_type === product_type.EVENT;
}

function inferSaleChannelFromScheduleRow(schedule: any): number | null {
  const rows = schedule?.schedulePriceCards;
  if (!Array.isArray(rows)) return null;
  for (const r of rows) {
    const id = Number((r as any)?.sale_channel_id);
    if (Number.isFinite(id) && id > 0) return id;
  }
  return null;
}

/** Fallback for rollback/reprice when metadata has no sale channel (schedule price cards). */
async function inferSaleChannelIdFromSchedule(
  tx: Prisma.TransactionClient,
  reservationId: string,
): Promise<number | null> {
  const rows = await tx.reservation_item.findMany({
    where: { reservation_id: reservationId, is_deleted: false },
    select: {
      schedule: {
        select: {
          schedulePriceCards: {
            where: { is_deleted: false, is_active: true },
            select: { sale_channel_id: true },
            orderBy: [{ is_default: 'desc' }, { updated_at: 'desc' }],
          },
        },
      },
    },
    take: 20,
  });
  for (const r of rows) {
    const sc = inferSaleChannelFromScheduleRow(r.schedule);
    if (sc != null) return sc;
  }
  return null;
}

/**
 * Ensures each line is priced for the request sale channel:
 * EVENT → `event_pricing_sale_channel`, other scheduled products → `schedule_price_card`.
 */
async function assertReservationItemsOnSaleChannel(
  tx: Prisma.TransactionClient,
  items: any[],
  saleChannelId: number,
): Promise<void> {
  for (const item of items) {
    const scheduleId = Number(item.schedule_id);
    if (!Number.isFinite(scheduleId) || scheduleId <= 0) continue;

    if (lineIsEvent(item)) {
      const ticketClassId = Number(item.ticket_class_id ?? item.ticket_class?.id);
      const ticketTypeId = Number(item.ticket_type_id ?? item.ticket_type?.id);
      const productId = Number(item.product_id);
      if (!ticketClassId || !ticketTypeId || !productId) continue;

      const pricing = await tx.event_pricing.findFirst({
        where: {
          product_id: productId,
          ticket_class_id: ticketClassId,
          ticket_type_id: ticketTypeId,
          is_deleted: false,
          is_active: true,
          eventPricingSchedules: {
            some: { schedule_id: scheduleId, is_deleted: false, is_active: true },
          },
          eventPricingSaleChannels: {
            some: { sale_channel_id: saleChannelId, is_deleted: false, is_active: true },
          },
        },
        select: { id: true },
      });
      if (!pricing) {
        throw new Error(
          `Event tickets are not available on this sale channel for schedule ${scheduleId}`,
        );
      }
      continue;
    }

    const priceCardRow = await tx.schedule_price_card.findFirst({
      where: {
        schedule_id: scheduleId,
        is_deleted: false,
        is_active: true,
        sale_channel_id: saleChannelId,
      },
      select: { id: true },
      orderBy: [{ is_default: 'desc' }, { updated_at: 'desc' }],
    });
    if (!priceCardRow) {
      throw new Error(`No price card is configured for this sale channel on schedule ${scheduleId}`);
    }
  }
}

async function aggregateTotals(tx: Prisma.TransactionClient, reservationId: string) {
  const items = await tx.reservation_item.findMany({
    where: { reservation_id: reservationId, is_deleted: false, is_active: true },
    select: {
      quantity: true,
      unit_price: true,
      addon_amount: true,
      tax_amount: true,
      is_tax_exclusive: true,
    },
  });
  let sub_total = 0;
  let tax_amount = 0;
  for (const row of items) {
    const base = Number(row.unit_price) * Number(row.quantity) + Number(row.addon_amount || 0);
    sub_total += row.is_tax_exclusive ? base : ruRound(base - Number(row.tax_amount || 0));
    tax_amount += Number(row.tax_amount || 0);
  }
  return { sub_total: ruRound(sub_total), tax_amount: ruRound(tax_amount) };
}

async function pgGetPriceCard(
  tx: Prisma.TransactionClient,
  priceCardId: number,
  productId: number,
  ticketClassId: number,
  ticketTypeId: number,
): Promise<{
  unit_price: number | null;
  venue: { id: number; type: VenueType } | null;
  is_tax_inclusive: boolean | null;
}> {
  const priceCard = await tx.price_card.findFirst({
    where: { id: priceCardId, is_deleted: false, is_active: true },
    select: {
      price_on_class: true,
      priceCardClasses: {
        where: { ticket_class_id: ticketClassId },
        select: {
          price: true,
          ticket_class_id: true,
          priceCardTicketTypes: { select: { ticket_type_id: true, price: true } },
        },
      },
    },
  });

  const row = priceCard?.priceCardClasses?.[0];
  const priceOnClass = priceCard?.price_on_class !== false;
  let unitPrice = 0;
  if (row) {
    if (priceOnClass) {
      unitPrice = Number(row.price ?? 0);
    } else {
      const types = row.priceCardTicketTypes ?? [];
      const tt = ticketTypeId != null && Number.isFinite(ticketTypeId) && ticketTypeId > 0 ? ticketTypeId : 0;
      if (tt > 0) {
        unitPrice = Number(types.find(t => t.ticket_type_id === tt)?.price ?? 0);
      }
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        const sorted = [...types].sort((a, b) => Number(a.price) - Number(b.price));
        unitPrice = Number(sorted[0]?.price ?? 0);
      }
    }
  }

  const product = await tx.product.findFirst({
    where: { id: productId, is_deleted: false },
    select: {
      is_tax_inclusive: true,
      business_unit_id: true,
      location_id: true,
      sub_location_id: true,
    },
  });

  const leaf = leafVenueForProduct(
    product?.business_unit_id ?? null,
    product?.location_id ?? null,
    product?.sub_location_id ?? null,
  );
  let venue: { id: number; type: VenueType } | null = null;
  if (leaf.id && leaf.type) venue = { id: leaf.id, type: leaf.type };

  return { unit_price: unitPrice || null, venue, is_tax_inclusive: product?.is_tax_inclusive ?? null };
}

async function persistItemPricingUpsert(
  booking: BookingTaxProvider,
  tx: Prisma.TransactionClient,
  reservationId: string,
  item: {
    id: number;
    product_id: number;
    private_session_slots: unknown;
    course_session_count: number | null;
    quantity: unknown;
    addon_amount: unknown;
  },
  unitFromCard: number,
  priceResult: {
    unit_price: number | null;
    venue: { id: number; type: VenueType } | null;
    is_tax_inclusive: boolean | null;
    event_pricing_id?: number | null;
  },
): Promise<void> {
  const product = await tx.product.findFirst({
    where: { id: item.product_id, is_deleted: false },
    select: { product_type: true, is_tax_inclusive: true },
  });

  if (product?.product_type === product_type.PRIVATE_SESSION) {
    const slots = item.private_session_slots as unknown;
    if (Array.isArray(slots) && slots.length > 0) {
      throw new Error('Price card repricing is not supported for private session bookings with slot-based pricing');
    }
  }

  const qty = Number(item.quantity || 0);
  const addonAmount = Number(item.addon_amount || 0);

  let baseItemPrice = unitFromCard * qty;
  let finalUnitPriceStored = unitFromCard;

  if (product?.product_type === product_type.COURSE && item.course_session_count) {
    const sessionCount = Number(item.course_session_count);
    baseItemPrice = unitFromCard * sessionCount;
    finalUnitPriceStored = baseItemPrice;
  }

  if (!priceResult.venue?.id) throw new Error('Product venue was not found for price card repricing');

  const defs = await booking.getTaxRateByLeafVenue(tx, priceResult.venue as any);

  const isTaxInclusive = Boolean(priceResult.is_tax_inclusive ?? product?.is_tax_inclusive ?? false);
  const taxableAmount = baseItemPrice + addonAmount;

  const taxes = (defs ?? []).map((t: any) => ({ ...t, tax_amount: 0 as number }));
  let totalTaxAmount = 0;
  let totalPrice = 0;

  if (isTaxInclusive) {
    const percentageTaxes = taxes.filter((t: any) => t.tax_type === TaxType.PERCENTAGE);
    const fixedTaxes = taxes.filter((t: any) => t.tax_type === TaxType.FIXED);
    const totalPercent = percentageTaxes.reduce((a: number, t: any) => a + t.tax_value, 0);
    const totalFixed = fixedTaxes.reduce((a: number, t: any) => a + t.tax_value, 0);
    const baseAmount =
      totalPercent > 0
        ? (taxableAmount - totalFixed) / (1 + totalPercent / 100)
        : taxableAmount - totalFixed;
    for (const tax of taxes) {
      tax.tax_amount =
        tax.tax_type === TaxType.PERCENTAGE ? (tax.tax_value / 100) * baseAmount : tax.tax_value;
    }
    totalTaxAmount = taxes.reduce((s: number, t: any) => s + (t.tax_amount ?? 0), 0);
    totalPrice = ruRound(baseAmount + totalTaxAmount);
  } else {
    for (const tax of taxes) {
      tax.tax_amount =
        tax.tax_type === TaxType.PERCENTAGE ? (tax.tax_value / 100) * taxableAmount : tax.tax_value;
    }
    totalTaxAmount = taxes.reduce((s: number, t: any) => s + (t.tax_amount ?? 0), 0);
    totalPrice = ruRound(taxableAmount + totalTaxAmount);
  }

  if (isTaxInclusive) {
    const baseAmountExclusive =
      taxes.length > 0
        ? taxableAmount - taxes.filter((t: any) => t.tax_type === TaxType.FIXED).reduce((s: number, t: any) => s + t.tax_value, 0)
        : taxableAmount;
    const totalPct = taxes
      .filter((t: any) => t.tax_type === TaxType.PERCENTAGE)
      .reduce((s: number, t: any) => s + t.tax_value, 0);
    const actualBase =
      totalPct > 0 ? baseAmountExclusive / (1 + totalPct / 100) : baseAmountExclusive;
    totalPrice = ruRound(actualBase + totalTaxAmount);
  }

  const totalTaxRounded = ruRound(totalTaxAmount);
  const totalPriceRounded = ruRound(totalPrice);

  const eventPricingId =
    priceResult.event_pricing_id != null &&
    Number.isFinite(Number(priceResult.event_pricing_id)) &&
    Number(priceResult.event_pricing_id) > 0
      ? Number(priceResult.event_pricing_id)
      : null;

  await tx.reservation_item.update({
    where: { id: item.id },
    data: {
      unit_price: new Prisma.Decimal(ruRound(finalUnitPriceStored)),
      tax_amount: new Prisma.Decimal(totalTaxRounded),
      total_price: new Prisma.Decimal(totalPriceRounded),
      is_tax_exclusive: !isTaxInclusive,
      event_pricing_id: eventPricingId,
    },
  });

  const newTaxTypeIds = taxes.map((t: any) => t.tax_type_id).filter(Boolean);
  if (newTaxTypeIds.length > 0) {
    await tx.reservation_item_tax.updateMany({
      where: {
        reservation_item_id: item.id,
        is_deleted: false,
        tax_type_id: { notIn: newTaxTypeIds },
      },
      data: { is_deleted: true, is_active: false },
    });
  } else {
    await tx.reservation_item_tax.updateMany({
      where: { reservation_item_id: item.id, is_deleted: false },
      data: { is_deleted: true, is_active: false },
    });
  }

  for (const tax of taxes as any[]) {
    const amt = ruRound(tax.tax_amount ?? 0);
    await tx.reservation_item_tax.upsert({
      where: {
        reservation_item_tax_unique: { reservation_item_id: item.id, tax_type_id: tax.tax_type_id },
      },
      create: {
        reservation_id: reservationId,
        reservation_item_id: item.id,
        tax_type_id: tax.tax_type_id,
        tax_nature: tax.tax_type,
        tax_value: tax.tax_value,
        tax_amount: amt,
      },
      update: { tax_value: tax.tax_value, tax_amount: amt, is_active: true, is_deleted: false },
    });
  }
}

async function resolveEventPricingVoucherLine(
  tx: Prisma.TransactionClient,
  voucherId: number,
  scheduleId: number,
  ticketClassId: number,
  ticketTypeId: number,
  saleChannelId: number,
) {
  const schedule = await tx.schedule.findFirst({
    where: { id: scheduleId, is_active: true },
    select: {
      product_id: true,
      product: {
        select: {
          is_tax_inclusive: true,
          business_unit_id: true,
          location_id: true,
          sub_location_id: true,
        },
      },
    },
  });

  const pricing = await tx.event_pricing.findFirst({
    where: {
      product_id: schedule?.product_id ?? -1,
      ticket_class_id: ticketClassId,
      ticket_type_id: ticketTypeId,
      is_deleted: false,
      is_active: true,
      eventPricingVouchers: {
        some: { voucher_id: voucherId, is_deleted: false, is_active: true },
      },
      eventPricingSchedules: {
        some: { schedule_id: scheduleId, is_deleted: false, is_active: true },
      },
      eventPricingSaleChannels: {
        some: { sale_channel_id: saleChannelId, is_deleted: false, is_active: true },
      },
    },
    select: { id: true, price: true },
  });

  if (!pricing || schedule?.product_id == null) return null;

  const leaf = leafVenueForProduct(
    schedule.product?.business_unit_id ?? null,
    schedule.product?.location_id ?? null,
    schedule.product?.sub_location_id ?? null,
  );
  if (!leaf.id || !leaf.type) return null;

  return {
    event_pricing_id: pricing.id,
    unit_price: parseFloat(pricing.price.toString()),
    venue: { id: leaf.id, type: leaf.type },
    is_tax_inclusive: schedule.product?.is_tax_inclusive ?? null,
  };
}

async function resolveEventPricingRegularLine(
  tx: Prisma.TransactionClient,
  scheduleId: number,
  ticketClassId: number,
  ticketTypeId: number,
  saleChannelId: number,
) {
  const schedule = await tx.schedule.findFirst({
    where: { id: scheduleId, is_active: true },
    select: {
      product_id: true,
      product: {
        select: {
          is_tax_inclusive: true,
          business_unit_id: true,
          location_id: true,
          sub_location_id: true,
        },
      },
    },
  });

  const pricing = await tx.event_pricing.findFirst({
    where: {
      product_id: schedule?.product_id ?? -1,
      ticket_class_id: ticketClassId,
      ticket_type_id: ticketTypeId,
      is_deleted: false,
      is_active: true,
      pricing_tag: EventPricingCompTicket.REGULAR,
      eventPricingSchedules: {
        some: { schedule_id: scheduleId, is_deleted: false, is_active: true },
      },
      eventPricingSaleChannels: {
        some: { sale_channel_id: saleChannelId, is_deleted: false, is_active: true },
      },
    },
    select: { id: true, price: true },
  });

  if (!pricing || schedule?.product_id == null) return null;

  const leaf = leafVenueForProduct(
    schedule.product?.business_unit_id ?? null,
    schedule.product?.location_id ?? null,
    schedule.product?.sub_location_id ?? null,
  );
  if (!leaf.id || !leaf.type) return null;

  return {
    event_pricing_id: pricing.id,
    unit_price: parseFloat(pricing.price.toString()),
    venue: { id: leaf.id, type: leaf.type },
    is_tax_inclusive: schedule.product?.is_tax_inclusive ?? null,
  };
}

async function repriceLinesNatural(
  booking: BookingTaxProvider,
  tx: Prisma.TransactionClient,
  reservationId: string,
  saleChannelHint?: number | null,
) {
  const items = await tx.reservation_item.findMany({
    where: { reservation_id: reservationId, is_deleted: false, is_active: true },
    select: {
      id: true,
      schedule_id: true,
      product_id: true,
      product_type: true,
      ticket_class_id: true,
      ticket_type_id: true,
      quantity: true,
      addon_amount: true,
      course_session_count: true,
      private_session_slots: true,
      product: { select: { product_type: true } },
    },
  });

  for (const item of items) {
    if (lineIsEvent(item)) {
      const sch = await tx.schedule.findFirst({
        where: { id: item.schedule_id, is_deleted: false },
        select: { schedulePriceCards: { select: { sale_channel_id: true } } },
      });
      const inferred = inferSaleChannelFromScheduleRow(sch);
      const saleCh =
        saleChannelHint != null && Number.isFinite(Number(saleChannelHint)) && Number(saleChannelHint) > 0
          ? Number(saleChannelHint)
          : inferred;
      if (!saleCh || saleCh <= 0) {
        throw new Error(`Cannot resolve sale channel to restore REGULAR event pricing for reservation item ${item.id}`);
      }
      const priceResult = await resolveEventPricingRegularLine(
        tx,
        item.schedule_id,
        item.ticket_class_id,
        item.ticket_type_id,
        saleCh,
      );
      if (!priceResult) {
        throw new Error(
          `No REGULAR event_pricing found for reservation item ${item.id} (schedule ${item.schedule_id})`,
        );
      }
      await persistItemPricingUpsert(booking, tx, reservationId, item as any, priceResult.unit_price, {
        ...priceResult,
        event_pricing_id: priceResult.event_pricing_id,
      });
      continue;
    }

    const sch = await tx.schedule.findFirst({
      where: { id: item.schedule_id, is_deleted: false },
      select: {
        schedulePriceCards: { select: { price_card_id: true }, orderBy: [{ is_default: 'desc' }] },
        product_id: true,
        start_datetime: true,
        product_time_slot: { select: { time_slot_range_id: true } },
      },
    });

    let naturalCardId: number | null = null;
    if (sch?.schedulePriceCards?.[0]?.price_card_id) {
      naturalCardId = Number(sch.schedulePriceCards?.[0]?.price_card_id);
    } else {
      const ecBySchedule = await tx.event_config.findFirst({
        where: { schedule_id: item.schedule_id, is_deleted: false },
        select: { price_card_id: true },
      });
      if (ecBySchedule?.price_card_id) {
        naturalCardId = Number(ecBySchedule.price_card_id);
      } else {
        const rangeId = sch?.product_time_slot?.time_slot_range_id;
        if (sch?.product_id != null && rangeId != null) {
          const ecBySlot = await tx.event_config.findFirst({
            where: { product_id: sch.product_id, start_datetime: sch.start_datetime, is_deleted: false },
            select: { price_card_id: true },
          });
          if (ecBySlot?.price_card_id) naturalCardId = Number(ecBySlot.price_card_id);
        }
      }
    }

    if (naturalCardId == null) {
      throw new Error(`Cannot resolve natural price card for reservation item ${item.id} (schedule ${item.schedule_id})`);
    }

    const priceResult = await pgGetPriceCard(
      tx,
      naturalCardId,
      item.product_id,
      item.ticket_class_id,
      item.ticket_type_id,
    );
    const unitFromCard = Number(priceResult.unit_price ?? 0);
    if (!Number.isFinite(unitFromCard) || unitFromCard <= 0) {
      throw new Error(
        `No unit price on natural price card ${naturalCardId} for product ${item.product_id} (class ${item.ticket_class_id}, type ${item.ticket_type_id})`,
      );
    }
    await persistItemPricingUpsert(booking, tx, reservationId, item as any, unitFromCard, {
      ...priceResult,
      event_pricing_id: null,
    });
  }

  return aggregateTotals(tx, reservationId);
}

async function snapshotRollback(tx: Prisma.TransactionClient, reservationId: string, saleChannelId?: number | null) {
  const res = await tx.reservation.findFirst({ where: { id: reservationId }, select: { sub_total: true, tax_amount: true } });
  const items = await tx.reservation_item.findMany({
    where: { reservation_id: reservationId, is_deleted: false, is_active: true },
    select: {
      id: true,
      unit_price: true,
      tax_amount: true,
      total_price: true,
      is_tax_exclusive: true,
      event_pricing_id: true,
    },
  });
  const lines: PriceCardVoucherRollback['lines'] = [];
  for (const row of items) {
    const taxRows = await tx.reservation_item_tax.findMany({
      where: { reservation_item_id: row.id, is_deleted: false },
      select: { tax_type_id: true, tax_nature: true, tax_value: true, tax_amount: true },
    });
    lines.push({
      reservation_item_id: row.id,
      unit_price: Number(row.unit_price),
      tax_amount: Number(row.tax_amount ?? 0),
      total_price: Number(row.total_price ?? 0),
      is_tax_exclusive: row.is_tax_exclusive,
      event_pricing_id:
        row.event_pricing_id != null && Number.isFinite(Number(row.event_pricing_id))
          ? Number(row.event_pricing_id)
          : null,
      taxes: taxRows.map(t => ({
        tax_type_id: t.tax_type_id as number,
        tax_nature: t.tax_nature != null ? String(t.tax_nature) : null,
        tax_value: Number(t.tax_value ?? 0),
        tax_amount: Number(t.tax_amount ?? 0),
      })),
    });
  }

  return {
    version: 1 as const,
    reservation_sub_total: Number(res?.sub_total ?? 0),
    reservation_tax_amount: Number(res?.tax_amount ?? 0),
    sale_channel_id: saleChannelId ?? null,
    lines,
  };
}

async function restoreRollback(
  tx: Prisma.TransactionClient,
  reservationId: string,
  snapshot: PriceCardVoucherRollback,
): Promise<void> {
  for (const line of snapshot.lines) {
    await tx.reservation_item.update({
      where: { id: line.reservation_item_id },
      data: {
        unit_price: new Prisma.Decimal(ruRound(line.unit_price)),
        tax_amount: new Prisma.Decimal(ruRound(line.tax_amount)),
        total_price: new Prisma.Decimal(ruRound(line.total_price)),
        is_tax_exclusive: line.is_tax_exclusive,
        event_pricing_id:
          line.event_pricing_id != null && Number.isFinite(Number(line.event_pricing_id))
            ? Number(line.event_pricing_id)
            : null,
      },
    });
    const taxTypeIds = line.taxes.map(t => t.tax_type_id).filter(id => id != null);
    if (taxTypeIds.length > 0) {
      await tx.reservation_item_tax.updateMany({
        where: { reservation_item_id: line.reservation_item_id, is_deleted: false, tax_type_id: { notIn: taxTypeIds } },
        data: { is_deleted: true, is_active: false },
      });
    } else {
      await tx.reservation_item_tax.updateMany({
        where: { reservation_item_id: line.reservation_item_id, is_deleted: false },
        data: { is_deleted: true, is_active: false },
      });
    }

    for (const t of line.taxes) {
      const amt = ruRound(t.tax_amount);
      await tx.reservation_item_tax.upsert({
        where: {
          reservation_item_tax_unique: {
            reservation_item_id: line.reservation_item_id,
            tax_type_id: t.tax_type_id,
          },
        },
        create: {
          reservation_id: reservationId,
          reservation_item_id: line.reservation_item_id,
          tax_type_id: t.tax_type_id,
          tax_nature: (t.tax_nature as TaxType) ?? undefined,
          tax_value: t.tax_value,
          tax_amount: amt,
        },
        update: {
          tax_nature: (t.tax_nature as TaxType) ?? undefined,
          tax_value: t.tax_value,
          tax_amount: amt,
          is_active: true,
          is_deleted: false,
        },
      });
    }
  }
}

function grandAfterGift(
  reservation: { gift_card_applied?: boolean | null; gift_card_amount?: unknown } | null,
  preGiftGrand: number,
): number {
  const pre = ruRound(preGiftGrand);
  if (!reservation?.gift_card_applied) return pre;
  const giftRaw = Number(reservation.gift_card_amount ?? 0);
  if (!Number.isFinite(giftRaw) || giftRaw <= 0) return pre;
  const applied = Math.min(giftRaw, Math.max(pre, 0));
  return ruRound(Math.max(pre - applied, 0));
}

// ---------------------------------------------------------------------------

export async function bookingUpsertRemoveVoucher(
  booking: BookingTaxProvider,
  tx: Prisma.TransactionClient,
  reservation_id: string,
): Promise<BookingApplyVoucherResult | null> {
  const reservationRow = await tx.reservation.findFirst({ where: { id: reservation_id, is_deleted: false } });
  if (!reservationRow) throw new Error('Reservation was not found');

  const appliedOffer = await tx.offers_log.findFirst({
    where: {
      reservation_id,
      booking_status: { in: ['LOCKED', 'APPLIED', 'COMPLETED'] },
      is_deleted: false,
    },
    include: {
      voucher: {
        select: {
          id: true,
          code: true,
          name: true,
          product_type: true,
          is_price_card_based: true,
          eventPricingVouchers: {
            where: { is_deleted: false, is_active: true },
            select: { id: true, is_deleted: true, is_active: true },
          },
        },
      },
    },
  });
  if (!appliedOffer?.voucher) return null;

  const voucherRow = appliedOffer.voucher as {
    id: number;
    code: string;
    name: string;
    is_price_card_based: boolean | null;
  };
  const metaObj =
    appliedOffer.metadata != null && typeof appliedOffer.metadata === 'object' && !Array.isArray(appliedOffer.metadata)
      ? (appliedOffer.metadata as Record<string, unknown>)
      : {};

  const rollbackSnapshot =
    metaObj['price_card_voucher_rollback'] != null &&
    typeof metaObj['price_card_voucher_rollback'] === 'object' &&
    !Array.isArray(metaObj['price_card_voucher_rollback']) &&
    (metaObj['price_card_voucher_rollback'] as PriceCardVoucherRollback).version === 1 &&
    Array.isArray((metaObj['price_card_voucher_rollback'] as PriceCardVoucherRollback).lines)
      ? (metaObj['price_card_voucher_rollback'] as PriceCardVoucherRollback)
      : undefined;

  const hadLineRepricing = Boolean(voucherRow.is_price_card_based) || usesEventPricingDiscount(voucherRow);

  if (rollbackSnapshot?.lines?.length) {
    await restoreRollback(tx, reservation_id, rollbackSnapshot);
  } else if (hadLineRepricing) {
    const saleHint =
      rollbackSnapshot?.sale_channel_id ?? (await inferSaleChannelIdFromSchedule(tx, reservation_id));
    await repriceLinesNatural(booking, tx, reservation_id, saleHint);
  }

  const { sub_total: subTotal, tax_amount: taxAmount } = await aggregateTotals(tx, reservation_id);
  const baseAfterRemove = ruRound(subTotal + taxAmount);

  const reservationGiftSnap = await tx.reservation.findFirst({
    where: { id: reservation_id },
    select: { gift_card_applied: true, gift_card_amount: true },
  });
  const gt = grandAfterGift(reservationGiftSnap as any, baseAfterRemove);

  await tx.reservation.update({
    where: { id: reservation_id },
    data: {
      sub_total: new Prisma.Decimal(subTotal),
      tax_amount: new Prisma.Decimal(taxAmount),
      discount_amount: new Prisma.Decimal(0),
      grand_total: new Prisma.Decimal(gt),
    },
  });

  await tx.offers_log.update({
    where: { id: appliedOffer.id },
    data: { booking_status: 'CANCELLED' },
  });

  return {
    sub_total: subTotal,
    tax_amount: taxAmount,
    discount_amount: 0,
    grand_total: gt,
    discounts: [],
  };
}

// ---------------------------------------------------------------------------

function hasEv(voucher: any): boolean {
  const rows = voucher?.eventPricingVouchers as { is_deleted?: boolean | null; is_active?: boolean | null }[] | undefined;
  if (!Array.isArray(rows)) return false;
  return rows.some(r => r && !r.is_deleted && r.is_active !== false);
}

function isEventTypeVoucher(voucher: any): boolean {
  return voucher?.product_type === product_type.EVENT;
}

function usesCartLevelAmountDiscount(voucher: any): boolean {
  if (voucher.is_price_card_based || isEventTypeVoucher(voucher)) return false;
  if (voucher.value_type == null || voucher.value == null) return false;
  if (voucher.voucher_type === 'AMOUNT' || voucher.voucher_type === 'BANK_OFFER') return true;
  return voucher.voucher_type === 'BXGY' && normalizeBxgy(voucher.bxgy_type) === 'AMOUNT';
}

function usesEventPricingDiscount(voucher: any): boolean {
  if (isEventTypeVoucher(voucher)) return true;
  if (hasEv(voucher) && !usesCartLevelAmountDiscount(voucher)) return true;
  return false;
}

async function validateEventVoucherApplicability(
  tx: Prisma.TransactionClient,
  voucher: any,
  reservationItems: any[],
  saleChannelId: number | null | undefined,
): Promise<void> {
  const saleCh =
    saleChannelId != null && Number.isFinite(Number(saleChannelId)) && Number(saleChannelId) > 0
      ? Number(saleChannelId)
      : 0;
  if (saleCh <= 0) {
    throw new Error('Sale channel is required to apply this event voucher');
  }

  const eventLines = (reservationItems ?? []).filter(i => lineIsEvent(i));
  if (eventLines.length === 0) {
    throw new Error('This event voucher requires at least one event ticket in the cart');
  }

  let matchedLines = 0;
  for (const item of eventLines) {
    const scheduleId = Number(item.schedule_id);
    const ticketClassId = Number(item.ticket_class_id ?? item.ticket_class?.id);
    const ticketTypeId = Number(item.ticket_type_id ?? item.ticket_type?.id);
    if (!Number.isFinite(scheduleId) || scheduleId <= 0) continue;
    if (!Number.isFinite(ticketClassId) || ticketClassId <= 0) continue;
    if (!Number.isFinite(ticketTypeId) || ticketTypeId <= 0) continue;

    const resolved = await resolveEventPricingVoucherLine(
      tx,
      voucher.id,
      scheduleId,
      ticketClassId,
      ticketTypeId,
      saleCh,
    );
    if (resolved) matchedLines += 1;
  }

  if (matchedLines === 0) {
    throw new Error(
      'This voucher is not applicable for the selected event tickets, schedules, or sale channel',
    );
  }
}

async function validateEventVoucherScheduleRedemptions(
  tx: Prisma.TransactionClient,
  voucher: any,
  reservationItems: any[],
): Promise<void> {
  const rows = (voucher.voucherScheduleUsages ?? []).filter(
    (u: { is_deleted?: boolean; is_active?: boolean }) => u && !u.is_deleted && u.is_active !== false,
  );
  if (rows.length === 0) return;

  const cappedBySchedule = rows.filter(
    (u: { max_redemptions?: number | null }) =>
      u.max_redemptions != null && Number.isFinite(Number(u.max_redemptions)),
  );
  if (cappedBySchedule.length === 0) return;

  const scheduleIdsInCart = [
    ...new Set(
      (reservationItems ?? [])
        .map(i => Number(i.schedule_id))
        .filter(id => Number.isFinite(id) && id > 0),
    ),
  ];

  for (const usage of cappedBySchedule) {
    const scheduleId = Number(usage.schedule_id);
    if (!scheduleIdsInCart.includes(scheduleId)) continue;

    const max = Number(usage.max_redemptions);
    const cartQty = (reservationItems ?? [])
      .filter(i => Number(i.schedule_id) === scheduleId)
      .reduce((s, i) => s + (Number(i.quantity) || 0), 0);

    const used = await tx.booking_record.count({
      where: {
        voucher_id: voucher.id,
        schedule_id: scheduleId,
        is_deleted: false,
      },
    });

    if (used + cartQty > max) {
      throw new Error(
        `Voucher has reached maximum redemptions for this schedule (${max} allowed, ${used} already used)`,
      );
    }
  }
}

function normalizeBxgy(raw: string | null | undefined): 'AMOUNT' | 'QUANTITY' {
  return raw === 'AMOUNT' ? 'AMOUNT' : 'QUANTITY';
}

function itemMatchesApp(item: any, app: any, skipPc?: boolean, saleChannelId?: number | null): boolean {
  if (app.product_id != null && item.product_id !== app.product_id) return false;
  if (app.ticket_class_id != null && Number(item.ticket_class_id ?? item.ticket_class?.id) !== app.ticket_class_id)
    return false;
  if (app.ticket_type_id != null && Number(item.ticket_type_id ?? item.ticket_type?.id) !== app.ticket_type_id)
    return false;
  if (app.sale_channel_id != null && Number(saleChannelId) !== app.sale_channel_id) return false;
  if (app.price_card_id != null && !skipPc) {
    const schPc = item.schedule?.price_card_id ?? null;
    if (schPc == null || Number(schPc) !== Number(app.price_card_id)) return false;
  }
  return true;
}

function eligibleLines(voucher: any, reservationItems: any[], organizationId: number, saleChannelId?: number | null) {
  const items = reservationItems ?? [];

  if (isEventTypeVoucher(voucher)) {
    return items.filter((item: any) => lineIsEvent(item));
  }

  const appsAll = voucher.voucherApplicabilities ?? [];
  const orgApps = appsAll.filter((a: any) => a.organization_id === organizationId);
  const skipPc = Boolean(voucher.is_price_card_based) || hasEv(voucher);
  if (appsAll.length === 0) return [...items];
  if (orgApps.length === 0) return [];
  return items.filter((item: any) =>
    orgApps.some((app: any) =>
      itemMatchesApp(item, app, skipPc ? true : Boolean(voucher.is_price_card_based), saleChannelId),
    ),
  );
}

function lineTotal(item: any): number {
  const qty = Number(item.quantity) || 0;
  const fromTotal =
    item.total_price != null && item.total_price !== '' ? Number(item.total_price) : Number.NaN;
  if (Number.isFinite(fromTotal)) return fromTotal;
  const unit = Number(item.unit_price ?? 0);
  const addons = Number(item.addon_amount ?? 0);
  return unit * qty + addons;
}

function lineSub(item: any): number {
  const qty = Number(item.quantity) || 0;
  return Number(item.unit_price ?? 0) * qty + Number(item.addon_amount ?? 0);
}

function parseRollbackSnapshot(metadata: unknown): PriceCardVoucherRollback | undefined {
  if (metadata == null || typeof metadata !== 'object' || Array.isArray(metadata)) return undefined;
  const raw = (metadata as Record<string, unknown>)['price_card_voucher_rollback'];
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const snap = raw as PriceCardVoucherRollback;
  if (snap.version !== 1 || !Array.isArray(snap.lines)) return undefined;
  return snap;
}

/** EVENT lines: discount = pre-voucher line total − current (voucher) line total. */
function computeEventLineRepricingDiscount(
  rollbackSnapshot: PriceCardVoucherRollback | undefined,
  currentItems: any[],
): number {
  if (!rollbackSnapshot?.lines?.length || !currentItems?.length) return 0;

  const snapById = new Map(rollbackSnapshot.lines.map(l => [l.reservation_item_id, l]));
  let total = 0;

  for (const item of currentItems) {
    if (item?.is_deleted) continue;
    if (!lineIsEvent(item)) continue;

    const snap = snapById.get(Number(item.id));
    if (!snap) continue;

    const existingTotal = Number(snap.total_price ?? 0);
    const currentTotal = lineTotal(item);
    if (!Number.isFinite(existingTotal) || !Number.isFinite(currentTotal)) continue;

    total += Math.max(0, ruRound(existingTotal - currentTotal));
  }

  return ruRound(total);
}

function resolveSummaryDiscountAmount(
  storedDiscount: number,
  rollbackSnapshot: PriceCardVoucherRollback | undefined,
  currentItems: any[],
): number {
  const eventDelta = computeEventLineRepricingDiscount(rollbackSnapshot, currentItems);
  if (eventDelta > 0) return eventDelta;
  return ruRound(storedDiscount);
}

function sumTotals(eligibleItems: any[]) {
  return eligibleItems.reduce((s, i) => s + lineTotal(i), 0);
}

function sumSubs(eligibleItems: any[]) {
  return eligibleItems.reduce((s, i) => s + lineSub(i), 0);
}

function perUnitArrays(item: any): number[] {
  const qty = Number(item.quantity) || 0;
  if (qty <= 0) return [];
  const lineTotalAmt = lineTotal(item);
  if (!Number.isFinite(lineTotalAmt) || lineTotalAmt <= 0) return [];
  const unitAmt = lineTotalAmt / qty;
  return Array.from({ length: qty }, () => unitAmt);
}

function bxgyQtyDiscount(voucher: any, eligibleItems: any[], eligibleSubtotal: number): number {
  const buyQ = Number(voucher.buy_quantity) || 0;
  const getQ = Number(voucher.get_quantity) || 0;
  const unitAmountsByClass = new Map<number, number[]>();
  for (const item of eligibleItems) {
    const classId = Number(item.ticket_class_id ?? item.ticket_class?.id);
    if (!Number.isFinite(classId)) continue;
    const units = perUnitArrays(item);
    if (units.length === 0) continue;
    const existing = unitAmountsByClass.get(classId) ?? [];
    existing.push(...units);
    unitAmountsByClass.set(classId, existing);
  }

  const bxgyType = normalizeBxgy(voucher.bxgy_type);
  const capRaw = voucher.max_discount_amount ? Number(voucher.max_discount_amount) : Number.POSITIVE_INFINITY;

  if (bxgyType === 'AMOUNT') {
    if (buyQ <= 0 || getQ <= 0) return 0;
    const groupSize = buyQ + getQ;
    if (groupSize <= 0) return 0;

    const discountedUnitAmounts: number[] = [];
    for (const unitAmounts of unitAmountsByClass.values()) {
      if (unitAmounts.length < groupSize) continue;
      const sortedAsc = [...unitAmounts].sort((a, b) => a - b);
      const groupCount = Math.floor(sortedAsc.length / groupSize);
      if (groupCount <= 0) continue;
      const discountedUnits = groupCount * getQ;
      discountedUnitAmounts.push(...sortedAsc.slice(0, discountedUnits));
    }
    if (!discountedUnitAmounts.length) return 0;
    let rawDiscount = 0;
    if (voucher.value_type === 'PERCENTAGE' && voucher.value != null) {
      rawDiscount =
        ((discountedUnitAmounts.reduce((s, x) => s + x, 0) * Number(voucher.value)) || 0) / 100;
    } else if (voucher.value_type === 'FIXED_AMOUNT' && voucher.value != null) {
      rawDiscount = discountedUnitAmounts.reduce(
        (s, x) => s + Math.min(Number(voucher.value) || 0, x),
        0,
      );
    }
    return Math.min(rawDiscount, capRaw, eligibleSubtotal);
  }

  const groupSize = buyQ + getQ > 0 ? buyQ + getQ : getQ + 1;
  const discountedUnitAmounts: number[] = [];
  for (const unitAmounts of unitAmountsByClass.values()) {
    if (unitAmounts.length < groupSize) continue;
    const sortedAsc = [...unitAmounts].sort((a, b) => a - b);
    const groupCount = Math.floor(sortedAsc.length / groupSize);
    const discountedUnits = groupCount * getQ;
    discountedUnitAmounts.push(...sortedAsc.slice(0, discountedUnits));
  }
  if (!discountedUnitAmounts.length) return 0;

  let rawDiscount = 0;
  if (voucher.value_type === 'PERCENTAGE' && voucher.value != null) {
    rawDiscount = ((discountedUnitAmounts.reduce((s, x) => s + x, 0) * Number(voucher.value)) || 0) / 100;
  } else if (voucher.value_type === 'FIXED_AMOUNT' && voucher.value != null) {
    rawDiscount = discountedUnitAmounts.reduce((s, x) => s + Math.min(Number(voucher.value) || 0, x), 0);
  } else {
    rawDiscount = discountedUnitAmounts.reduce((s, x) => s + x, 0);
  }
  return Math.min(rawDiscount, capRaw, eligibleSubtotal);
}

function computeDiscount(
  voucher: any,
  reservationItems: any[],
  organizationId: number,
  saleChannelId?: number | null,
): number {
  if (voucher.is_price_card_based || usesEventPricingDiscount(voucher)) return 0;
  const elig = eligibleLines(voucher, reservationItems, organizationId, saleChannelId);
  const eligibleTotal =
    voucher.voucher_type === 'BANK_OFFER' ? sumSubs(elig) : sumTotals(elig);

  const pctOrFixed = (vt: string, value: number) => {
    if (vt === 'FIXED_AMOUNT') return Math.min(value, eligibleTotal);
    if (vt === 'PERCENTAGE') {
      const raw = (eligibleTotal * value) / 100;
      const cap = voucher.max_discount_amount ? Number(voucher.max_discount_amount) : Number.POSITIVE_INFINITY;
      return Math.min(raw, cap, eligibleTotal);
    }
    return 0;
  };

  if (voucher.voucher_type === 'BANK_OFFER') {
    if (!voucher.value_type || voucher.value == null) return 0;
    return pctOrFixed(voucher.value_type, Number(voucher.value));
  }
  if (voucher.voucher_type === 'BXGY') {
    if (normalizeBxgy(voucher.bxgy_type) === 'AMOUNT') {
      if (!voucher.value_type || voucher.value == null)
        throw new Error('Voucher discount configuration is incomplete');
      return bxgyQtyDiscount(voucher, elig, eligibleTotal);
    }
    return bxgyQtyDiscount(voucher, elig, eligibleTotal);
  }

  if (!voucher.value_type || voucher.value == null) throw new Error('Voucher discount configuration is incomplete');
  return pctOrFixed(voucher.value_type, Number(voucher.value));
}

async function expiredLocksCleanup(tx: Prisma.TransactionClient) {
  await tx.offers_log.updateMany({
    where: { booking_status: 'LOCKED', created_at: { lt: new Date(Date.now() - 15 * 60 * 1000) }, is_deleted: false },
    data: { booking_status: 'EXPIRED' },
  });
}

async function validateVoucher(
  voucher: any,
  prismaClient: Prisma.TransactionClient,
  params: {
    reservationDate: Date;
    dayOfWeek: DayOfWeek | null;
    organizationId: number;
    reservationItems: any[];
    reservationSubTotal: number;
    reservationId: string;
    customerEmail?: string | null;
    customerPhone: number | null;
    saleChannelId?: number | null;
  },
) {
  const { reservationDate, dayOfWeek, organizationId, reservationItems, reservationSubTotal } = params;

  if (voucher.is_deleted) throw new Error('This voucher was deleted');
  if (voucher.voucher_status !== 'ACTIVE')
    throw new Error(`This voucher is not active. Current status: ${voucher.voucher_status}`);

  if (!isTemporal(voucher, reservationDate, dayOfWeek)) throw new Error('This voucher cannot be applied at this time');

  if (isEventTypeVoucher(voucher)) {
    if (reservationItems.length) {
      await validateEventVoucherApplicability(
        prismaClient,
        voucher,
        reservationItems,
        params.saleChannelId,
      );
    }
    if (params.saleChannelId != null) {
      await assertReservationItemsOnSaleChannel(
        prismaClient,
        reservationItems,
        Number(params.saleChannelId),
      );
    }
  } else {
    const applicabilities = voucher.voucherApplicabilities ?? [];
    if (applicabilities.length > 0) {
      const orgApps = applicabilities.filter((a: any) => a.organization_id === organizationId);
      if (!orgApps.length) throw new Error('This voucher is not applicable for this organization');

      const allowedSaleIds = orgApps.map((a: any) => a.sale_channel_id).filter((x: any) => x != null).map(Number);
      if (allowedSaleIds.length > 0 && params.saleChannelId != null) {
        if (!allowedSaleIds.includes(Number(params.saleChannelId))) {
          throw new Error('This voucher is not applicable for this sale channel');
        }
      }

      if (params.saleChannelId != null) {
        await assertReservationItemsOnSaleChannel(prismaClient, reservationItems, Number(params.saleChannelId));
      }

      const skipPc = Boolean(voucher.is_price_card_based) || hasEv(voucher);
      const eligibleBucket = eligibleLines(voucher, reservationItems, organizationId, params.saleChannelId);
      if (!eligibleBucket.length) {
        throw new Error('One or more items in your cart are outside the applicability scope of this voucher');
      }

      const hasWildcard = orgApps.some(
        (a: any) =>
          a.product_id == null &&
          a.ticket_class_id == null &&
          a.ticket_type_id == null &&
          a.sale_channel_id == null &&
          a.price_card_id == null,
      );
      if (!hasWildcard && !skipPc) {
        const allowedPcIds = orgApps.map((a: any) => a.price_card_id).filter((x: any) => x != null).map(Number);
        if (allowedPcIds.length > 0) {
          for (const item of reservationItems) {
            const pcId = Number(item.schedule?.price_card_id);
            if (!Number.isFinite(pcId) || !allowedPcIds.includes(pcId)) {
              throw new Error('One or more items use a price card outside this voucher scope');
            }
          }
        }
      }
    }
  }

  const priceCardBased = Boolean(voucher.is_price_card_based);
  if (!priceCardBased) {
    const needsValue =
      voucher.voucher_type === 'AMOUNT' ||
      (voucher.voucher_type === 'BXGY' && normalizeBxgy(voucher.bxgy_type) === 'AMOUNT');
    if (needsValue && (!voucher.value_type || voucher.value == null))
      throw new Error('Voucher discount configuration is incomplete');
  }

  if (voucher.min_transaction_amount != null) {
    const minAmt = Number(voucher.min_transaction_amount);
    if (reservationSubTotal < minAmt)
      throw new Error(`Minimum transaction amount of ${minAmt} is required for this voucher`);
  }

  if (isEventTypeVoucher(voucher) && reservationItems.length) {
    await validateEventVoucherScheduleRedemptions(prismaClient, voucher, reservationItems);
  }

  if (voucher.max_redemptions != null) {
    const count = await prismaClient.booking_record.count({ where: { voucher_id: voucher.id, is_deleted: false } });
    if (count >= voucher.max_redemptions)
      throw new Error(`Voucher has reached maximum redemptions limit (${voucher.max_redemptions})`);
  }
  const { customerEmail } = params;
  if (voucher.max_redemptions_per_user != null && (customerEmail || params.customerPhone)) {
    const count = await prismaClient.booking_record.count({
      where: {
        voucher_id: voucher.id,
        is_deleted: false,
        ...(customerEmail ? { customer_email: customerEmail } : { customer_phone: String(params.customerPhone) }),
      },
    });
    if (count >= voucher.max_redemptions_per_user)
      throw new Error(
        `You have reached the maximum redemptions per user limit (${voucher.max_redemptions_per_user}) for this voucher`,
      );
  }

  if (voucher.min_cart_items != null) {
    const totalTickets = reservationItems.reduce((s: number, i: any) => s + (i.quantity || 0), 0);
    if (totalTickets < voucher.min_cart_items)
      throw new Error(`Minimum ${voucher.min_cart_items} ticket(s) per redemption is required for this voucher`);
  }

}

function resolveDiscountBasisLabel(voucher: any): string {
  if (voucher.is_price_card_based) return 'PRICE_CARD';
  if (usesEventPricingDiscount(voucher)) return 'EVENT_PRICING';
  if (voucher.voucher_type === 'BANK_OFFER') return 'BANK_OFFER';
  if (voucher.voucher_type === 'BXGY') return 'BXGY';
  return voucher.value_type || '';
}

async function repricingApply(
  booking: BookingTaxProvider,
  tx: Prisma.TransactionClient,
  voucher: any,
  reservationId: string,
  reservationItemsSnapshot: any[],
  saleChannelId?: number | null,
) {
  const items = await tx.reservation_item.findMany({
    where: { reservation_id: reservationId, is_deleted: false, is_active: true },
    select: {
      id: true,
      schedule_id: true,
      product_id: true,
      product_type: true,
      ticket_class_id: true,
      ticket_type_id: true,
      quantity: true,
      addon_amount: true,
      course_session_count: true,
      private_session_slots: true,
      private_session_config_id: true,
      product: { select: { product_type: true } },
      schedule: {
        select: {
          schedulePriceCards: {
            select: { price_card_id: true, sale_channel_id: true },
            orderBy: [{ is_default: 'desc' }],
          },
        },
      },
    },
  });

  const snapById = new Map(reservationItemsSnapshot.map((r: any) => [r.id, r]));
  const apps: any[] = voucher.voucherApplicabilities ?? [];
  const hasEvV = usesEventPricingDiscount(voucher);
  const eventTypeVoucher = isEventTypeVoucher(voucher);
  const saleCh =
    saleChannelId != null && Number.isFinite(Number(saleChannelId)) && Number(saleChannelId) > 0
      ? Number(saleChannelId)
      : 0;

  let repriced = 0;
  for (const item of items) {
    const snap = snapById.get(item.id);
    const itemForMatch = snap ? { ...item, schedule: snap.schedule ?? item.schedule } : item;

    if (lineIsEvent(item)) {
      if (!hasEvV) continue;
      if (saleCh <= 0) throw new Error('Sale channel is required to reprice event tickets for this voucher');
      if (
        !eventTypeVoucher &&
        apps.length > 0 &&
        !apps.some((app: any) => itemMatchesApp(itemForMatch, app, true, saleChannelId))
      )
        continue;
      const resolved = await resolveEventPricingVoucherLine(
        tx,
        voucher.id,
        item.schedule_id,
        item.ticket_class_id,
        item.ticket_type_id,
        saleCh,
      );
      if (!resolved) continue;
      repriced += 1;
      await persistItemPricingUpsert(booking, tx, reservationId, item as any, resolved.unit_price, {
        unit_price: resolved.unit_price,
        venue: resolved.venue,
        is_tax_inclusive: resolved.is_tax_inclusive,
        event_pricing_id: resolved.event_pricing_id,
      });
      continue;
    }

    if (eventTypeVoucher) {
      continue;
    }

    const matches = apps
      .filter(
        (a: any) =>
          a &&
          a.price_card_id != null &&
          Number(a.price_card_id) > 0 &&
          itemMatchesApp(itemForMatch, a, Boolean(voucher.is_price_card_based), saleChannelId),
      )
      .sort((a: any, b: any) => {
        const af = [a?.product_id, a?.ticket_class_id, a?.ticket_type_id, a?.sale_channel_id].filter(v => v != null)
          .length;
        const bf = [b?.product_id, b?.ticket_class_id, b?.ticket_type_id, b?.sale_channel_id].filter(v => v != null)
          .length;
        return bf - af;
      });
    const app = matches[0] ?? null;
    if (!app) continue;
    repriced += 1;
    const pcId = Number(app.price_card_id);
    const pr = await pgGetPriceCard(tx, pcId, item.product_id, item.ticket_class_id, item.ticket_type_id);
    const unitFromCard = Number(pr.unit_price ?? 0);
    if (!Number.isFinite(unitFromCard) || unitFromCard <= 0) {
      throw new Error(
        `No unit price found on voucher price card ${pcId} for product ${item.product_id} (class ${item.ticket_class_id}, type ${item.ticket_type_id})`,
      );
    }
    await persistItemPricingUpsert(booking, tx, reservationId, item as any, unitFromCard, {
      ...pr,
      event_pricing_id: null,
    });
  }

  if (repriced === 0) throw new Error('No reservation lines match this voucher applicability; nothing was repriced');
  return aggregateTotals(tx, reservationId);
}

function cardBinsMatch(cardFirst6: string, _cardLast4Unused: string, voucherBankOffers: any[]): boolean {
  const toBin6 = (v: unknown): string => String(v ?? '').replace(/\D/g, '').slice(0, 6);
  const bin6 = toBin6(cardFirst6);
  if (bin6.length !== 6) return false;
  const bin6Num = Number(bin6);
  if (!Number.isFinite(bin6Num)) return false;

  for (const offer of voucherBankOffers || []) {
    for (const rel of offer.bin_ranges ?? []) {
      if (!rel.is_active || rel.is_deleted) continue;
      const bin = rel.bin_range;
      if (!bin?.is_active || bin.is_deleted || !bin.bin_start) continue;

      const startStr = toBin6(bin.bin_start);
      const endStr = toBin6(bin.bin_end);

      if (!endStr) {
        if (bin6 === startStr) return true;
        continue;
      }
      const startNum = Number(startStr);
      const endNum = Number(endStr);
      if (!Number.isFinite(startNum) || !Number.isFinite(endNum)) continue;
      const min = Math.min(startNum, endNum);
      const max = Math.max(startNum, endNum);
      if (min <= bin6Num && bin6Num <= max) return true;
    }
  }
  return false;
}

function inferBankId(voucherBankOffersRows: any[], cardFirst6: string): number | null {
  for (const row of voucherBankOffersRows ?? []) {
    if (row?.bank_id == null) continue;
    const bankRowsWrapped = [
      {
        ...row,
        bin_ranges: (row.bin_ranges ?? []).filter(
          (br: any) =>
            br.is_active &&
            !br.is_deleted &&
            br.bin_range?.is_active &&
            !br.bin_range?.is_deleted,
        ),
      },
    ];
    const hasBinRanges = bankRowsWrapped.some(o => (o.bin_ranges ?? []).length > 0);
    if (hasBinRanges && !cardBinsMatch(cardFirst6, '', bankRowsWrapped)) continue;
    return Number(row.bank_id);
  }
  return null;
}

async function bankOfferSnap(
  tx: Prisma.TransactionClient,
  voucherId: number,
  bankId: number,
  cardFirst6: string,
  cardLast4: string,
) {
  const bank = await tx.bank.findFirst({
    where: { id: bankId, is_deleted: false },
    select: { id: true, name: true },
  });
  const vbo = await tx.voucher_bank_offer.findFirst({
    where: { voucher_id: voucherId, bank_id: bankId },
    include: {
      bin_ranges: {
        where: { is_active: true, is_deleted: false },
        include: { bin_range: { select: { id: true, name: true, bin_start: true, bin_end: true, is_active: true, is_deleted: true } } },
      },
      card_networks: {
        where: { card_network: { is_deleted: false, is_active: true } },
        include: { card_network: { select: { id: true, name: true } } },
      },
    },
  });
  const firstCn = vbo?.card_networks?.find(r => r.card_network)?.card_network ?? null;
  let matched: { id: number; name: string | null; bin_start: string; bin_end: string | null } | null = null;
  for (const rel of vbo?.bin_ranges ?? []) {
    if (!rel.is_active || rel.is_deleted) continue;
    const bn = rel.bin_range as any;
    if (!bn?.is_active || bn.is_deleted || !bn.bin_start) continue;
    if (!bn.bin_end ? cardFirst6 === bn.bin_start : cardFirst6 === bn.bin_start && cardLast4 === bn.bin_end) {
      matched = { id: bn.id, name: bn.name, bin_start: bn.bin_start, bin_end: bn.bin_end };
      break;
    }
  }

  return {
    bank_id: bankId,
    bank_name: bank?.name ?? null,
    card_network_id: firstCn?.id ?? null,
    card_network_name: firstCn?.name ?? null,
    bin_range_id: matched?.id ?? null,
    bin_range_name: matched?.name ?? null,
    bin_range_start: matched?.bin_start ?? null,
    bin_range_end: matched?.bin_end ?? null,
  };
}

export async function bookingUpsertApplyVoucher(
  booking: BookingTaxProvider,
  tx: Prisma.TransactionClient,
  reservation_id: string,
  voucherPayload: VoucherPayload,
  ctx: UpsertReservationOptions,
): Promise<BookingApplyVoucherResult> {
  const organization = ctx.organization_id;
  const saleChannelId = Number(ctx.sale_channel_id);
  if (!Number.isFinite(saleChannelId) || saleChannelId <= 0) {
    throw new Error('Sale channel is required to apply a voucher');
  }

  const trimmedCode = voucherPayload.voucher_code?.trim();
  if (!trimmedCode) throw new Error('voucher_code is required');

  await expiredLocksCleanup(tx);
  await bookingUpsertRemoveVoucher(booking, tx, reservation_id);

  const reservation = await tx.reservation.findFirst({
    where: { id: reservation_id, is_deleted: false },
    include: {
      reservation_items: {
        where: { is_deleted: false },
        select: {
          id: true,
          schedule_id: true,
          product_id: true,
          ticket_class_id: true,
          ticket_type_id: true,
          quantity: true,
          unit_price: true,
          total_price: true,
          addon_amount: true,
          is_tax_exclusive: true,
          tax_amount: true,
          course_session_count: true,
          private_session_slots: true,
          private_session_config_id: true,
          product_type: true,
          schedule: {
            select: {
              start_datetime: true,
              days_of_week: true,
              schedulePriceCards: {
                select: {
                  price_card_id: true,
                  sale_channel_id: true,
                },
                orderBy: [{ is_default: 'desc' }, { updated_at: 'desc' }],
              },
            },
          },
          product: { select: { id: true, business_unit_id: true, product_type: true } },
          ticket_class: { select: { id: true } },
          ticket_type: { select: { id: true } },
        },
      },
    },
  });
  if (!reservation) throw new Error('Reservation was not found');

  const reservationItems = (reservation.reservation_items ?? []).map((row: any) => ({
    ...row,
    schedule: row.schedule
      ? {
          ...row.schedule,
          price_card_id:
            row.schedule?.schedulePriceCards?.[0]?.price_card_id != null
              ? Number(row.schedule.schedulePriceCards[0].price_card_id)
              : undefined,
        }
      : row.schedule,
  }));

  if (!reservationItems.length) throw new Error('This reservation has no items');

  const voucher = await tx.voucher.findFirst({
    where: { is_deleted: false, voucher_status: 'ACTIVE', code: trimmedCode },
    include: {
      voucherApplicabilities: { where: { organization_id: organization } },
      eventPricingVouchers: {
        where: { is_deleted: false, is_active: true },
        select: { id: true, event_pricing_id: true },
      },
      voucherScheduleUsages: {
        where: { is_deleted: false, is_active: true },
        select: {
          id: true,
          product_id: true,
          schedule_id: true,
          max_redemptions: true,
        },
      },
      voucherBankOffers: {
        include: {
          bin_ranges: {
            where: { is_active: true, is_deleted: false },
            include: { bin_range: true },
          },
        },
      },
    },
  });
  if (!voucher) throw new Error('Voucher was not found or is not active');
  if (!voucher.business_unit_id) throw new Error('This voucher is not mapped to any business unit');

  const productBu = [
    ...new Set(reservationItems.map((i: any) => i.product?.business_unit_id).filter(Boolean)),
  ] as number[];
  if (productBu.length !== 1) throw new Error('Reservation contains products from multiple business units');
  if (Number(voucher.business_unit_id) !== Number(productBu[0])) {
    throw new Error('This voucher is not applicable for this product business unit');
  }

  const userMatch: any[] = [];
  if (reservation.email) userMatch.push({ email: reservation.email });
  if (reservation.phone) userMatch.push({ phone: reservation.phone });
  if (userMatch.length) {
    const activeUserLock = await tx.offers_log.findFirst({
      where: {
        reservation_id,
        voucher_id: voucher.id,
        booking_status: { in: ['LOCKED', 'APPLIED', 'COMPLETED'] },
        is_deleted: false,
        OR: userMatch,
      },
    });
    if (activeUserLock) throw new Error('This voucher is already being used by you');
  }

  let bankIdForMeta: number | null = null;
  let cardFirst6Trim = '';
  let cardLast4Trim = '';

  if (voucher.voucher_type === 'BANK_OFFER') {
    const cn = voucherPayload.card_number?.trim();
    if (!cn) throw new Error('Card number is required for bank offers');
    const assembledMatch = /^(\d{6})xxxx(\d{4})$/.exec(cn);
    if (!assembledMatch || assembledMatch[1] == null || assembledMatch[2] == null) {
      throw new Error('The card number format is invalid. Expected format: 123456xxxx1234');
    }
    cardFirst6Trim = assembledMatch[1];
    cardLast4Trim = assembledMatch[2];
    bankIdForMeta = inferBankId(voucher.voucherBankOffers ?? [], cardFirst6Trim);
    if (bankIdForMeta == null) throw new Error('Unable to match this card to an eligible bank for this offer');
  } else if (voucherPayload.card_number?.trim()) {
    throw new Error('Card number is only required for bank offer vouchers');
  }

  const reservationDate = new Date();
  const dayOfWeek = dateToDayOfWeek(reservationDate);
  if (!dayOfWeek) throw new Error('Invalid reservation day');

  const productIds = [...new Set(reservationItems.map((i: any) => i.product_id))];
  const productIdForLog = productIds.length === 1 ? productIds[0] : null;

  let subTotal = Number(reservation.sub_total);

  let posUserId = ctx.pos_user_id != null && Number(ctx.pos_user_id) > 0 ? Number(ctx.pos_user_id) : null;
  if (posUserId == null) {
    const fallbackPosUser = await tx.users.findFirst({
      where: { is_deleted: false, is_active: true, is_pos_user: true },
      select: { id: true },
    });
    if (!fallbackPosUser) {
      throw new Error('No POS user is available to record voucher application');
    }
    posUserId = fallbackPosUser.id;
  }

  const lockEntry = await tx.offers_log.create({
    data: {
      reservation_id,
      voucher_id: voucher.id,
      product_id: productIdForLog,
      customer_name: reservation.customer_name,
      email: reservation.email,
      phone: reservation.phone,
      pos_user_id: posUserId,
      pos_user_name: ctx.pos_user_name ?? '',
      offer_code: voucher.code,
      offer_name: voucher.name,
      booking_status: 'LOCKED',
    },
  });

  await validateVoucher(voucher, tx, {
    reservationDate,
    dayOfWeek,
    organizationId: organization,
    reservationItems,
    reservationSubTotal: subTotal,
    reservationId: reservation_id,
    customerEmail: reservation.email,
    customerPhone: reservation.phone ? Number(reservation.phone) : null,
    saleChannelId,
  });

  const repricingVoucherTypes =
    voucher.voucher_type === 'AMOUNT' ||
    voucher.voucher_type === 'BANK_OFFER' ||
    (voucher.voucher_type === 'BXGY' && normalizeBxgy(voucher.bxgy_type) === 'AMOUNT');

  const needsRepricing =
    repricingVoucherTypes &&
    (Boolean(voucher.is_price_card_based) || usesEventPricingDiscount(voucher));

  let itemsForDiscount: any[] = reservationItems;
  let priceCardRollbackMeta: PriceCardVoucherRollback | undefined;

  if (needsRepricing) {
    if (usesEventPricingDiscount(voucher) && reservationItems.some((line: any) => lineIsEvent(line))) {
      if (saleChannelId == null || !Number.isFinite(saleChannelId) || saleChannelId <= 0) {
        throw new Error('Sale channel is required to apply this voucher to event tickets');
      }
    }

    priceCardRollbackMeta = await snapshotRollback(tx, reservation_id, saleChannelId);
    const totals = await repricingApply(
      booking,
      tx,
      voucher,
      reservation_id,
      reservationItems,
      saleChannelId,
    );
    subTotal = totals.sub_total;

    const reloaded = await tx.reservation_item.findMany({
      where: { reservation_id, is_deleted: false, is_active: true },
      select: {
        id: true,
        schedule_id: true,
        product_id: true,
        ticket_class_id: true,
        ticket_type_id: true,
        quantity: true,
        unit_price: true,
        total_price: true,
        addon_amount: true,
        is_tax_exclusive: true,
        course_session_count: true,
        private_session_slots: true,
        private_session_config_id: true,
        product_type: true,
        tax_amount: true,
        schedule: {
          select: {
            start_datetime: true,
            days_of_week: true,
            schedulePriceCards: {
              select: { price_card_id: true, sale_channel_id: true },
              orderBy: [{ is_default: 'desc' }, { updated_at: 'desc' }],
            },
          },
        },
        product: { select: { id: true, business_unit_id: true, product_type: true } },
        ticket_class: { select: { id: true } },
        ticket_type: { select: { id: true } },
      },
    });
    itemsForDiscount = reloaded.map((row: any) => ({
      ...row,
      schedule: row.schedule
        ? {
            ...row.schedule,
            price_card_id:
              row.schedule?.schedulePriceCards?.[0]?.price_card_id != null
                ? Number(row.schedule.schedulePriceCards[0].price_card_id)
                : undefined,
          }
        : row.schedule,
    }));
  }

  const discountAmount = computeDiscount(voucher, itemsForDiscount, organization, saleChannelId);
  let taxAmount = 0;
  if (needsRepricing) {
    const agg = await aggregateTotals(tx, reservation_id);
    taxAmount = agg.tax_amount;
    subTotal = agg.sub_total;
  } else {
    taxAmount = reservationItems.reduce((acc: number, row: any) => acc + Number(row.tax_amount || 0), 0);
  }

  const preGiftGrand = ruRound(subTotal + taxAmount - discountAmount);

  await tx.reservation.update({
    where: { id: reservation_id },
    data: {
      discount_amount: new Prisma.Decimal(discountAmount),
      grand_total: new Prisma.Decimal(grandAfterGift(reservation as any, preGiftGrand)),
      ...(needsRepricing
        ? {
            sub_total: new Prisma.Decimal(subTotal),
            tax_amount: new Prisma.Decimal(taxAmount),
          }
        : {}),
    },
  });

  const offerMeta: Record<string, unknown> = {};
  if (voucher.voucher_type === 'BANK_OFFER' && bankIdForMeta != null && cardFirst6Trim && cardLast4Trim) {
    const snap = await bankOfferSnap(tx, voucher.id, bankIdForMeta, cardFirst6Trim, cardLast4Trim);
    offerMeta['bank_offer_checkout'] = { ...snap, amount_collectable_from_bank: discountAmount };
  }
  if (priceCardRollbackMeta) {
    offerMeta['price_card_voucher_rollback'] = priceCardRollbackMeta;
  }

  await tx.offers_log.update({
    where: { id: lockEntry.id },
    data: {
      booking_status: 'APPLIED',
      value_type: voucher.value_type,
      discount_amount: new Prisma.Decimal(discountAmount),
      ...(Object.keys(offerMeta).length > 0 ? { metadata: offerMeta as Prisma.InputJsonValue } : {}),
    },
  });

  const eligibleOffer = eligibleLines(voucher, itemsForDiscount, organization, saleChannelId);
  const eligibleBasisAmount =
    voucher.voucher_type === 'BANK_OFFER' ? sumSubs(eligibleOffer) : sumTotals(eligibleOffer);

  const refreshed = await tx.reservation.findFirst({
    where: { id: reservation_id },
    select: { sub_total: true, tax_amount: true, discount_amount: true, grand_total: true },
  });

  const subOut = Number(refreshed?.sub_total ?? subTotal);
  const taxOut = Number(refreshed?.tax_amount ?? taxAmount);
  const storedDisc = Number(refreshed?.discount_amount ?? discountAmount);
  const discOut = resolveSummaryDiscountAmount(storedDisc, priceCardRollbackMeta, itemsForDiscount);
  const grandOut = Number(refreshed?.grand_total ?? grandAfterGift(reservation as any, preGiftGrand));

  const discountEntry = {
    voucher_code: voucher.code,
    voucher_name: voucher.name,
    discount_amount: discOut,
    value_type: voucher.value_type ?? (voucher.is_price_card_based ? 'PRICE_CARD' : ''),
    discount_basis: resolveDiscountBasisLabel(voucher),
    original_amount: eligibleBasisAmount,
    discounted_amount: Math.max(0, eligibleBasisAmount - discOut),
    percentage:
      voucher.value_type === 'PERCENTAGE' && voucher.value != null ? Number(voucher.value) : undefined,
    fixed_amount:
      voucher.value_type === 'FIXED_AMOUNT' && voucher.value != null ? Number(voucher.value) : undefined,
    max_discount_cap:
      voucher.max_discount_amount != null ? Number(voucher.max_discount_amount) : undefined,
    min_transaction_amount:
      voucher.min_transaction_amount != null ? Number(voucher.min_transaction_amount) : undefined,
    is_price_card_based: Boolean(voucher.is_price_card_based),
  };

  return {
    sub_total: subOut,
    tax_amount: taxOut,
    discount_amount: discOut,
    grand_total: grandOut,
    discounts: [discountEntry],
  };
}

/** Build `summary.discounts` for get-reservation when an offer is applied (no repricing). */
export function buildVoucherDiscountSummaryForReservation(
  reservation: { discount_amount?: unknown },
  appliedOffer: {
    offer_code: string;
    offer_name: string;
    discount_amount: unknown;
    value_type: string | null;
    metadata?: unknown;
    voucher: {
      code: string;
      name: string;
      value_type: string | null;
      value: unknown;
      voucher_type: string | null;
      bxgy_type: string | null;
      is_price_card_based: boolean | null;
      max_discount_amount: unknown;
      min_transaction_amount: unknown;
      eventPricingVouchers?: { id: number }[];
    };
  } | null,
  reservationItems: any[] = [],
): Record<string, unknown>[] {
  if (!appliedOffer?.voucher) return [];

  const voucher = appliedOffer.voucher;
  const storedDisc = Number(appliedOffer.discount_amount ?? reservation.discount_amount ?? 0);
  const rollbackSnapshot = parseRollbackSnapshot(appliedOffer.metadata);
  const discOut = resolveSummaryDiscountAmount(storedDisc, rollbackSnapshot, reservationItems);

  return [
    {
      voucher_code: appliedOffer.offer_code || voucher.code,
      voucher_name: appliedOffer.offer_name || voucher.name,
      discount_amount: discOut,
      value_type: appliedOffer.value_type ?? voucher.value_type ?? (voucher.is_price_card_based ? 'PRICE_CARD' : ''),
      discount_basis: resolveDiscountBasisLabel(voucher),
      percentage:
        voucher.value_type === 'PERCENTAGE' && voucher.value != null ? Number(voucher.value) : undefined,
      fixed_amount:
        voucher.value_type === 'FIXED_AMOUNT' && voucher.value != null ? Number(voucher.value) : undefined,
      max_discount_cap:
        voucher.max_discount_amount != null ? Number(voucher.max_discount_amount) : undefined,
      min_transaction_amount:
        voucher.min_transaction_amount != null ? Number(voucher.min_transaction_amount) : undefined,
      is_price_card_based: Boolean(voucher.is_price_card_based),
    },
  ];
}
