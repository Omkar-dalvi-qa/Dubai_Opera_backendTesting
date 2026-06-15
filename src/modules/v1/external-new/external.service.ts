// @ts-nocheck
import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import type { ExternalRequest } from '@/middleware/externalAuth';
import type {
  ExternalBusinessUnitsResponse,
  ExternalEventScreen,
  ExternalEventSeries,
  ExternalProduct,
  ExternalProductsResponse,
  ExternalScheduleDetail,
  ExternalScheduleDetailNoPrice,
  ExternalBookPayload,
  ExternalReservePayload,
  ExternalPostCheckoutAddonsCheckoutPayload,
  ExternalPostCheckoutAddonsReservePayload,
  ExternalCreateEventTransactionPayload,
  ExternalLoginOrganiserPayload,
  ExternalValidateApplyOfferResponse,
  ExternalApplyOfferPreviewSeat,
} from './external.types';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import type {
  CreateTransactionPayload,
  ReservationItem,
  UpsertReservationPayload,
} from '@/modules/v1/pos/booking/booking.types';
import { formatTimeToString } from '@/utils/commonFunctions';
import { generateUuidV7 } from '@/utils/entity-id';
import { CourseService } from '@/modules/v1/course/course.service';
import { ProductService } from '@/modules/v1/pos/product/product.service';
import { ScheduleService } from '@/modules/v1/pos/schedule/schedule.service';
import {
  DayOfWeek,
  Prisma,
  product_status,
  product_type,
  reservation_status,
} from '@prisma/client';
import { VoucherPromotionService } from '@/modules/v1/pos/voucher-promotion/voucher-promotion.service';
import { DateTime } from 'luxon';
import { AppError } from '@/middleware/errorHandler';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '@/config/env';
import moment from 'moment';
import { generateTicketPdf } from '@/utils/generateTicketPdf';

const bookingService = new BookingService();
const courseService = new CourseService();
const posProductService = new ProductService();
const scheduleService = new ScheduleService();
const voucherPromotionService = new VoucherPromotionService();

/** Same display format as transaction-report-opera for booking_record dates. */
const formatOrganiserBookingDateTime = (value: Date | null | undefined): string => {
  if (!value) return '—';
  const day = String(value.getUTCDate()).padStart(2, '0');
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const year = value.getUTCFullYear();
  const hour = String(value.getUTCHours()).padStart(2, '0');
  const minute = String(value.getUTCMinutes()).padStart(2, '0');
  return `${day}-${month}-${year} ${hour}:${minute}`;
};

/** Parses DD-MM-YYYY to UTC start of day; returns null if input is empty/undefined. */
const parseOrganiserAnalyticsDdMmYyyyStart = (input: string | undefined | null): Date | null => {
  const s = typeof input === 'string' ? input.trim() : '';
  if (!s) return null;
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return null;
  const d = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return d;
};

/** Parses DD-MM-YYYY to UTC end of day; returns null if input is empty/undefined. */
const parseOrganiserAnalyticsDdMmYyyyEnd = (input: string | undefined | null): Date | null => {
  const start = parseOrganiserAnalyticsDdMmYyyyStart(input);
  if (!start) return null;
  return new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate(), 23, 59, 59, 999),
  );
};

/** Calendar day in UTC as YYYY-MM-DD (for sorting / grouping). */
const toUtcCalendarDateKey = (value: Date): string => {
  const y = value.getUTCFullYear();
  const m = String(value.getUTCMonth() + 1).padStart(2, '0');
  const d = String(value.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/** YYYY-MM-DD (UTC) → DD-MM-YYYY for organiser analytics responses. */
const utcCalendarDateKeyToDdMmYyyy = (key: string): string => {
  const [y, mo, da] = key.split('-');
  return `${da}-${mo}-${y}`;
};

const EXTERNAL_DOW_MAP: Record<string, DayOfWeek> = {
  SUN: DayOfWeek.SUN,
  MON: DayOfWeek.MON,
  TUE: DayOfWeek.TUE,
  WED: DayOfWeek.WED,
  THU: DayOfWeek.THU,
  FRI: DayOfWeek.FRI,
  SAT: DayOfWeek.SAT,
};

function externalDateToDayOfWeek(date: Date): DayOfWeek | null {
  const key = date.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
  return EXTERNAL_DOW_MAP[key] ?? null;
}

/** Mirrors POS `VoucherPromotionService.isVoucherTemporallyEligible` for catalog checks at `at`. */
function isVoucherTemporallyEligibleAt(
  voucher: {
    valid_from: Date;
    valid_until: Date;
    blackout_dates: string[];
    valid_days: DayOfWeek[];
    time_start: Date | null;
    time_end: Date | null;
  },
  at: Date,
  dayOfWeek: DayOfWeek | null,
): boolean {
  const isSameUTCDate = (a: Date, b: Date) =>
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate();

  if (!isSameUTCDate(voucher.valid_from, at) && voucher.valid_from > at) return false;
  if (!isSameUTCDate(voucher.valid_until, at) && voucher.valid_until < at) return false;

  const ymd = at.toISOString().split('T')[0] as string;
  if ((voucher.blackout_dates ?? []).some((d: string) => d === ymd || d.startsWith(ymd))) {
    return false;
  }

  const validDays: DayOfWeek[] = voucher.valid_days ?? [];
  if (validDays.length > 0 && dayOfWeek && !validDays.includes(dayOfWeek)) return false;

  if (voucher.time_start != null && voucher.time_end != null) {
    const ts = new Date(voucher.time_start as Date);
    const te = new Date(voucher.time_end as Date);
    if (ts.getTime() !== te.getTime()) {
      const windowStart = new Date(at);
      windowStart.setHours(ts.getHours(), ts.getMinutes(), ts.getSeconds(), 0);
      const windowEnd = new Date(at);
      windowEnd.setHours(te.getHours(), te.getMinutes(), te.getSeconds(), 0);
      if (at < windowStart || at > windowEnd) return false;
    }
  }

  return true;
}

function parseExternalPositiveIntId(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || n <= 0 || !Number.isInteger(n)) return null;
  return n;
}

/**
 * Derives distinct ticket class / type ids from POS `selected_seats` payloads for this event product.
 * Aligns with `seatMatchesReservationLine` / ticket grid `pos_hold_*` fields.
 */
/**
 * Merges ticket class/type ids from `selected_seats` with those implied by the schedule’s price card
 * (every class on the card, plus the first ticket type per class by `ticket_type_id` order).
 */
async function buildSeatTicketContextForProduct(
  selectedSeats: unknown[],
  productId: number,
  scheduleId?: number,
): Promise<{ ticketClassIds: number[]; ticketTypeIds: number[] }> {
  const classSet = new Set<number>();
  const typeSet = new Set<number>();

  for (const raw of selectedSeats) {
    if (raw == null || typeof raw !== 'object') continue;
    const s = raw as Record<string, unknown>;
    const holdPid = s['pos_hold_product_id'];
    if (holdPid !== undefined && holdPid !== null && String(holdPid) !== String(productId)) {
      continue;
    }

    const ticketClass = s['ticket_class'];
    const ticketType = s['ticket_type'];
    const tcRaw =
      s['screen_seat_type_id'] ??
      s['pos_hold_ticket_class_id'] ??
      s['category'] ??
      s['ticket_class_id'] ??
      (typeof ticketClass === 'object' && ticketClass !== null
        ? (ticketClass as Record<string, unknown>)['id']
        : undefined);

    const ttRaw =
      s['pos_hold_ticket_type_id'] ??
      s['ticket_type_id'] ??
      (typeof ticketType === 'object' && ticketType !== null
        ? (ticketType as Record<string, unknown>)['id']
        : undefined);

    const tc = parseExternalPositiveIntId(tcRaw);
    const tt = parseExternalPositiveIntId(ttRaw);
    if (tc != null) classSet.add(tc);
    if (tt != null) typeSet.add(tt);
  }

  if (scheduleId != null && Number.isFinite(scheduleId) && scheduleId > 0) {
    const schedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        product_id: productId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        price_card_id: true,
        price_card: {
          select: {
            price_on_class: true,
            priceCardClasses: {
              orderBy: { ticket_class_id: 'asc' },
              select: {
                ticket_class_id: true,
                priceCardTicketTypes: {
                  orderBy: { ticket_type_id: 'asc' },
                  select: { ticket_type_id: true },
                },
              },
            },
          },
        },
      },
    });

    if (!schedule) {
      throw new AppError('Schedule not found for this event', 404);
    }
    if (schedule.price_card_id == null || !schedule.price_card?.priceCardClasses?.length) {
      throw new AppError('Schedule has no price card or no ticket classes for this event', 400);
    }

    const cardPriceOnClass = schedule.price_card.price_on_class !== false;
    for (const row of schedule.price_card.priceCardClasses) {
      const tclass = row.ticket_class_id;
      if (tclass != null && Number.isFinite(tclass) && tclass > 0) {
        classSet.add(tclass);
        if (!cardPriceOnClass) {
          const firstType = row.priceCardTicketTypes?.[0]?.ticket_type_id;
          if (firstType != null && Number.isFinite(firstType) && firstType > 0) {
            typeSet.add(firstType);
          }
        }
      }
    }
  }

  return { ticketClassIds: [...classSet], ticketTypeIds: [...typeSet] };
}

type ExternalSeatTicketContext = {
  ticketClassIds: number[];
  ticketTypeIds: number[];
};

/**
 * POS-style applicability for a single event product; optional ticket class/type from `selected_seats`.
 */
function voucherAppliesToEventProduct(
  voucher: { voucherApplicabilities?: any[]; is_price_card_based?: boolean | null },
  organizationId: number,
  productId: number,
  seatTicketContext?: ExternalSeatTicketContext | null,
): boolean {
  const apps = voucher.voucherApplicabilities ?? [];
  if (apps.length === 0) return true;

  const orgApps = apps.filter((a: any) => a.organization_id === organizationId);
  if (orgApps.length === 0) return false;

  console.log('seatTicketContext===>', seatTicketContext);

  const productIds = [productId];
  const ticketClassIds = seatTicketContext?.ticketClassIds ?? [];
  const ticketTypeIds = seatTicketContext?.ticketTypeIds ?? [];
  const skipPriceCardMatch = Boolean(voucher.is_price_card_based);

  console.log('apps===>', apps);
  console.log('skipPriceCardMatch===>', skipPriceCardMatch);

  return orgApps.some((app: any) => {
    const allNull =
      app.product_id == null &&
      app.ticket_class_id == null &&
      app.ticket_type_id == null &&
      app.sale_channel_id == null &&
      app.price_card_id == null;
    if (allNull) return true;

    if (app.product_id != null && !productIds.includes(app.product_id)) return false;
    console.log('hit===>1');
    if (app.ticket_class_id != null && !ticketClassIds.includes(app.ticket_class_id)) return false;
    console.log('hit===>2');
    if (app.ticket_type_id != null && !ticketTypeIds.includes(app.ticket_type_id)) return false;
    console.log('hit===>3');
    // if (app.sale_channel_id != null) return false;
    console.log('hit===>4');
    if (app.price_card_id != null && !skipPriceCardMatch) return false;
    console.log('hit===>5');
    return true;
  });
}

async function countDistinctReservationRedemptionsFromBookingRecords(
  voucherId: number,
  productId: number,
  extraWhere?: Prisma.booking_recordWhereInput,
): Promise<number> {
  const rows = await prisma.booking_record.findMany({
    where: {
      voucher_id: voucherId,
      product_id: productId,
      is_deleted: false,
      is_active: true,
      booking_status: 'CONVERTED',
      offer_applied: true,
      ...extraWhere,
    },
    distinct: ['reservation_id'],
    select: { reservation_id: true },
  });
  return rows.length;
}

/** Same rules as `VoucherPromotionService.cardMatchesBankBins` (POS bank-offer BIN check). */
function externalCardMatchesBankBins(
  cardFirst6: string,
  cardLast4: string,
  voucherBankOffers: any[],
): boolean {
  for (const offer of voucherBankOffers) {
    for (const rel of offer.bin_ranges ?? []) {
      if (!rel.is_active || rel.is_deleted) continue;
      const bin = rel.bin_range;
      if (!bin?.is_active || bin.is_deleted || !bin.bin_start) continue;

      if (!bin.bin_end) {
        if (cardFirst6 === bin.bin_start) return true;
      } else {
        if (cardFirst6 === bin.bin_start && cardLast4 === bin.bin_end) return true;
      }
    }
  }
  return false;
}

/**
 * External BANK_OFFER: when `bank_id` is omitted, infer it from the voucher's `voucher_bank_offer`
 * rows and the card — first `voucher_bank_offer.id` order whose active BIN ranges match the card;
 * if the voucher has no BIN ranges on any offer, use the first linked bank.
 * If `explicitBankId` is set and matches a bank on this voucher, it wins.
 */
function externalResolveBankIdForBankOfferVoucher(params: {
  voucherBankOffers: any[] | undefined | null;
  cardFirst6: string;
  cardLast4: string;
  explicitBankId: number | null;
}): number | null {
  const { voucherBankOffers, cardFirst6, cardLast4, explicitBankId } = params;
  const offersRaw = [...(voucherBankOffers ?? [])].filter((o: any) => o?.bank_id != null);
  const bankIdsOnVoucher = new Set(offersRaw.map((o: any) => Number(o.bank_id)));

  if (
    explicitBankId != null &&
    Number.isFinite(explicitBankId) &&
    explicitBankId > 0 &&
    bankIdsOnVoucher.has(Number(explicitBankId))
  ) {
    return Number(explicitBankId);
  }

  const activeBankRows = offersRaw.map((offer: any) => ({
    ...offer,
    bin_ranges: (offer.bin_ranges ?? []).filter(
      (br: any) =>
        br.is_active && !br.is_deleted && br.bin_range?.is_active && !br.bin_range?.is_deleted,
    ),
  }));
  activeBankRows.sort((a: any, b: any) => Number(a.id ?? 0) - Number(b.id ?? 0));

  const hasBinRanges = activeBankRows.some((o: any) => (o.bin_ranges ?? []).length > 0);
  if (hasBinRanges) {
    for (const offer of activeBankRows) {
      const singleOfferRow = [{ ...offer, bin_ranges: offer.bin_ranges }];
      if (externalCardMatchesBankBins(cardFirst6, cardLast4, singleOfferRow)) {
        return Number(offer.bank_id);
      }
    }
    return null;
  }

  if (!activeBankRows.length) return null;
  return Number(activeBankRows[0].bank_id);
}

function externalRoundMoneyPreview(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function mapVoucherValueTypeToReservationDiscountType(
  valueType: unknown,
): 'NONE' | 'PERCENT' | 'FIXED' {
  const vt = String(valueType ?? '')
    .trim()
    .toUpperCase();
  if (vt === 'PERCENTAGE') return 'PERCENT';
  if (vt === 'FIXED_AMOUNT') return 'FIXED';
  return 'NONE';
}

async function resolveExternalVoucherApplyUserId(organizationId: number): Promise<number> {
  const u = await prisma.users.findFirst({
    where: {
      organization_id: organizationId,
      is_active: true,
      is_deleted: false,
      is_pos_user: true,
    },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  if (u) return u.id;
  const u2 = await prisma.users.findFirst({
    where: { organization_id: organizationId, is_active: true, is_deleted: false },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  if (!u2) {
    throw new AppError('No system user available to attribute external voucher application', 500);
  }
  return u2.id;
}

function buildExternalSyntheticPosUser(
  userId: number,
  organizationId: number,
  businessUnitId: number,
  first_name?: string | null,
  last_name?: string | null,
): AuthenticatedRequest['user'] {
  return {
    id: userId,
    first_name: first_name ?? 'External',
    last_name: last_name ?? 'API',
    data_scope: {
      organization: organizationId,
      business_unit: [businessUnitId],
      location: [],
      sub_location: [],
      properties: [],
    },
  } as AuthenticatedRequest['user'];
}

/**
 * Preview-only: mirrors POS `offers_log` redemption counters (COMPLETED) using server time `at`.
 * `max_redemptions_per_user` runs only when both email and phone are non-empty (external rule).
 */
async function externalPreviewOffersLogRedemptionLimits(params: {
  voucherId: number;
  max_redemptions: number | null;
  max_redemptions_per_user: number | null;
  max_redemptions_per_day: number | null;
  max_redemptions_per_week: number | null;
  max_redemptions_per_month: number | null;
  max_redemptions_per_year: number | null;
  at: Date;
  customerEmail: string | null;
  customerPhone: string | null;
}): Promise<void> {
  const {
    voucherId,
    max_redemptions,
    max_redemptions_per_user,
    max_redemptions_per_day,
    max_redemptions_per_week,
    max_redemptions_per_month,
    max_redemptions_per_year,
    at,
    customerEmail,
    customerPhone,
  } = params;

  if (max_redemptions != null) {
    const count = await prisma.offers_log.count({
      where: { voucher_id: voucherId, booking_status: 'COMPLETED', is_deleted: false },
    });
    if (count >= max_redemptions) {
      throw new AppError(`Voucher has reached maximum redemptions limit (${max_redemptions})`, 400);
    }
  }

  const emailTrim = customerEmail?.trim() ?? '';
  const phoneTrim = customerPhone?.trim() ?? '';
  if (max_redemptions_per_user != null && emailTrim.length > 0 && phoneTrim.length > 0) {
    const count = await prisma.offers_log.count({
      where: {
        voucher_id: voucherId,
        booking_status: 'COMPLETED',
        is_deleted: false,
        email: emailTrim,
        phone: phoneTrim,
      },
    });
    if (count >= max_redemptions_per_user) {
      throw new AppError(
        `Maximum redemptions per user (${max_redemptions_per_user}) reached for this voucher`,
        400,
      );
    }
  }

  if (max_redemptions_per_day != null) {
    const dayStart = new Date(at);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(at);
    dayEnd.setHours(23, 59, 59, 999);
    const count = await prisma.offers_log.count({
      where: {
        voucher_id: voucherId,
        booking_status: 'COMPLETED',
        is_deleted: false,
        created_at: { gte: dayStart, lte: dayEnd },
      },
    });
    if (count >= max_redemptions_per_day) {
      throw new AppError(
        `Voucher has reached maximum redemptions per day (${max_redemptions_per_day})`,
        400,
      );
    }
  }

  if (max_redemptions_per_week != null) {
    const weekStart = new Date(at);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    const count = await prisma.offers_log.count({
      where: {
        voucher_id: voucherId,
        booking_status: 'COMPLETED',
        is_deleted: false,
        created_at: { gte: weekStart, lte: weekEnd },
      },
    });
    if (count >= max_redemptions_per_week) {
      throw new AppError(
        `Voucher has reached maximum redemptions per week (${max_redemptions_per_week})`,
        400,
      );
    }
  }

  if (max_redemptions_per_month != null) {
    const monthStart = new Date(at.getFullYear(), at.getMonth(), 1);
    const monthEnd = new Date(at.getFullYear(), at.getMonth() + 1, 0);
    monthEnd.setHours(23, 59, 59, 999);
    const count = await prisma.offers_log.count({
      where: {
        voucher_id: voucherId,
        booking_status: 'COMPLETED',
        is_deleted: false,
        created_at: { gte: monthStart, lte: monthEnd },
      },
    });
    if (count >= max_redemptions_per_month) {
      throw new AppError(
        `Voucher has reached maximum redemptions per month (${max_redemptions_per_month})`,
        400,
      );
    }
  }

  if (max_redemptions_per_year != null) {
    const yearStart = new Date(at.getFullYear(), 0, 1);
    const yearEnd = new Date(at.getFullYear(), 11, 31);
    yearEnd.setHours(23, 59, 59, 999);
    const count = await prisma.offers_log.count({
      where: {
        voucher_id: voucherId,
        booking_status: 'COMPLETED',
        is_deleted: false,
        created_at: { gte: yearStart, lte: yearEnd },
      },
    });
    if (count >= max_redemptions_per_year) {
      throw new AppError(
        `Voucher has reached maximum redemptions per year (${max_redemptions_per_year})`,
        400,
      );
    }
  }
}

function externalExtractSeatClassIdFromSeatPayload(raw: unknown, productId: number): number | null {
  if (raw == null || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const holdPid = s['pos_hold_product_id'];
  if (holdPid !== undefined && holdPid !== null && String(holdPid) !== String(productId)) {
    return null;
  }
  const ticketClass = s['ticket_class'];
  const tcRaw =
    s['screen_seat_type_id'] ??
    s['pos_hold_ticket_class_id'] ??
    s['category'] ??
    s['ticket_class_id'] ??
    (typeof ticketClass === 'object' && ticketClass !== null
      ? (ticketClass as Record<string, unknown>)['id']
      : undefined);
  return parseExternalPositiveIntId(tcRaw);
}

function externalExtractSeatTicketTypeIdFromSeatPayload(
  raw: unknown,
  productId: number,
): number | null {
  if (raw == null || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const holdPid = s['pos_hold_product_id'];
  if (holdPid !== undefined && holdPid !== null && String(holdPid) !== String(productId)) {
    return null;
  }
  const ticketType = s['ticket_type'];
  const ttRaw =
    s['pos_hold_ticket_type_id'] ??
    s['ticket_type_id'] ??
    (typeof ticketType === 'object' && ticketType !== null
      ? (ticketType as Record<string, unknown>)['id']
      : undefined);
  return parseExternalPositiveIntId(ttRaw);
}

/** Lookup key for schedule natural pricing: class-only vs class+ticket-type. */
function externalSeatPriceMapKey(
  priceOnClass: boolean,
  classId: number,
  ticketTypeId: number | null,
): string {
  if (priceOnClass) return `c:${classId}`;
  const tt = ticketTypeId != null && ticketTypeId > 0 ? ticketTypeId : '_';
  return `c:${classId}:t:${tt}`;
}

type ExternalPriceCardClassRow = {
  ticket_class_id: number;
  price: unknown;
  priceCardTicketTypes: { ticket_type_id: number; price: unknown }[];
};

function externalResolveNaturalUnitPriceFromPriceCardClass(
  row: ExternalPriceCardClassRow,
  priceOnClass: boolean,
  ticketClassId: number,
  ticketTypeId: number | null,
): { price: number; ticket_type_id: number | null } {
  if (priceOnClass) {
    if (row.price == null) {
      throw new AppError(
        `No class-level price for ticket class ${ticketClassId} on this schedule's price card`,
        400,
      );
    }
    const p = Number(row.price);
    if (!Number.isFinite(p)) {
      throw new AppError(
        `Invalid class-level price for ticket class ${ticketClassId} on this schedule's price card`,
        400,
      );
    }
    return { price: p, ticket_type_id: null };
  }
  const types = row.priceCardTicketTypes ?? [];
  if (ticketTypeId != null && ticketTypeId > 0) {
    const hit = types.find(t => t.ticket_type_id === ticketTypeId);
    if (!hit) {
      throw new AppError(
        `No price for ticket class ${ticketClassId} and ticket type ${ticketTypeId} on this schedule's price card`,
        400,
      );
    }
    const p = Number(hit.price);
    if (!Number.isFinite(p)) {
      throw new AppError(
        `Invalid price for ticket class ${ticketClassId} and type ${ticketTypeId} on this schedule's price card`,
        400,
      );
    }
    return { price: p, ticket_type_id: ticketTypeId };
  }
  const sorted = [...types].sort((a, b) => Number(a.price) - Number(b.price));
  const first = sorted[0];
  if (!first) {
    throw new AppError(
      `No ticket-type prices for ticket class ${ticketClassId} on this schedule's price card`,
      400,
    );
  }
  const p = Number(first.price);
  return {
    price: Number.isFinite(p) ? p : 0,
    ticket_type_id:
      first.ticket_type_id != null && Number.isFinite(Number(first.ticket_type_id))
        ? Number(first.ticket_type_id)
        : null,
  };
}

function allocateExternalPreviewDiscountToSeatIndices(args: {
  voucher: any;
  seatLines: any[];
  organizationId: number;
  discountTotal: number;
}): Map<number, number> {
  const { voucher, seatLines, organizationId, discountTotal } = args;
  const eligible = voucherPromotionService.getEligibleSyntheticLines(
    voucher,
    seatLines,
    organizationId,
  );
  const eligibleSet = new Set(eligible.map((e: any) => e._seatIndex as number));
  const map = new Map<number, number>();
  for (let i = 0; i < seatLines.length; i++) map.set(i, 0);

  if (discountTotal <= 0) return map;

  const eligibleLines = seatLines
    .map((line: any, idx: number) => ({ line, idx }))
    .filter(
      ({ line }) =>
        eligibleSet.has(line._seatIndex) &&
        (Number(line.unit_price) > 0 || Number(line.total_price) > 0),
    );

  if (!eligibleLines.length) return map;

  const bxgyQuantity = voucher.voucher_type === 'BXGY' && voucher.bxgy_type !== 'AMOUNT';

  if (bxgyQuantity) {
    let minP = Infinity;
    let minIdx = -1;
    for (const { line, idx } of eligibleLines) {
      const p = Number(line.total_price ?? line.unit_price ?? 0);
      if (Number.isFinite(p) && p < minP) {
        minP = p;
        minIdx = idx;
      }
    }
    if (minIdx >= 0 && Number.isFinite(minP)) {
      map.set(minIdx, externalRoundMoneyPreview(Math.min(discountTotal, minP)));
    }
    return map;
  }

  const eligibleSubtotal = eligibleLines.reduce(
    (s, { line }) => s + Number(line.total_price ?? line.unit_price ?? 0),
    0,
  );
  if (eligibleSubtotal <= 0) return map;

  let allocated = 0;
  eligibleLines.forEach(({ line, idx }, i) => {
    const lineTotal = Number(line.total_price ?? line.unit_price ?? 0);
    let share: number;
    if (i === eligibleLines.length - 1) {
      share = externalRoundMoneyPreview(discountTotal - allocated);
    } else {
      share = externalRoundMoneyPreview((discountTotal * lineTotal) / eligibleSubtotal);
      allocated += share;
    }
    map.set(idx, share);
  });
  return map;
}

/**
 * Natural unit price per seat pricing key from the schedule’s price card.
 * When `price_card.price_on_class` is true, uses `price_card_class.price` by class.
 * When false, uses `price_card_ticket_types.price` for the seat’s class + ticket type (min type price if type omitted).
 * Used by external apply-offer preview and remove-voucher preview.
 */
async function externalLoadSchedulePriceByClassMap(params: {
  productId: number;
  scheduleId: number;
  selected_seats: unknown[];
}): Promise<{
  schedule: {
    id: number;
    sale_channel_id: number | null;
    price_card_id: number;
    price_on_class: boolean;
  };
  priceByClass: Map<
    string,
    { price: number; ticket_type_id: number | null; ticket_class_id: number }
  >;
}> {
  const { productId, scheduleId, selected_seats } = params;

  const distinctClassIds: number[] = [];
  for (let i = 0; i < selected_seats.length; i++) {
    const classId = externalExtractSeatClassIdFromSeatPayload(selected_seats[i], productId);
    if (classId == null) {
      throw new AppError(
        `selected_seats[${i}] is missing a ticket class (e.g. screen_seat_type_id)`,
        400,
      );
    }
    if (!distinctClassIds.includes(classId)) distinctClassIds.push(classId);
  }

  const schedule = await prisma.schedule.findFirst({
    where: {
      id: scheduleId,
      product_id: productId,
      is_deleted: false,
      is_active: true,
    },
    select: {
      id: true,
      sale_channel_id: true,
      price_card_id: true,
      price_card: {
        select: {
          price_on_class: true,
          priceCardClasses: {
            where: { ticket_class_id: { in: distinctClassIds } },
            select: {
              ticket_class_id: true,
              price: true,
              priceCardTicketTypes: {
                select: { ticket_type_id: true, price: true },
              },
            },
          },
        },
      },
    },
  });
  if (!schedule?.price_card_id || !schedule.price_card) {
    throw new AppError('Schedule has no price card for preview pricing', 400);
  }

  const priceOnClass = schedule.price_card.price_on_class !== false;
  const classRowById = new Map<number, ExternalPriceCardClassRow>();
  for (const row of schedule.price_card.priceCardClasses as ExternalPriceCardClassRow[]) {
    const cid = Number(row.ticket_class_id);
    if (Number.isFinite(cid) && cid > 0) classRowById.set(cid, row);
  }

  const uniqueKeys = new Map<string, { classId: number; ticketTypeId: number | null }>();
  for (let i = 0; i < selected_seats.length; i++) {
    const classId = externalExtractSeatClassIdFromSeatPayload(selected_seats[i], productId)!;
    const ticketTypeId = externalExtractSeatTicketTypeIdFromSeatPayload(
      selected_seats[i],
      productId,
    );
    const key = externalSeatPriceMapKey(priceOnClass, classId, ticketTypeId);
    if (!uniqueKeys.has(key)) {
      uniqueKeys.set(key, { classId, ticketTypeId });
    }
  }

  const priceByClass = new Map<
    string,
    { price: number; ticket_type_id: number | null; ticket_class_id: number }
  >();
  for (const [key, { classId, ticketTypeId }] of uniqueKeys) {
    const row = classRowById.get(classId);
    if (!row) {
      throw new AppError(`Ticket class ${classId} is not on this schedule's price card`, 400);
    }
    const resolved = externalResolveNaturalUnitPriceFromPriceCardClass(
      row,
      priceOnClass,
      classId,
      ticketTypeId,
    );
    priceByClass.set(key, {
      price: resolved.price,
      ticket_type_id: resolved.ticket_type_id,
      ticket_class_id: classId,
    });
  }

  return {
    schedule: {
      id: schedule.id,
      sale_channel_id: schedule.sale_channel_id,
      price_card_id: schedule.price_card_id,
      price_on_class: priceOnClass,
    },
    priceByClass,
  };
}

/**
 * Preview seat pricing: schedule price card for natural list price; when the voucher is
 * `is_price_card_based`, per-class unit price comes from `voucher_applicability_scope.price_card_id`
 * (same row selection as POS `repriceReservationLines`), with `natural_unit_price` kept for UI delta.
 */
async function externalBuildPreviewPriceByClassMapForApplyOffer(params: {
  voucher: any;
  organizationId: number;
  productId: number;
  scheduleId: number;
  selected_seats: unknown[];
}): Promise<{
  schedule: {
    id: number;
    sale_channel_id: number | null;
    price_card_id: number;
    price_on_class: boolean;
  };
  priceByClass: Map<
    string,
    {
      price: number;
      ticket_type_id: number | null;
      natural_unit_price: number;
      ticket_class_id: number;
    }
  >;
}> {
  const loaded = await externalLoadSchedulePriceByClassMap({
    productId: params.productId,
    scheduleId: params.scheduleId,
    selected_seats: params.selected_seats,
  });
  const { schedule, priceByClass: naturalMap } = loaded;
  const out = new Map<
    string,
    {
      price: number;
      ticket_type_id: number | null;
      natural_unit_price: number;
      ticket_class_id: number;
    }
  >();

  if (!params.voucher?.is_price_card_based) {
    for (const [key, row] of naturalMap) {
      out.set(key, { ...row, natural_unit_price: row.price });
    }
    return { schedule, priceByClass: out };
  }

  for (const [key, row] of naturalMap) {
    const resolved = await voucherPromotionService.resolveExternalPreviewUnitPriceFromApplicability(
      {
        voucher: params.voucher,
        organizationId: params.organizationId,
        productId: params.productId,
        ticketClassId: row.ticket_class_id,
        ticketTypeId: row.ticket_type_id,
        scheduleSaleChannelId: schedule.sale_channel_id,
        schedulePriceCardId: schedule.price_card_id,
      },
    );
    out.set(key, {
      price: resolved.unit_price,
      ticket_type_id: row.ticket_type_id,
      natural_unit_price: row.price,
      ticket_class_id: row.ticket_class_id,
    });
  }
  return { schedule, priceByClass: out };
}

/** Per ticket class: `price` matches preview repricing (schedule price card, class vs class+type). */
async function externalBuildDiscountedPriceCardFromClassPrices(params: {
  classIdToPrice: Map<number, number>;
}): Promise<{ class_id: number; class_name: string; price: number }[]> {
  const ids = [...params.classIdToPrice.keys()].sort((a, b) => a - b);
  if (ids.length === 0) return [];
  const rows = await prisma.ticket_class.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
  const nameById = new Map(rows.map(r => [r.id, r.name]));
  return ids.map(id => ({
    class_id: id,
    class_name: (nameById.get(id) ?? `class_${id}`).trim(),
    price: externalRoundMoneyPreview(params.classIdToPrice.get(id) ?? 0),
  }));
}

/** After apply: one row per ticket class; `price` from the first line for that class (lowest `ticket_type_id`, then `id`). */
async function externalBuildDiscountedPriceCardFromReservationItems(params: {
  reservationId: string;
  productId: number;
}): Promise<{ class_id: number; class_name: string; price: number }[]> {
  const items = await prisma.reservation_item.findMany({
    where: {
      reservation_id: params.reservationId,
      product_id: params.productId,
      is_deleted: false,
      is_active: true,
    },
    select: {
      ticket_class_id: true,
      ticket_type_id: true,
      unit_price: true,
      ticket_class: { select: { name: true } },
    },
    orderBy: [{ ticket_class_id: 'asc' }, { ticket_type_id: 'asc' }, { id: 'asc' }],
  });
  const seenClass = new Set<number>();
  const out: { class_id: number; class_name: string; price: number }[] = [];
  for (const it of items) {
    if (seenClass.has(it.ticket_class_id)) continue;
    seenClass.add(it.ticket_class_id);
    out.push({
      class_id: it.ticket_class_id,
      class_name: it.ticket_class.name.trim(),
      price: externalRoundMoneyPreview(Number(it.unit_price)),
    });
  }
  return out.sort((a, b) => a.class_id - b.class_id);
}

/** Body overrides win; used for reservation-scoped voucher validation with hypothetical customer. */
function externalMergeCustomerForVoucherValidate(params: {
  bodyEmail: string | null;
  bodyPhone: string | null;
  reservationEmail: string | null | undefined;
  reservationPhone: string | null | undefined;
}): { customerEmail: string | null; customerPhone: number | null } {
  const customerEmail =
    params.bodyEmail && params.bodyEmail.trim()
      ? params.bodyEmail.trim()
      : params.reservationEmail?.trim() || null;
  const phoneStr =
    params.bodyPhone && params.bodyPhone.trim()
      ? params.bodyPhone.trim()
      : params.reservationPhone?.trim() || null;
  let customerPhone: number | null = null;
  if (phoneStr) {
    const digits = phoneStr.replace(/\D/g, '');
    if (digits.length > 0) {
      const n = Number(digits);
      if (Number.isFinite(n)) customerPhone = n;
    }
  }
  return { customerEmail, customerPhone };
}

export async function mergePdfUrls(pdfUrls: string[]): Promise<Buffer> {
  const mergedPdf = await PDFDocument.create();

  for (const url of pdfUrls) {
    const response = await axios.get(url, {
      responseType: 'arraybuffer',
    });

    const pdf = await PDFDocument.load(response.data);

    const pages = await mergedPdf.copyPages(
      pdf,
      pdf.getPageIndices(),
    );

    pages.forEach((page) => mergedPdf.addPage(page));
  }

  const bytes = await mergedPdf.save();

  return Buffer.from(bytes);
}

// const REDEEMTION_TIME = 60;

export class ExternalService {
  async getCoursesForDistributor(req: ExternalRequest, businessUnitId: number): Promise<any[]> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;

    const hasAccess = settings.some(s => Number(s.business_unit_id) === Number(businessUnitId));
    if (!hasAccess) {
      throw new Error('Access to this business unit is denied');
    }

    const allowedProductIds = new Set(
      settings
        .filter(s => Number(s.business_unit_id) === Number(businessUnitId))
        .map(s => Number(s.product_id))
        .filter(id => Number.isFinite(id) && id > 0),
    );

    const courses = await courseService.getCourses(businessUnitId);
    // Only expose courses explicitly configured for this distributor
    return (courses as any[]).filter(c => allowedProductIds.has(Number(c.id)));
  }

  async getCourseByIdForDistributor(req: ExternalRequest, courseId: number): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;
    const allowed = settings.some(s => Number(s.product_id) === Number(courseId));
    if (!allowed) {
      // Avoid leaking existence; align with typical "not found" semantics
      throw new Error('Course was not found');
    }

    return await courseService.getCourseById(courseId);
  }

  private async getMinPriceByPriceCardIds(priceCardIds: number[]): Promise<Map<number, number>> {
    const ids = Array.from(new Set(priceCardIds.filter(id => typeof id === 'number' && id > 0)));
    if (!ids.length) return new Map();

    const priceCards = await prisma.price_card.findMany({
      where: { id: { in: ids }, is_deleted: false },
      select: {
        id: true,
        priceCardClasses: {
          select: {
            priceCardTicketTypes: {
              select: { price: true },
            },
          },
        },
      },
    });

    const map = new Map<number, number>();
    for (const pc of priceCards) {
      let min: number | null = null;
      for (const cls of pc.priceCardClasses) {
        for (const tt of cls.priceCardTicketTypes) {
          const p = Number(tt.price);
          if (Number.isNaN(p)) continue;
          if (min === null || p < min) min = p;
        }
      }
      if (min !== null) map.set(pc.id, min);
    }
    return map;
  }

  async getProductsForDistributor(req: ExternalRequest): Promise<ExternalProductsResponse> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;
    const { search, product_type, status } = req.query;

    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const where: any = {
      is_deleted: false,
    };

    if (allowedBusinessUnitIds.length) {
      where.business_unit_id = { in: allowedBusinessUnitIds };
    }
    if (allowedProductIds.length) {
      where.id = { in: allowedProductIds };
    }

    const searchTerm = (search as string | undefined)?.trim();
    if (searchTerm) {
      where.OR = [
        { name: { contains: searchTerm } },
        { sku: { contains: searchTerm } },
        { description: { contains: searchTerm } },
        { short_description: { contains: searchTerm } },
      ];
    }

    if (product_type) {
      where.product_type = product_type;
    }

    // For external/distributor APIs, default to PUBLISHED if not explicitly provided
    if (status) {
      where.status = status;
    } else {
      where.status = 'PUBLISHED';
    }

    const [data, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          business_unit: {
            select: {
              id: true,
              name: true,
              organization: {
                select: {
                  currency: {
                    select: { id: true, name: true, code: true, symbol: true },
                  },
                },
              },
              country: {
                select: {
                  currency: {
                    select: { id: true, name: true, code: true, symbol: true },
                  },
                },
              },
            },
          },
        },
        orderBy: {
          name: 'asc',
        },
      }),
      prisma.product.count({ where }),
    ]);

    const minPriceByCardId = await this.getMinPriceByPriceCardIds(
      (data as any[])
        .map(p => p.base_price_card_id)
        .filter((id): id is number => typeof id === 'number'),
    );

    const enriched = (data as any[]).map(p => ({
      ...p,
      base_price_card_id: p.base_price_card_id ?? null,
      base_price_card_min_price:
        typeof p.base_price_card_id === 'number'
          ? (minPriceByCardId.get(p.base_price_card_id) ?? null)
          : null,
      business_unit: p.business_unit
        ? {
            ...p.business_unit,
            currency:
              p.business_unit.organization?.currency ?? p.business_unit.country?.currency ?? null,
          }
        : p.business_unit,
    }));

    return {
      data: enriched as unknown as ExternalProduct[],
      total,
    };
  }

  async getProductsByBusinessUnitForDistributor(
    req: ExternalRequest,
    businessUnitId: number | undefined,
  ): Promise<ExternalProductsResponse> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    if (!businessUnitId) {
      throw new Error('Business unit is required');
    }

    const { settings } = req.distributor;

    const hasAccess = settings.some(s => s.business_unit_id === businessUnitId);
    if (!hasAccess) {
      throw new Error('Access to this business unit is denied');
    }

    const allowedProductIds = settings
      .filter(s => s.business_unit_id === businessUnitId)
      .map(s => s.product_id);

    if (!allowedProductIds.length) {
      throw new Error(
        'No allowed products are configured for this business unit for this distributor',
      );
    }

    const where: any = {
      is_deleted: false,
      business_unit_id: businessUnitId,
    };

    if (allowedProductIds.length) {
      where.id = { in: allowedProductIds };
    }

    // For distributor APIs, only published products
    where.status = 'PUBLISHED';

    const [data, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          business_unit: {
            select: {
              id: true,
              name: true,
              organization: {
                select: {
                  currency: {
                    select: { id: true, name: true, code: true, symbol: true },
                  },
                },
              },
              country: {
                select: {
                  currency: {
                    select: { id: true, name: true, code: true, symbol: true },
                  },
                },
              },
            },
          },
        },
        orderBy: {
          name: 'asc',
        },
      }),
      prisma.product.count({ where }),
    ]);

    const minPriceByCardId = await this.getMinPriceByPriceCardIds(
      (data as any[])
        .map(p => p.base_price_card_id)
        .filter((id): id is number => typeof id === 'number'),
    );

    const enriched = (data as any[]).map(p => ({
      ...p,
      base_price_card_id: p.base_price_card_id ?? null,
      base_price_card_min_price:
        typeof p.base_price_card_id === 'number'
          ? (minPriceByCardId.get(p.base_price_card_id) ?? null)
          : null,
      business_unit: p.business_unit
        ? {
            ...p.business_unit,
            currency:
              p.business_unit.organization?.currency ?? p.business_unit.country?.currency ?? null,
          }
        : p.business_unit,
    }));

    return {
      data: enriched as unknown as ExternalProduct[],
      total,
    };
  }

  async getCashCardProductsForDistributor(req: ExternalRequest): Promise<any[]> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;

    const allowedBusinessUnitIds = [
      ...new Set(settings.map(s => Number(s.business_unit_id))),
    ].filter(id => Number.isFinite(id) && id > 0);
    const allowedProductIds = [...new Set(settings.map(s => Number(s.product_id)))].filter(
      id => Number.isFinite(id) && id > 0,
    );
    const allowedSaleChannelIds = [...new Set(settings.map(s => Number(s.sale_channel_id)))].filter(
      id => Number.isFinite(id) && id > 0,
    );

    const filterProductId = Number((req.query as { product_id?: number | string })?.product_id);
    const hasProductIdFilter =
      Number.isInteger(filterProductId) && filterProductId > 0 && !Number.isNaN(filterProductId);

    if (
      !allowedBusinessUnitIds.length ||
      !allowedProductIds.length ||
      !allowedSaleChannelIds.length
    ) {
      return [];
    }

    if (hasProductIdFilter && !allowedProductIds.includes(filterProductId)) {
      return [];
    }

    const where: Prisma.productWhereInput = {
      is_deleted: false,
      status: product_status.PUBLISHED,
      product_type: 'CASH_CARD',
      business_unit_id: { in: allowedBusinessUnitIds },
      ...(hasProductIdFilter ? { id: filterProductId } : { id: { in: allowedProductIds } }),
      OR: [
        { cashCardConfig: { is: null } },
        {
          cashCardConfig: {
            is: {
              is_active: true,
              is_deleted: false,
            },
          },
        },
      ],
    };

    const products = await prisma.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        sku: true,
        product_type: true,
        status: true,
        description: true,
        short_description: true,
        base_price_card_id: true,
        business_unit_id: true,
        schedules: {
          where: {
            is_active: true,
            is_deleted: false,
            business_unit_id: { in: allowedBusinessUnitIds },
            sale_channel_id: { in: allowedSaleChannelIds },
          },
          select: {
            id: true,
          },
          orderBy: {
            id: 'asc',
          },
          take: 1,
        },
        base_price_card: {
          select: {
            priceCardClasses: {
              select: {
                ticket_class_id: true,
                ticket_class: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
                priceCardTicketTypes: {
                  select: {
                    ticket_type_id: true,
                    ticket_type: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                    price: true,
                  },
                  orderBy: {
                    ticket_type_id: 'asc',
                  },
                },
              },
              orderBy: {
                ticket_class_id: 'asc',
              },
            },
          },
        },
        cashCardConfig: {
          select: {
            validity_days: true,
            terms_and_conditions: true,
          },
        },
        created_at: true,
        updated_at: true,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    const minPriceByCardId = await this.getMinPriceByPriceCardIds(
      products
        .map(p => p.base_price_card_id)
        .filter((id): id is number => typeof id === 'number' && id > 0),
    );

    return products.map(product => {
      const { cashCardConfig, base_price_card, schedules, ...productData } = product;
      return {
        ...productData,
        schedule_id: schedules?.[0]?.id ?? null,
        validity: cashCardConfig?.validity_days ?? null,
        tnc: cashCardConfig?.terms_and_conditions ?? null,
        tickets:
          base_price_card?.priceCardClasses?.map(pc => ({
            class_id: pc.ticket_class_id,
            class_name: pc.ticket_class?.name ?? null,
            types:
              pc.priceCardTicketTypes?.map(ptt => ({
                type_id: ptt.ticket_type_id,
                type_name: ptt.ticket_type?.name ?? null,
                price: Number(ptt.price),
              })) ?? [],
          })) ?? [],
        price:
          typeof product.base_price_card_id === 'number'
            ? (minPriceByCardId.get(product.base_price_card_id) ?? 0)
            : 0,
      };
    });
  }

  async getAllSchedulesForDistributor(
    req: ExternalRequest,
  ): Promise<{ data: ExternalScheduleDetailNoPrice[]; total: number }> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;
    const { date_from, date_to } = req.query;

    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];
    const allowedSaleChannelIds = [...new Set(settings.map(s => s.sale_channel_id))];

    if (
      !allowedBusinessUnitIds.length ||
      !allowedProductIds.length ||
      !allowedSaleChannelIds.length
    ) {
      throw new Error(
        'No allowed business units, products or sale channels are configured for this distributor',
      );
    }

    const where: any = {
      is_active: true,
      product: {
        is_deleted: false,
      },
      business_unit: {
        is_deleted: false,
        is_active: true,
      },
    };

    if (allowedBusinessUnitIds.length) {
      where.business_unit_id = { in: allowedBusinessUnitIds };
    }
    if (allowedProductIds.length) {
      where.product_id = { in: allowedProductIds };
    }
    if (allowedSaleChannelIds.length) {
      where.sale_channel_id = { in: allowedSaleChannelIds };
    }

    if (date_from && date_to) {
      where.date = {
        gte: new Date(`${date_from as string}T00:00:00.000Z`),
        lte: new Date(`${date_to as string}T23:59:59.999Z`),
      };
    } else if (date_from) {
      where.date = {
        gte: new Date(`${date_from as string}T00:00:00.000Z`),
      };
    } else if (date_to) {
      where.date = {
        lte: new Date(`${date_to as string}T23:59:59.999Z`),
      };
    }

    const schedules = await prisma.schedule.findMany({
      where,
      include: {
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
        sale_channel: {
          select: {
            id: true,
            name: true,
          },
        },
        price_card: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            description: true,
            is_deleted: true,
          },
        },
        product_time_slot: {
          include: {
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              },
            },
          },
        },
      },
      orderBy: [{ date: 'asc' }, { days_of_week: 'asc' }],
    });

    const activeSchedules = schedules.filter(s => !s.product.is_deleted);

    // Fetch all price cards referenced by these schedules so we can build
    // ticket_class -> ticket_type -> price mapping.
    const priceCardIds = Array.from(
      new Set(
        activeSchedules
          .map(s => s.price_card_id)
          .filter((id): id is number => typeof id === 'number' && !Number.isNaN(id)),
      ),
    );

    const priceCards = priceCardIds.length
      ? await prisma.price_card.findMany({
          where: { id: { in: priceCardIds }, is_deleted: false },
          include: {
            priceCardClasses: {
              include: {
                ticket_class: true,
                priceCardTicketTypes: {
                  include: { ticket_type: true },
                },
              },
            },
          },
        })
      : [];

    const priceCardMap = new Map(priceCards.map(pc => [pc.id, pc]));

    const DAYS_OF_WEEK = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

    // Group schedules by (business_unit_id, product_id, date)
    const groupMap = new Map<
      string,
      {
        business_unit_id: number;
        product_id: number;
        date: string; // YYYY-MM-DD
        days_of_week: string;
        schedules: typeof activeSchedules;
      }
    >();

    for (const s of activeSchedules) {
      const dateStr = (s.date as Date).toISOString().slice(0, 10); // YYYY-MM-DD
      const dayIndex = new Date(`${dateStr}T00:00:00.000Z`).getUTCDay();
      const computedDaysOfWeek = DAYS_OF_WEEK[dayIndex] ?? s.days_of_week;

      // Only keep schedules that match the computed day for that date
      if (s.days_of_week !== computedDaysOfWeek) continue;

      const key = `${s.business_unit_id}-${s.product_id}-${dateStr}`;
      const existing = groupMap.get(key);
      if (!existing) {
        groupMap.set(key, {
          business_unit_id: s.business_unit_id,
          product_id: s.product_id,
          date: dateStr,
          days_of_week: computedDaysOfWeek,
          schedules: [s],
        });
      } else {
        existing.schedules.push(s);
      }
    }

    const data: ExternalScheduleDetailNoPrice[] = [];

    for (const group of groupMap.values()) {
      // Build ticket_classes -> ticket_types for this group
      const ticketClassMap = new Map<
        number,
        {
          ticket_class: string;
          ticket_class_id: number;
          ticketTypeMap: Map<
            number,
            {
              ticket_type: string;
              ticket_type_id: number;
              time_slots: ExternalScheduleDetailNoPrice['ticket_classes'][0]['ticket_types'][0]['time_slots'];
            }
          >;
        }
      >();

      for (const s of group.schedules) {
        if (!s.price_card_id) continue;
        const pc = priceCardMap.get(s.price_card_id);
        if (!pc) continue;

        for (const pcClass of pc.priceCardClasses) {
          let classEntry = ticketClassMap.get(pcClass.ticket_class.id);
          if (!classEntry) {
            classEntry = {
              ticket_class: pcClass.ticket_class.name,
              ticket_class_id: pcClass.ticket_class.id,
              ticketTypeMap: new Map(),
            };
            ticketClassMap.set(pcClass.ticket_class.id, classEntry);
          }

          for (const pcTicketType of pcClass.priceCardTicketTypes) {
            let typeEntry = classEntry.ticketTypeMap.get(pcTicketType.ticket_type?.id ?? 0);
            if (!typeEntry) {
              typeEntry = {
                ticket_type: pcTicketType.ticket_type?.name ?? '',
                ticket_type_id: pcTicketType.ticket_type?.id ?? 0,
                time_slots: [],
              };
              classEntry.ticketTypeMap.set(pcTicketType.ticket_type?.id ?? 0, typeEntry);
            }

            const tsr = s.product_time_slot?.time_slot_range ?? null;

            typeEntry.time_slots.push({
              schedule_id: s.id,
              sale_channel_id: s.sale_channel_id ?? 0,
              sale_channel: s.sale_channel?.name ?? null,
              // pricing_rule_id: s.pricing_rule_id ?? null,
              schedule_date: (s.date as Date).toISOString(),
              schedule_days_of_week: s.days_of_week,
              time_slot_range: tsr
                ? {
                    id: tsr.id,
                    start_time: tsr.start_time ? (tsr.start_time as Date).toISOString() : null,
                    end_time: tsr.end_time ? (tsr.end_time as Date).toISOString() : null,
                  }
                : null,
            });
          }
        }
      }

      const ticket_classes: ExternalScheduleDetailNoPrice['ticket_classes'] = Array.from(
        ticketClassMap.values(),
      ).map(tc => ({
        ticket_class: tc.ticket_class,
        ticket_class_id: tc.ticket_class_id,
        ticket_types: Array.from(tc.ticketTypeMap.values()),
      }));

      data.push({
        business_unit_id: group.business_unit_id,
        product_id: group.product_id,
        date: group.date,
        days_of_week: group.days_of_week,
        ticket_classes,
      });
    }

    // Sort for stable output: date asc, product_id asc
    data.sort((a, b) => a.date.localeCompare(b.date) || a.product_id - b.product_id);

    return { data, total: data.length };
  }

  async getBusinessUnitsForDistributor(
    req: ExternalRequest,
  ): Promise<ExternalBusinessUnitsResponse> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;
    const { search, is_active } = req.query;

    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];

    if (!allowedBusinessUnitIds.length) {
      throw new Error('No allowed business units are configured for this distributor');
    }

    const where: any = {
      id: { in: allowedBusinessUnitIds },
      is_deleted: false,
    };

    // Default is_active=true for external, unless explicitly filtered
    if (typeof is_active === 'string') {
      if (is_active.toLowerCase() === 'true') {
        where.is_active = true;
      } else if (is_active.toLowerCase() === 'false') {
        where.is_active = false;
      }
    } else {
      where.is_active = true;
    }

    const searchTerm = (search as string | undefined)?.trim();
    if (searchTerm) {
      where.OR = [
        { name: { contains: searchTerm } },
        { code: { contains: searchTerm } },
        { phone_primary: { contains: searchTerm } },
        { email_primary: { contains: searchTerm } },
        { registration_number: { contains: searchTerm } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.business_unit.findMany({
        where,
        orderBy: {
          name: 'asc',
        },
      }),
      prisma.business_unit.count({ where }),
    ]);

    return {
      data: data as any,
      total,
    };
  }

  /**
   * Active payment modes for external checkout (`payment_mode_id` on POST /external/book).
   */
  async getPaymentModes(
    req: ExternalRequest,
  ): Promise<{ id: number; name: string; code: string | null }[]> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    return await prisma.payment_mode.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Detailed schedule for distributor by date and product id
   * (includes ticket types and classes from price card).
   *
   * NOTE: Implemented here with direct Prisma access to keep scheduler.service generic.
   */
  async getScheduleDetailByDateProductId(
    req: ExternalRequest,
    date: string,
    productId: number,
  ): Promise<ExternalScheduleDetail | null> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;

    const requestedDate = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(requestedDate.getTime())) {
      throw new Error('The date format is invalid; expected YYYY-MM-DD');
    }

    // Compute day from requested date (UTC)
    const dayIndex = requestedDate.getUTCDay(); // 0=SUN ... 6=SAT
    const DAYS_OF_WEEK = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
    const computedDaysOfWeek = DAYS_OF_WEEK[dayIndex];

    const toUtcStart = (d: Date) => new Date(`${d.toISOString().slice(0, 10)}T00:00:00.000Z`);
    const toUtcEnd = (d: Date) => new Date(`${d.toISOString().slice(0, 10)}T23:59:59.999Z`);

    const isDateWithin = (target: Date, start: Date | null, end: Date | null) => {
      const t = target.getTime();
      const s = start ? toUtcStart(start).getTime() : -Infinity;
      const e = end ? toUtcEnd(end).getTime() : Infinity;
      return t >= s && t <= e;
    };

    const parseYmdStart = (ymd?: string | null) => (ymd ? new Date(`${ymd}T00:00:00.000Z`) : null);
    const parseYmdEnd = (ymd?: string | null) => (ymd ? new Date(`${ymd}T23:59:59.999Z`) : null);

    const addDaysUtc = (d: Date, days: number) => {
      const out = new Date(d);
      out.setUTCDate(out.getUTCDate() + days);
      return out;
    };

    const allowedDays = (s: any): string[] | null => {
      const days = s?.settings?.allowed_days_of_week;
      return Array.isArray(days) ? days.map(String) : null;
    };

    const isAllowedBySettings = (s: any) => {
      // Distributor setting date range (start_date/end_date)
      if (!isDateWithin(requestedDate, s.start_date ?? null, s.end_date ?? null)) return false;

      // Allowed days of week (from settings JSON)
      const days = allowedDays(s);
      if (days && days.length > 0 && computedDaysOfWeek && !days.includes(computedDaysOfWeek)) {
        return false;
      }

      // Sales start/end (from settings JSON) + grace
      const salesStart = parseYmdStart(s?.settings?.sales_start_date ?? null);
      const salesEndRaw = parseYmdEnd(s?.settings?.sales_end_date ?? null);
      const grace = Number(s?.settings?.grace_period_after_end_date ?? 0);
      const salesEnd =
        salesEndRaw && Number.isFinite(grace) && grace > 0
          ? addDaysUtc(salesEndRaw, grace)
          : salesEndRaw;

      if (salesStart && requestedDate.getTime() < salesStart.getTime()) return false;
      if (salesEnd && requestedDate.getTime() > salesEnd.getTime()) return false;

      return true;
    };

    const productSettings = settings.filter(s => Number(s.product_id) === Number(productId));
    if (!productSettings.length) {
      // Keep response consistent with "not found" for external API consumers
      return null;
    }

    const allowedSettingsForDate = productSettings.filter(isAllowedBySettings);
    if (!allowedSettingsForDate.length) {
      // Let controller respond with 404: "Schedule not found for given date and product_id"
      return null;
    }

    const allowedBusinessUnitIds = [
      ...new Set(allowedSettingsForDate.map(s => Number(s.business_unit_id)).filter(Boolean)),
    ];
    const allowedSaleChannelIds = [
      ...new Set(allowedSettingsForDate.map(s => Number(s.sale_channel_id)).filter(Boolean)),
    ];

    const where: any = {
      is_active: true,
      product_id: productId,
      date: requestedDate,
      product: {
        is_deleted: false,
      },
      business_unit: {
        is_deleted: false,
        is_active: true,
      },
    };

    if (allowedBusinessUnitIds.length) {
      where.business_unit_id = { in: allowedBusinessUnitIds };
    }
    if (allowedSaleChannelIds.length) {
      where.sale_channel_id = { in: allowedSaleChannelIds };
    }

    if (computedDaysOfWeek) {
      where.days_of_week = computedDaysOfWeek;
    }

    // Ensure date match is UTC midnight to avoid local timezone drift
    where.date = requestedDate;

    const schedules = await prisma.schedule.findMany({
      where,
      include: {
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
        sale_channel: {
          select: {
            id: true,
            name: true,
          },
        },
        price_card: true,
        product_time_slot: {
          include: {
            time_slot_range: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
      },
    });

    if (!schedules.length) {
      return null;
    }

    const baseSchedule = schedules[0]!;

    // Time-of-day restrictions from distributor settings JSON (optional)
    const toMinutes = (hhmm?: string | null) => {
      if (!hhmm) return null;
      const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
      if (!m) return null;
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59)
        return null;
      return hh * 60 + mm;
    };
    const dateToMinutesUtc = (d: Date) => d.getUTCHours() * 60 + d.getUTCMinutes();

    const matchingSettingsByCombo = new Map<string, any[]>();
    for (const s of allowedSettingsForDate) {
      const key = `${Number(s.business_unit_id)}-${Number(s.sale_channel_id)}`;
      const arr = matchingSettingsByCombo.get(key) ?? [];
      arr.push(s);
      matchingSettingsByCombo.set(key, arr);
    }

    const isTimeSlotAllowed = (schedule: any) => {
      const key = `${Number(schedule.business_unit_id)}-${Number(schedule.sale_channel_id ?? 0)}`;
      const rules = matchingSettingsByCombo.get(key) ?? [];
      if (!rules.length) return false;
      const tsr = schedule.product_time_slot?.time_slot_range ?? null;
      if (!tsr?.start_time || !tsr?.end_time) return true;

      const startMin = dateToMinutesUtc(tsr.start_time as Date);
      const endMin = dateToMinutesUtc(tsr.end_time as Date);

      // Allow if ANY rule allows the time window
      for (const r of rules) {
        const minStart = toMinutes(r?.settings?.start_time ?? null);
        const maxEnd = toMinutes(r?.settings?.end_time ?? null);
        if (minStart != null && startMin < minStart) continue;
        if (maxEnd != null && endMin > maxEnd) continue;
        return true;
      }
      return false;
    };

    // Fetch all price cards referenced by these schedules so we can build
    // ticket_class -> ticket_type -> price mapping.
    const priceCardIds = Array.from(
      new Set(
        schedules
          .map(s => s.price_card_id)
          .filter((id): id is number => typeof id === 'number' && !Number.isNaN(id)),
      ),
    );

    const priceCards = priceCardIds.length
      ? await prisma.price_card.findMany({
          where: { id: { in: priceCardIds }, is_deleted: false },
          include: {
            priceCardClasses: {
              include: {
                ticket_class: true,
                priceCardTicketTypes: {
                  include: { ticket_type: true },
                },
              },
            },
          },
        })
      : [];

    const priceCardMap = new Map(priceCards.map(pc => [pc.id, pc]));

    // Build ticket_classes -> ticket_types
    const ticketClassMap = new Map<
      number,
      {
        ticket_class: string;
        ticket_class_id: number;
        ticketTypeMap: Map<
          number,
          {
            ticket_type: string;
            ticket_type_id: number;
            time_slots: ExternalScheduleDetail['ticket_classes'][0]['ticket_types'][0]['time_slots'];
          }
        >;
      }
    >();

    for (const s of schedules) {
      if (!isTimeSlotAllowed(s)) continue;
      if (!s.price_card_id) continue;
      const pc = priceCardMap.get(s.price_card_id);
      if (!pc) continue;

      for (const pcClass of pc.priceCardClasses) {
        let classEntry = ticketClassMap.get(pcClass.ticket_class.id);
        if (!classEntry) {
          classEntry = {
            ticket_class: pcClass.ticket_class.name,
            ticket_class_id: pcClass.ticket_class.id,
            ticketTypeMap: new Map(),
          };
          ticketClassMap.set(pcClass.ticket_class.id, classEntry);
        }

        for (const pcTicketType of pcClass.priceCardTicketTypes) {
          let typeEntry = classEntry.ticketTypeMap.get(pcTicketType.ticket_type?.id ?? 0);
          if (!typeEntry) {
            typeEntry = {
              ticket_type: pcTicketType.ticket_type?.name ?? '',
              ticket_type_id: pcTicketType.ticket_type?.id ?? 0,
              time_slots: [],
            };
            classEntry.ticketTypeMap.set(pcTicketType.ticket_type?.id ?? 0, typeEntry);
          }

          const tsr = s.product_time_slot?.time_slot_range ?? null;

          typeEntry.time_slots.push({
            schedule_id: s.id,
            price_card_id: pc.id,
            price: Number(pcTicketType.price),
            sale_channel_id: s.sale_channel_id ?? 0,
            sale_channel: s.sale_channel?.name ?? null,
            // pricing_rule_id: s.pricing_rule_id ?? null,
            schedule_date: (s.date as Date).toISOString(),
            schedule_days_of_week: s.days_of_week,
            time_slot_range: tsr
              ? {
                  id: tsr.id,
                  start_time: tsr.start_time ? (tsr.start_time as Date).toISOString() : null,
                  end_time: tsr.end_time ? (tsr.end_time as Date).toISOString() : null,
                }
              : null,
          });
        }
      }
    }

    const ticket_classes: ExternalScheduleDetail['ticket_classes'] = Array.from(
      ticketClassMap.values(),
    ).map(tc => ({
      ticket_class: tc.ticket_class,
      ticket_class_id: tc.ticket_class_id,
      ticket_types: Array.from(tc.ticketTypeMap.values()),
    }));

    if (!ticket_classes.length) {
      // All schedules were filtered out (e.g. time-window restrictions)
      return null;
    }

    const externalDetail: ExternalScheduleDetail = {
      business_unit_id: baseSchedule.business_unit_id,
      product_id: baseSchedule.product_id,
      date,
      days_of_week: computedDaysOfWeek ?? baseSchedule.days_of_week,
      ticket_classes,
    };

    return externalDetail;
  }

  /**
   * Create / update reservation for external distributors.
   * Maps external payload to POS UpsertReservationPayload and calls BookingService.upsertReservation.
   */
  async reserve(req: ExternalRequest, payload: ExternalReservePayload): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;

    const allowedBusinessUnitIds = [...new Set(settings.map(s => Number(s.business_unit_id)))];
    const allowedProductIds = [...new Set(settings.map(s => Number(s.product_id)))];
    const allowedSaleChannelIds = [...new Set(settings.map(s => Number(s.sale_channel_id)))];

    if (
      !allowedBusinessUnitIds.length ||
      !allowedProductIds.length ||
      !allowedSaleChannelIds.length
    ) {
      throw new Error(
        'No allowed business units, products or sale channels are configured for this distributor',
      );
    }

    // Derive organization from the first allowed business unit
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: { in: allowedBusinessUnitIds.map(Number) },
        is_deleted: false,
        is_active: true,
      },
      select: {
        organization_id: true,
      },
    });

    if (!businessUnit) {
      throw new Error('No active business unit was found for this distributor');
    }

    const normalizedItems = [];
    const distinctProductIds = [
      ...new Set(payload.reservation_items.map(i => Number(i.product_id)).filter(id => id > 0)),
    ];
    const productRows = distinctProductIds.length
      ? await prisma.product.findMany({
          where: { id: { in: distinctProductIds }, is_deleted: false },
          select: { id: true, product_type: true, business_unit_id: true },
        })
      : [];
    const productById = new Map<number, { product_type: any; business_unit_id: number }>(
      productRows.map(p => [
        Number(p.id),
        { product_type: p.product_type, business_unit_id: Number(p.business_unit_id) },
      ]),
    );

    for (const item of payload.reservation_items) {
      const pid = Number(item.product_id);
      if (!allowedProductIds.includes(pid)) {
        throw new Error('This product is not allowed for this distributor');
      }

      const product = productById.get(pid);
      if (!product || !allowedBusinessUnitIds.includes(Number(product.business_unit_id))) {
        throw new Error('This product is not allowed for this distributor');
      }

      const sidRaw = item.schedule_id;
      const scheduleId =
        sidRaw != null && Number.isFinite(Number(sidRaw)) && Number(sidRaw) > 0
          ? Number(sidRaw)
          : null;

      const isCashCard = String(product.product_type) === 'CASH_CARD';

      if (isCashCard && scheduleId == null) {
        normalizedItems.push({
          ...item,
          product_id: pid,
          schedule_id: null,
        });
        continue;
      }

      const schedule = await prisma.schedule.findFirst({
        where: {
          ...(scheduleId != null ? { id: scheduleId } : {}),
          product_id: pid,
          business_unit_id: { in: allowedBusinessUnitIds },
          is_deleted: false,
          OR: [{ sale_channel_id: { in: allowedSaleChannelIds } }, { sale_channel_id: null }],
          is_active: true,
        },
        orderBy: { id: 'asc' },
        select: { id: true },
      });

      if (!schedule) {
        throw new Error('Schedule was not found or is not allowed for this product');
      }

      normalizedItems.push({
        ...item,
        product_id: pid,
        schedule_id: Number(schedule.id),
      });
    }

    // Map external payload to UpsertReservationPayload expected by BookingService
    const upsertReservationIdRaw = (payload as { reservation_id?: unknown }).reservation_id;
    const upsertReservationId =
      typeof upsertReservationIdRaw === 'string' ? upsertReservationIdRaw.trim() : '';

    const upsertPayload: UpsertReservationPayload = {
      reservation_id: upsertReservationId || undefined,
      customer_id: null,
      customer_name: String(payload.customer_name ?? '').trim(),
      email: String(payload.email ?? '').trim(),
      phone: String(payload.phone ?? '').trim(),
      // Mark as external distributor reservation
      source: 'EXTERNAL',
      external_distributor_id: Number(req.distributor.id),
      reservation_items: normalizedItems.map(item => ({
        product_id: Number(item.product_id),
        schedule_id: item.schedule_id,
        name: '',
        description: null,
        short_description: null,
        ticket_class: {
          id: item.ticket_class.id,
          name: item.ticket_class.name,
        },
        ticket_type: {
          id: item.ticket_type.id,
          name: item.ticket_type.name,
        },
        // Unit price from external payload; BookingService will overwrite with system price
        price: item.price,
        images: [],
        currency: {
          id: 0,
          name: '',
          code: '',
          symbol: '',
          has_time_slots: true,
          has_addons: true,
        },
        quantity: item.quantity,
        is_deleted: false,
        selected_addons: (item.selcted_addons || []).map(addon => ({
          id: Number(addon.id),
          quantity: addon.quantity,
          price: addon.price,
        })),
      })),
    };

    // Call POS booking service with null user (external distributor)
    const reservation = await bookingService.upsertReservation(null, upsertPayload);

    return reservation;
  }

  async upsertEmaarCustomer(
    _req: ExternalRequest,
    payload: {
      first_name: string;
      last_name: string;
      mobile: string;
      email: string;
      emaar_id: string;
    },
  ): Promise<{ customer_id: string; emaar_pass_auth_id: number }> {
    const email = String(payload.email ?? '')
      .trim()
      .toLowerCase();
    const firstName = String(payload.first_name ?? '').trim();
    const lastName = String(payload.last_name ?? '').trim();
    const mobile = String(payload.mobile ?? '').trim();
    const emaarId = String(payload.emaar_id ?? '').trim();

    if (!email) {
      throw new Error('Email is required');
    }

    const name = `${firstName} ${lastName}`.trim() || email || mobile || 'Customer';

    const result = await prisma.$transaction(async tx => {
      let customer = await tx.customer.findFirst({
        where: { email: { equals: email }, is_deleted: false },
        select: { id: true },
        orderBy: { id: 'asc' },
      });

      if (!customer) {
        customer = await tx.customer.create({
          data: {
            id: generateUuidV7(),
            name,
            email,
            phone: mobile || null,
            is_active: true,
            is_deleted: false,
          },
          select: { id: true },
        });
      }

      const auth = await tx.emaar_pass_auth.upsert({
        where: { customer_id: customer.id },
        create: {
          customer_id: customer.id,
          emaar_pass_global_id: emaarId,
          email: email || null,
          phone_number: mobile || null,
          first_name: firstName || null,
          last_name: lastName || null,
          access_token: '',
          refresh_token: null,
          id_token: null,
          token_type: null,
          expires_in: null,
          expires_at: null,
          is_active: true,
          is_deleted: false,
        },
        update: {
          emaar_pass_global_id: emaarId,
          email: email || null,
          phone_number: mobile || null,
          first_name: firstName || null,
          last_name: lastName || null,
          is_active: true,
          is_deleted: false,
        },
        select: { id: true },
      });

      return { customer_id: customer.id, emaar_pass_auth_id: auth.id };
    });

    return result;
  }

  private async resolveCustomerIdByEmaarIdentity(q: {
    emaar_id?: string;
    email?: string;
  }): Promise<string> {
    const emaarId = q.emaar_id != null ? String(q.emaar_id).trim() : '';
    const email = q.email != null ? String(q.email).trim().toLowerCase() : '';

    if (!emaarId && !email) {
      throw new Error('emaar_id or email is required');
    }

    const auth = await prisma.emaar_pass_auth.findFirst({
      where: {
        is_deleted: false,
        ...(emaarId ? { emaar_pass_global_id: emaarId } : { email: { equals: email } }),
      },
      select: { customer_id: true },
      orderBy: { id: 'asc' },
    });

    if (!auth?.customer_id) {
      throw new Error('Customer was not found for the given identity');
    }
    return auth.customer_id;
  }

  async getEmaarCartReservation(
    _req: ExternalRequest,
    q: { emaar_id?: string; email?: string },
  ): Promise<any> {
    const customerId = await this.resolveCustomerIdByEmaarIdentity(q);
    const now = new Date();
    const reservation = await prisma.reservation.findFirst({
      where: {
        customer_id: customerId,
        is_deleted: false,
        is_active: true,
        status: 'ACTIVE',
        expires_at: { gt: now },
      },
      select: { id: true },
      orderBy: { updated_at: 'desc' },
    });
    if (!reservation) {
      return null;
    }
    return await bookingService.getReservationById(reservation.id);
  }

  async getEmaarBookedItems(
    _req: ExternalRequest,
    q: { emaar_id?: string; email?: string },
  ): Promise<any> {
    const customerId = await this.resolveCustomerIdByEmaarIdentity(q);
    const txns = await prisma.transaction_master.findMany({
      where: {
        customer_id: customerId,
        is_deleted: false,
        is_active: true,
        payment_status: 'PAID',
      },
      select: { id: true, reservation_id: true, payment_date: true, grand_total: true },
      orderBy: { payment_date: 'desc' },
      take: 50,
    });

    const transactionIds = txns.map(t => Number(t.id)).filter(id => id > 0);
    const items = transactionIds.length
      ? await prisma.booking_record.findMany({
          where: {
            customer_id: customerId,
            transaction_id: { in: transactionIds },
          },
          orderBy: { id: 'desc' },
          take: 500,
        })
      : [];

    return { transactions: txns, items };
  }

  /**
   * Create booking / transaction for external distributors.
   * Wraps POS BookingService.createTransaction.
   *
   * NOTE: transaction_master.user_id is required. If external payload doesn't provide `pos_user_id`,
   * we will auto-pick the first active POS user in the distributor's organization.
   */
  async book(req: ExternalRequest, payload: ExternalBookPayload): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);

    // Ensure reservation belongs to this distributor and is valid
    const reservation = await prisma.reservation.findFirst({
      where: {
        id: payload.reservation_id,
        is_deleted: false,
        is_active: true,
        external_distributor_id: distributorId,
        expires_at: {
          gte: new Date(),
        },
      },
      select: {
        id: true,
      },
    });

    if (!reservation) {
      throw new Error('Reservation was not found or has expired');
    }

    // Derive organization from distributor's first active setting business unit
    const distributor = await prisma.distributor.findFirst({
      where: { id: distributorId, is_deleted: false, is_active: true },
      include: {
        settings: {
          take: 1,
          where: { is_deleted: false, is_active: true },
          select: { business_unit_id: true },
        },
      },
    });

    const businessUnitId = distributor?.settings?.[0]?.business_unit_id;
    if (!businessUnitId) {
      throw new Error('Distributor business unit is not configured');
    }

    const businessUnit = await prisma.business_unit.findFirst({
      where: { id: businessUnitId, is_deleted: false, is_active: true },
      select: { organization_id: true },
    });

    const organizationId = businessUnit?.organization_id;
    if (!organizationId) {
      throw new Error('Organization was not found for this distributor business unit');
    }

    // Find currency from organization (fallback to first active currency)
    const org = await prisma.organization.findFirst({
      where: { id: organizationId, is_deleted: false, is_active: true },
      select: { currency_id: true },
    });

    let currency_id = org?.currency_id ?? null;
    if (!currency_id) {
      const fallbackCurrency = await prisma.currency.findFirst({
        where: { is_deleted: false, is_active: true },
        select: { id: true },
        orderBy: { id: 'asc' },
      });
      currency_id = fallbackCurrency?.id ?? null;
    }

    if (!currency_id) {
      throw new Error('Currency is not configured');
    }

    // Validate / resolve POS user
    const posUser = payload.pos_user_id
      ? await prisma.users.findFirst({
          where: {
            id: Number(payload.pos_user_id),
            is_deleted: false,
            is_active: true,
            is_pos_user: true,
            organization_id: organizationId,
          },
          select: { id: true },
        })
      : await prisma.users.findFirst({
          where: {
            is_deleted: false,
            is_active: true,
            is_pos_user: true,
            organization_id: organizationId,
          },
          select: { id: true },
          orderBy: { id: 'asc' },
        });

    if (!posUser) {
      throw new Error(
        payload.pos_user_id
          ? 'The POS user ID is invalid for this distributor organization'
          : 'No active POS user was found for this distributor organization',
      );
    }

    // Build synthetic user object expected by BookingService.createTransaction
    const syntheticUser: any = {
      id: posUser.id,
      data_scope: { organization: organizationId },
      token_record: { currency_id },
    };

    const transactionPayload: any = {
      customer_name: payload.customer_name,
      email: payload.email,
      phone: payload.phone,
      payment_mode_id: payload.payment_mode_id,
      ...(typeof payload.terminal_id === 'number' ? { terminal_id: payload.terminal_id } : {}),
      payment_notes: payload.payment_notes ?? '',
    };

    const transaction = await bookingService.createTransaction(
      syntheticUser,
      payload.reservation_id,
      transactionPayload,
    );

    return transaction;
  }

  async releaseReservationSeats(req: ExternalRequest, reservationId: string): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);
    const rid = reservationId;
    if (!Number.isFinite(rid) || rid <= 0) {
      throw new Error('Reservation ID must be a valid number');
    }

    const reservation = await prisma.reservation.findFirst({
      where: {
        id: rid,
        is_deleted: false,
        is_active: true,
        OR: [
          { external_distributor_id: distributorId },
          { external_distributor_id: null, is_pay_later: true },
        ],
      },
      select: { id: true, status: true },
    });

    if (!reservation) {
      throw new Error('Reservation was not found or does not belong to this distributor');
    }

    if (reservation.status === reservation_status.CONVERTED) {
      throw new Error('Cannot release seats for a converted reservation');
    }

    return await bookingService.releaseReservationEventSeats(rid);
  }

  /**
   * Get booking details (transaction details) for external distributors.
   * Wraps POS BookingService.getBookingDetails.
   *
   * Security: transaction must belong to a reservation created by this distributor.
   */
  async getBookingDetails(req: ExternalRequest, transactionId: number): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);

    const tx = await prisma.transaction_master.findFirst({
      where: {
        id: transactionId,
        is_deleted: false,
        is_active: true,
        reservation: {
          is_deleted: false,
          is_active: true,
          OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
        },
      },
      select: {
        id: true,
        reservation: {
          select: {
            gift_card_applied: true,
            gift_card_amount: true,
          },
        },
      },
    });

    if (!tx) {
      throw new Error('Transaction was not found');
    }

    const details = await bookingService.getBookingDetails(transactionId);

    const giftCardAmount = Number(tx.reservation?.gift_card_amount ?? 0);

    return {
      ...(details ?? {}),
      is_giftcard: Boolean(tx.reservation?.gift_card_applied),
      gift_card_amount: giftCardAmount,
    };
  }

  private async resolveExternalPaidTransaction(
    req: ExternalRequest,
    transactionId: number,
  ): Promise<{
    transaction_id: number;
    reservation_id: string;
    order_number: string;
  }> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);

    const tx = await prisma.transaction_master.findFirst({
      where: {
        id: transactionId,
        is_deleted: false,
        is_active: true,
        payment_status: 'PAID',
        reservation: {
          is_deleted: false,
          OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
        },
      },
      select: {
        id: true,
        reservation: {
          select: {
            id: true,
            order_number: true,
          },
        },
      },
    });

    const orderNumber = String(tx?.reservation?.order_number ?? '').trim();
    if (!tx?.reservation?.id || !orderNumber) {
      throw new AppError(
        'Paid transaction was not found or does not belong to this distributor',
        404,
      );
    }

    return {
      transaction_id: tx.id,
      reservation_id: tx.reservation.id,
      order_number: orderNumber,
    };
  }

  /**
   * Applicable add-ons for a paid booking (post-checkout).
   * Wraps POS BookingService.getAddonsByOrderNumber.
   */
  async getAddonsByTransactionId(req: ExternalRequest, transactionId: number): Promise<any> {
    const ctx = await this.resolveExternalPaidTransaction(req, transactionId);
    const result = await bookingService.getAddonsByOrderNumber(ctx.order_number);
    return {
      ...result,
      transaction_id: ctx.transaction_id,
      order_number: ctx.order_number,
    };
  }

  /**
   * Preview add-on totals for a paid booking (no new reservation).
   * Wraps POS BookingService.reservePostCheckoutAddons.
   */
  async reservePostCheckoutAddons(
    req: ExternalRequest,
    transactionId: number,
    payload: ExternalPostCheckoutAddonsReservePayload,
  ): Promise<any> {
    const ctx = await this.resolveExternalPaidTransaction(req, transactionId);
    const preview = await bookingService.reservePostCheckoutAddons(ctx.order_number, payload);
    return {
      ...preview,
      transaction_id: ctx.transaction_id,
      reservation_id: ctx.reservation_id,
      order_number: ctx.order_number,
    };
  }

  /**
   * Pay for post-checkout add-ons on an existing reservation.
   * Creates a supplemental transaction (no new reservation).
   * Wraps POS BookingService.checkoutPostCheckoutAddons.
   */
  async checkoutPostCheckoutAddons(
    req: ExternalRequest,
    transactionId: number,
    payload: ExternalPostCheckoutAddonsCheckoutPayload,
  ): Promise<any> {
    const ctx = await this.resolveExternalPaidTransaction(req, transactionId);

    const checkoutBody = {
      items: payload.items,
      customer_name: payload.customer_name ?? '',
      email: payload.email ?? '',
      phone: payload.phone ?? '',
      payment_mode_id: payload.payment_mode_id,
      terminal_id: 0,
      transaction_number: payload.transaction_number,
      payment_notes: payload.payment_notes ?? '',
      receiver_notes: payload.receiver_notes ?? '',
      sale_notes: payload.sale_notes ?? '',
      staff_notes: payload.staff_notes ?? '',
    };

    return await bookingService.checkoutPostCheckoutAddons(
      null,
      ctx.order_number,
      checkoutBody,
      { isExternalApi: true },
    );
  }

  async getTicketPdf(req: ExternalRequest, transactionId: number): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);

    const tx = await prisma.transaction_master.findFirst({
      where: {
        id: transactionId,
        is_deleted: false,
        is_active: true,
        reservation: {
          order_number: true,
          is_deleted: false,
          is_active: true,
          OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
        },
      },
      select: {
        id: true,
        reservation: {
          select: {
            ticket_pdf_url: true,
          },
        },
      },
    });

    if (!tx) {
      throw new Error('Transaction was not found');
    }

    const result = await generateTicketPdf(
      tx.reservation?.order_number ?? '',
    );

    return [result.mergedPdfUrl];
  }

  /**
   * Get addons for a reservation for external distributors.
   * Wraps POS BookingService.getAddons.
   *
   * Security: reservation must belong to this distributor.
   */
  async getAddons(req: ExternalRequest, reservationId: string): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);

    const reservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: { gt: new Date() },
        OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
      },
      select: { id: true },
    });

    if (!reservation) {
      throw new Error(
        'Reservation was not found, has expired, or does not belong to this distributor',
      );
    }

    return await bookingService.getAddons(reservationId);
  }

  async getReservationDetails(req: ExternalRequest, reservationId: string): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);

    const reservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: { gt: new Date() },
        OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
      },
      select: { id: true },
    });

    if (!reservation) {
      throw new Error(
        'Reservation was not found, has expired, or does not belong to this distributor',
      );
    }

    return await bookingService.getReservationById(reservationId);
  }

  /**
   * Get addons for a product for external distributors.
   * Returns addons grouped by schedules, similar to getAddons but based on product_id.
   *
   * Security: product must be accessible to this distributor.
   */
  async getAddonsByProductId(req: ExternalRequest, productId: number): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;

    const allowedProductIds = [...new Set(settings.map(s => Number(s.product_id)))];

    if (!allowedProductIds.includes(productId)) {
      throw new Error('Product is not allowed for this distributor');
    }

    // Get product with addons
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        is_deleted: false,
      },
      select: {
        id: true,
        product_addon: {
          select: {
            addon: {
              select: {
                id: true,
                name: true,
                image_url: true,
                price: true,
              },
            },
          },
        },
      },
    });

    if (!product) {
      throw new Error('Product was not found');
    }

    // Get active schedules for this product to group addons by schedule
    const schedules = await prisma.schedule.findMany({
      where: {
        product_id: productId,
        is_active: true,
        product: {
          is_deleted: false,
        },
        business_unit: {
          is_deleted: false,
          is_active: true,
        },
      },
      select: {
        id: true,
        product_time_slot: {
          select: {
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              },
            },
          },
        },
      },
      distinct: ['id'],
    });

    // Transform addons grouped by schedule
    const transformedAddons = schedules.map(schedule => {
      const startTime = schedule.product_time_slot?.time_slot_range?.start_time;
      const endTime = schedule.product_time_slot?.time_slot_range?.end_time;
      const formattedStartTime = formatTimeToString(startTime as Date | null);
      const formattedEndTime = formatTimeToString(endTime as Date | null);
      const timeSlotLabel =
        formattedStartTime && formattedEndTime
          ? `${formattedStartTime} - ${formattedEndTime}`
          : null;

      return {
        schedule_id: schedule.id,
        time_slot_label: timeSlotLabel,
        product_id: productId,
        ticket_class_id: null,
        ticket_type_id: null,
        addons: product.product_addon.map((addon: any) => ({
          id: addon.addon.id,
          name: addon.addon.name,
          image_url: addon.addon.image_url,
          price: addon.addon.price,
        })),
      };
    });

    // If no schedules exist, return addons without schedule grouping
    if (transformedAddons.length === 0) {
      return [
        {
          schedule_id: null,
          time_slot_label: null,
          product_id: productId,
          ticket_class_id: null,
          ticket_type_id: null,
          addons: product.product_addon.map((addon: any) => ({
            id: addon.addon.id,
            name: addon.addon.name,
            image_url: addon.addon.image_url,
            price: addon.addon.price,
          })),
        },
      ];
    }

    return transformedAddons;
  }

  async getPosProductsForDistributor(
    req: ExternalRequest,
    businessUnitId: number,
    date: Date,
    categoryId: number | null = null,
    productType: 'PRODUCT' | 'COURSE' | null = null,
  ): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;

    const hasAccess = settings.some(s => Number(s.business_unit_id) === Number(businessUnitId));
    if (!hasAccess) {
      throw new Error('Access to this business unit is denied');
    }

    const allowedProductIds = new Set(
      settings
        .filter(s => Number(s.business_unit_id) === Number(businessUnitId))
        .map(s => Number(s.product_id))
        .filter(id => Number.isFinite(id) && id > 0),
    );

    const syntheticUser: any = {
      data_scope: {
        business_unit: [businessUnitId],
        location: [],
        sub_location: [],
      },
    };

    const allProducts = await posProductService.getAllProducts(
      businessUnitId,
      null,
      null,
      date,
      categoryId,
      productType,
      syntheticUser,
    );

    const filteredProducts = allProducts.filter((p: any) =>
      allowedProductIds.has(Number(p.product_id)),
    );

    const productIds = filteredProducts
      .map((p: any) => Number(p.product_id))
      .filter((id: number) => Number.isFinite(id) && id > 0);

    if (!productIds.length) {
      return filteredProducts;
    }

    const dayStart = moment(date).startOf('day').toDate();
    const dayEnd = moment(date).endOf('day').toDate();

    const schedules = await prisma.schedule.findMany({
      where: {
        product_id: { in: productIds },
        business_unit_id: businessUnitId,
        is_active: true,
        is_deleted: false,
        date: {
          gte: dayStart,
          lte: dayEnd,
        },
      },
      select: {
        id: true,
        product_id: true,
      },
      orderBy: [{ product_id: 'asc' }, { id: 'asc' }],
    });

    const scheduleIdByProductId = new Map<number, number>();
    for (const row of schedules) {
      const pid = Number(row.product_id);
      if (!scheduleIdByProductId.has(pid)) {
        scheduleIdByProductId.set(pid, Number(row.id));
      }
    }

    return filteredProducts.map((product: any) => ({
      ...product,
      schedule_id: scheduleIdByProductId.get(Number(product.product_id)) ?? null,
    }));
  }

  async getTimeSlotsForDistributor(
    req: ExternalRequest,
    productId: number,
    classId: number,
    typeId: number,
    date: string,
  ): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;

    const hasAccess = settings.some(s => Number(s.product_id) === Number(productId));
    if (!hasAccess) {
      throw new Error('Access to this product is denied');
    }

    const result = await scheduleService.getProductTimeSlots(
      productId,
      classId,
      typeId,
      new Date(date),
    );

    return result;
  }

  //----------------------------------
  // Event Routes
  //----------------------------------

  /** Resolves `languages.id` for product translations, or `null` for English / unknown locale. */
  private async resolveTranslationLanguageId(
    locale: string | undefined | null,
  ): Promise<number | null> {
    const localeCodeRaw = locale != null ? String(locale).trim() : '';
    if (!localeCodeRaw || localeCodeRaw.toLowerCase() === 'en') {
      return null;
    }
    const langRow = await prisma.languages.findFirst({
      where: {
        code: { equals: localeCodeRaw },
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    return langRow?.id ?? null;
  }

  async getEventsForDistributor(req: ExternalRequest): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
    const { page, limit, category_ids, screen_id, season, date, tags, locale } = req.query as {
      page: string;
      limit: string;
      category_ids: string;
      screen_id: string;
      season: string;
      date: string;
      tags: string;
      locale?: string;
    };

    const translationLanguageId = await this.resolveTranslationLanguageId(locale);

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const pageNum = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limitNum =
      Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 8;
    const skip = (pageNum - 1) * limitNum;

    const categoryIds = category_ids
      ? category_ids
          .split(',')
          .map(id => Number(id))
          .filter(id => Number.isFinite(id) && id > 0)
      : [];
    const screenId =
      screen_id && Number.isFinite(Number(screen_id)) && Number(screen_id) > 0
        ? Number(screen_id)
        : null;

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const eventConfigWhere: any = {
      is_deleted: false,
    };

    if (screenId) {
      eventConfigWhere.screen_id = screenId;
    }

    let seasonStart: Date | null = null;
    let seasonEnd: Date | null = null;

    if (season) {
      const match = String(season)
        .trim()
        .match(/^(\d{4})-(\d{2}|\d{4})$/);
      if (!match) {
        throw new Error('Season must be in YYYY-YY or YYYY-YYYY format');
      }
      const startYear = Number(match[1]);
      const endYearRaw = match[2] ?? '';
      const endYear =
        endYearRaw.length === 2
          ? Number(`${String(startYear).slice(0, 2)}${endYearRaw}`)
          : Number(endYearRaw);
      if (!Number.isFinite(startYear) || !Number.isFinite(endYear) || endYear < startYear) {
        throw new Error('Invalid season value');
      }

      seasonStart = moment.utc({ year: startYear, month: 3, day: 1 }).startOf('day').toDate();
      seasonEnd = moment.utc({ year: endYear, month: 2, day: 31 }).endOf('day').toDate();
      eventConfigWhere.date = {
        gte: seasonStart,
        lte: seasonEnd,
      };
    }

    if (date) {
      const dateMatch = String(date)
        .trim()
        .match(/^(\d{2})-(\d{2})-(\d{4})$/);
      if (!dateMatch) {
        throw new Error('Date must be in dd-mm-yyyy format');
      }
      const day = Number(dateMatch[1]);
      const month = Number(dateMatch[2]);
      const year = Number(dateMatch[3]);
      const parsedDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
      if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.getUTCFullYear() !== year ||
        parsedDate.getUTCMonth() !== month - 1 ||
        parsedDate.getUTCDate() !== day
      ) {
        throw new Error('Date is invalid');
      }
      if (seasonStart && seasonEnd && (parsedDate < seasonStart || parsedDate > seasonEnd)) {
        throw new Error('Date must be within provided season');
      }

      eventConfigWhere.date = {
        gte: parsedDate,
        lte: new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999)),
      };
    }

    if (tags) {
      const tagValues = String(tags)
        .split(',')
        .map(t => t.trim().toLowerCase())
        .filter(Boolean);
      const invalidTag = tagValues.find(t => t !== 'upcoming' && t !== 'past');
      if (invalidTag) {
        throw new Error('tags can only contain upcoming,past');
      }
      const uniqueTags = [...new Set(tagValues)];
      const todayUtcStart = new Date();
      todayUtcStart.setUTCHours(0, 0, 0, 0);

      if (uniqueTags.length === 1) {
        if (uniqueTags[0] === 'upcoming') {
          eventConfigWhere.date = {
            ...(eventConfigWhere.date || {}),
            gte:
              eventConfigWhere.date?.gte && eventConfigWhere.date.gte > todayUtcStart
                ? eventConfigWhere.date.gte
                : todayUtcStart,
          };
        } else {
          eventConfigWhere.date = {
            ...(eventConfigWhere.date || {}),
            lt: todayUtcStart,
          };
          if (eventConfigWhere.date?.lte && eventConfigWhere.date.lte >= todayUtcStart) {
            eventConfigWhere.date.lte = new Date(todayUtcStart.getTime() - 1);
          }
        }
      }
    }

    const productWhere: any = {
      is_deleted: false,
      status: 'PUBLISHED',
      product_type: 'EVENT',
      id: { in: allowedProductIds },
      business_unit_id: { in: allowedBusinessUnitIds },
      eventConfigs: {
        some: eventConfigWhere,
      },
    };

    if (categoryIds.length > 0) {
      productWhere.category_id = { in: categoryIds };
    }

    const productSelect: any = {
      id: true,
      name: true,
      slug: true,
      description: true,
      short_description: true,
      status: true,
      event_thumbnail_url: true,
      images: {
        select: {
          imageUrl: true,
          image_set: {
            select: {
              name: true,
              height: true,
              width: true,
            },
          },
        },
      },
      eventConfigs: {
        where: eventConfigWhere,
        select: {
          id: true,
          name: true,
          description: true,
          time_slot_id: true,
          date: true,
          screen: {
            select: {
              id: true,
              name: true,
            },
          },
          layout: {
            select: {
              id: true,
              label: true,
            },
          },
          capacity: true,
        },
      },
      base_price_card: {
        select: {
          priceCardClasses: {
            select: {
              priceCardTicketTypes: {
                select: {
                  price: true,
                },
              },
            },
          },
        },
      },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      business_unit: {
        select: {
          country: {
            select: {
              currency: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  symbol: true,
                },
              },
            },
          },
        },
      },
    };

    if (translationLanguageId != null) {
      productSelect.productTranslations = {
        where: { language_id: translationLanguageId },
        take: 1,
        select: {
          name: true,
          description: true,
          short_description: true,
          event_thumbnail_url: true,
        },
      };
    }

    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where: productWhere,
        select: productSelect,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip,
        take: limitNum,
      }),
      prisma.product.count({ where: productWhere }),
    ]);

    const now = new Date();

    const transformedRows = rows.map((row: any) => {
      const eventDates = (row.eventConfigs || [])
        .map((ec: any) => ec?.date)
        .filter((d: any) => d != null)
        .map((d: any) => new Date(d))
        .filter((d: Date) => !Number.isNaN(d.getTime()));
      const isScheduleUpcoming = eventDates.some((d: Date) => d > now);

      const startDate =
        eventDates.length > 0
          ? new Date(Math.min(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      const endDate =
        eventDates.length > 0
          ? new Date(Math.max(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      const seasonLabel =
        eventDates.length > 0
          ? (() => {
              const firstEventDate = new Date(
                Math.min(...eventDates.map((d: Date) => d.getTime())),
              );
              const month = firstEventDate.getUTCMonth();
              const year = firstEventDate.getUTCFullYear();
              const startYear = month >= 3 ? year : year - 1;
              const endYearShort = String(startYear + 1).slice(-2);
              return `${startYear}-${endYearShort}`;
            })()
          : null;

      const screens = Array.from(
        new Map(
          (row.eventConfigs || [])
            .map((ec: any) => ec?.screen)
            .filter((s: any) => s?.id != null)
            .map((s: any) => [s.id, s.name ?? null]),
        ).values(),
      );

      const ticketPrices =
        row.base_price_card?.priceCardClasses?.flatMap((pc: any) =>
          (pc?.priceCardTicketTypes ?? []).map((ptt: any) => ptt?.price),
        ) ?? [];
      const numericPrices = ticketPrices
        .map((p: unknown) => Number(p))
        .filter((n: number) => !Number.isNaN(n));
      const price = numericPrices.length > 0 ? Math.min(...numericPrices) : null;

      const tr = translationLanguageId != null ? row.productTranslations?.[0] : null;
      const nameEn = row.name;
      const descEn = row.description;
      const shortEn = row.short_description;
      const thumbEn = row.event_thumbnail_url;

      const name =
        tr?.name != null && String(tr.name).trim() !== '' ? String(tr.name).trim() : nameEn;
      const description =
        tr?.description != null && String(tr.description).trim() !== '' ? tr.description : descEn;
      const short_description =
        tr?.short_description != null && String(tr.short_description).trim() !== ''
          ? tr.short_description
          : shortEn;
      const thumbnail_url =
        tr?.event_thumbnail_url != null && String(tr.event_thumbnail_url).trim() !== ''
          ? tr.event_thumbnail_url
          : thumbEn;

      return {
        id: row.id,
        name,
        slug: row.slug,
        description,
        short_description,
        status: row.status,
        category: row.category,
        thumbnail_url,
        start_date: startDate,
        end_date: endDate,
        season_label: seasonLabel,
        is_schedule_upcoming: isScheduleUpcoming,
        screens: screens,
        price,
        currency: row.business_unit?.country?.currency ?? null,
        images:
          row.images.map((image: any) => ({
            imageUrl: image.imageUrl,
            name: image.image_set.name,
            height: image.image_set.height,
            width: image.image_set.width,
          })) ?? [],
      };
    });

    return {
      data: transformedRows,
      total,
      page: pageNum,
      limit: limitNum,
      total_pages: Math.ceil(total / limitNum),
    };
  }

  /**
   * GET /external/events/search
   * Search published events by name, cast & crew, and SEO fields.
   * Optional date (YYYY-MM-DD) restricts to events with occurrences on that day.
   */
  async searchEventsForDistributor(req: ExternalRequest): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { search, date, page, limit, locale } = req.query as {
      search?: string;
      date?: string;
      page?: string;
      limit?: string;
      locale?: string;
    };

    const queryRaw = String(search ?? '').trim();
    if (!queryRaw) {
      throw new Error('search is required');
    }

    const translationLanguageId = await this.resolveTranslationLanguageId(locale);

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const pageNum = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limitNum =
      Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 20;
    const skip = (pageNum - 1) * limitNum;

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [
      ...new Set(settings.map(s => Number(s.business_unit_id))),
    ].filter(n => Number.isFinite(n) && n > 0);
    const allowedProductIds = [...new Set(settings.map(s => Number(s.product_id)))].filter(
      n => Number.isFinite(n) && n > 0,
    );

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      return { data: [], total: 0, page: pageNum, limit: limitNum };
    }

    const eventConfigWhere: any = {
      is_deleted: false,
      is_active: true,
    };

    const applyYmdOccurrenceFilter = (dateYmd: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) {
        throw new Error('date must be in YYYY-MM-DD format');
      }
      const dayStart = new Date(`${dateYmd}T00:00:00.000Z`);
      const dayEnd = new Date(`${dateYmd}T23:59:59.999Z`);
      eventConfigWhere.date = { gte: dayStart, lte: dayEnd };
    };

    // Optional explicit date filter: YYYY-MM-DD
    if (date) {
      applyYmdOccurrenceFilter(String(date).trim());
    }

    // If q is a date in DD-MM-YY or DD-MM-YYYY, treat it as an occurrence date filter too.
    // Examples: 28-05-26 or 28-05-2026
    let query = queryRaw;
    const qDateMatch = /^(\d{2})-(\d{2})-(\d{2}|\d{4})$/.exec(queryRaw);
    if (qDateMatch) {
      const day = Number(qDateMatch[1]);
      const month = Number(qDateMatch[2]);
      const yearRaw = qDateMatch[3]!;
      const year = yearRaw.length === 2 ? 2000 + Number(yearRaw) : Number(yearRaw);
      const d = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
      if (
        Number.isNaN(d.getTime()) ||
        d.getUTCFullYear() !== year ||
        d.getUTCMonth() !== month - 1 ||
        d.getUTCDate() !== day
      ) {
        throw new Error('q date is invalid (expected DD-MM-YY or DD-MM-YYYY)');
      }
      const ymd = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      applyYmdOccurrenceFilter(ymd);
      // When q is a date, do not also apply text search terms (otherwise results likely empty).
      query = '';
    }

    const where: any = {
      is_deleted: false,
      status: 'PUBLISHED',
      product_type: 'EVENT',
      id: { in: allowedProductIds },
      business_unit_id: { in: allowedBusinessUnitIds },
      eventConfigs: { some: eventConfigWhere },
    };

    if (query) {
      where.OR = [
        { name: { contains: query } },
        { short_description: { contains: query } },
        { event_seo_title: { contains: query } },
        { event_seo_description: { contains: query } },
        // Exact keyword match inside the keywords array (most reliable without raw SQL).
        { event_seo_keywords: { has: query } },
        {
          eventCastAndCrews: {
            some: {
              is_deleted: false,
              cast_and_crew: {
                is_deleted: false,
                name: { contains: query },
              },
            },
          },
        },
      ];
    }

    const select: any = {
      id: true,
      name: true,
      slug: true,
      short_description: true,
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      event_thumbnail_url: true,
      event_seo_title: true,
      event_seo_description: true,
      event_seo_keywords: true,
      base_price_card: {
        select: {
          priceCardClasses: {
            select: {
              priceCardTicketTypes: {
                select: { price: true },
              },
            },
          },
        },
      },
      eventConfigs: {
        where: eventConfigWhere,
        select: {
          date: true,
          screen: { select: { id: true, name: true } },
        },
      },
      business_unit: {
        select: {
          country: {
            select: {
              currency: { select: { id: true, name: true, code: true, symbol: true } },
            },
          },
        },
      },
    };

    if (translationLanguageId != null) {
      select.productTranslations = {
        where: { language_id: translationLanguageId },
        take: 1,
        select: {
          name: true,
          short_description: true,
          event_seo_title: true,
          event_seo_description: true,
          event_seo_keywords: true,
          event_thumbnail_url: true,
        },
      };
    }

    const [total, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        select,
        orderBy: [{ id: 'desc' }],
        skip,
        take: limitNum,
      }),
    ]);

    const data = rows.map((p: any) => {
      const tr = Array.isArray(p.productTranslations) ? p.productTranslations[0] : null;

      const eventDates = (p.eventConfigs || [])
        .map((ec: any) => ec?.date)
        .filter((d: any) => d != null)
        .map((d: any) => new Date(d))
        .filter((d: Date) => !Number.isNaN(d.getTime()));
      const startDate =
        eventDates.length > 0
          ? new Date(Math.min(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      const endDate =
        eventDates.length > 0
          ? new Date(Math.max(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;

      const screens = Array.from(
        new Map(
          (p.eventConfigs || [])
            .map((ec: any) => ec?.screen)
            .filter((s: any) => s?.id != null)
            .map((s: any) => [s.id, s.name ?? null]),
        ).values(),
      ).filter((name: any) => name != null);

      const ticketPrices =
        p.base_price_card?.priceCardClasses?.flatMap((pc: any) =>
          (pc?.priceCardTicketTypes ?? []).map((ptt: any) => ptt?.price),
        ) ?? [];
      const numericPrices = ticketPrices
        .map((v: unknown) => Number(v))
        .filter((n: number) => !Number.isNaN(n));
      const price = numericPrices.length > 0 ? Math.min(...numericPrices) : null;

      return {
        id: p.id,
        name: tr?.name ?? p.name,
        slug: p.slug,
        short_description: tr?.short_description ?? p.short_description ?? null,
        category: p.category
          ? { id: p.category.id, name: p.category.name, slug: p.category.slug }
          : null,
        screens,
        currency: p.business_unit?.country?.currency ?? null,
        start_date: startDate,
        end_date: endDate,
        price,
        thumbnail_url: tr?.event_thumbnail_url ?? p.event_thumbnail_url ?? null,
        event_seo_title: tr?.event_seo_title ?? p.event_seo_title ?? null,
        event_seo_description: tr?.event_seo_description ?? p.event_seo_description ?? null,
        event_seo_keywords: tr?.event_seo_keywords ?? p.event_seo_keywords ?? [],
      };
    });

    return { data, total, page: pageNum, limit: limitNum };
  }

  async getEventsByProductIdsForDistributor(req: ExternalRequest): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { product_ids, locale } = req.query as {
      product_ids: string;
      locale?: string;
    };

    const translationLanguageId = await this.resolveTranslationLanguageId(locale);

    const requestedProductIds = String(product_ids ?? '')
      .split(',')
      .map(id => Number(id))
      .filter(id => Number.isFinite(id) && id > 0);

    if (!requestedProductIds.length) {
      throw new Error('product_ids must contain valid product IDs');
    }

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const filteredProductIds = requestedProductIds.filter(id => allowedProductIds.includes(id));
    if (!filteredProductIds.length) {
      return {
        data: [],
        total: 0,
        page: 1,
        limit: 0,
        total_pages: 0,
      };
    }

    const eventConfigWhere: any = {
      is_deleted: false,
    };

    const productWhere: any = {
      is_deleted: false,
      status: 'PUBLISHED',
      product_type: 'EVENT',
      id: { in: filteredProductIds },
      business_unit_id: { in: allowedBusinessUnitIds },
      eventConfigs: {
        some: eventConfigWhere,
      },
    };

    const productSelect: any = {
      id: true,
      name: true,
      slug: true,
      description: true,
      short_description: true,
      status: true,
      event_thumbnail_url: true,
      images: {
        select: {
          imageUrl: true,
          image_set: {
            select: {
              name: true,
              height: true,
              width: true,
            },
          },
        },
      },
      eventConfigs: {
        where: eventConfigWhere,
        select: {
          id: true,
          name: true,
          description: true,
          time_slot_id: true,
          date: true,
          screen: {
            select: {
              id: true,
              name: true,
            },
          },
          layout: {
            select: {
              id: true,
              label: true,
            },
          },
          capacity: true,
        },
      },
      base_price_card: {
        select: {
          priceCardClasses: {
            select: {
              priceCardTicketTypes: {
                select: {
                  price: true,
                },
              },
            },
          },
        },
      },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    };

    if (translationLanguageId != null) {
      productSelect.productTranslations = {
        where: { language_id: translationLanguageId },
        take: 1,
        select: {
          name: true,
          description: true,
          short_description: true,
          event_thumbnail_url: true,
        },
      };
    }

    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where: productWhere,
        select: productSelect,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
      prisma.product.count({ where: productWhere }),
    ]);

    const now = new Date();

    const transformedRows = rows.map((row: any) => {
      const eventDates = (row.eventConfigs || [])
        .map((ec: any) => ec?.date)
        .filter((d: any) => d != null)
        .map((d: any) => new Date(d))
        .filter((d: Date) => !Number.isNaN(d.getTime()));
      const isScheduleUpcoming = eventDates.some((d: Date) => d > now);

      const startDate =
        eventDates.length > 0
          ? new Date(Math.min(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      const endDate =
        eventDates.length > 0
          ? new Date(Math.max(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;

      const seasonLabel =
        eventDates.length > 0
          ? (() => {
              const firstEventDate = new Date(
                Math.min(...eventDates.map((d: Date) => d.getTime())),
              );
              const month = firstEventDate.getUTCMonth();
              const year = firstEventDate.getUTCFullYear();
              const startYear = month >= 3 ? year : year - 1;
              const endYearShort = String(startYear + 1).slice(-2);
              return `${startYear}-${endYearShort}`;
            })()
          : null;

      const screens = Array.from(
        new Map(
          (row.eventConfigs || [])
            .map((ec: any) => ec?.screen)
            .filter((s: any) => s?.id != null)
            .map((s: any) => [s.id, s.name ?? null]),
        ).values(),
      );

      const ticketPrices =
        row.base_price_card?.priceCardClasses?.flatMap((pc: any) =>
          (pc?.priceCardTicketTypes ?? []).map((ptt: any) => ptt?.price),
        ) ?? [];
      const numericPrices = ticketPrices
        .map((p: unknown) => Number(p))
        .filter((n: number) => !Number.isNaN(n));
      const price = numericPrices.length > 0 ? Math.min(...numericPrices) : null;

      const tr = translationLanguageId != null ? row.productTranslations?.[0] : null;
      const nameEn = row.name;
      const descEn = row.description;
      const shortEn = row.short_description;
      const thumbEn = row.event_thumbnail_url;

      const name =
        tr?.name != null && String(tr.name).trim() !== '' ? String(tr.name).trim() : nameEn;
      const description =
        tr?.description != null && String(tr.description).trim() !== '' ? tr.description : descEn;
      const short_description =
        tr?.short_description != null && String(tr.short_description).trim() !== ''
          ? tr.short_description
          : shortEn;
      const thumbnail_url =
        tr?.event_thumbnail_url != null && String(tr.event_thumbnail_url).trim() !== ''
          ? tr.event_thumbnail_url
          : thumbEn;

      return {
        id: row.id,
        name,
        slug: row.slug,
        description,
        short_description,
        status: row.status,
        category: row.category,
        thumbnail_url,
        start_date: startDate,
        end_date: endDate,
        season_label: seasonLabel,
        is_schedule_upcoming: isScheduleUpcoming,
        screens: screens,
        price,
        images:
          row.images.map((image: any) => ({
            imageUrl: image.imageUrl,
            name: image.image_set.name,
            height: image.image_set.height,
            width: image.image_set.width,
          })) ?? [],
      };
    });

    return {
      data: transformedRows,
      total,
      page: 1,
      limit: transformedRows.length,
      total_pages: total > 0 ? 1 : 0,
    };
  }

  /**
   * GET /external/events/series/:slug — all EVENT products in an `event_series` (by series slug),
   * scoped to the distributor. Each list item matches the event object shape from
   * `getEventsForDistributor` (same select + transform).
   */
  async getSeriesBySlug(req: ExternalRequest): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { slug } = req.params as { slug: string };
    const { locale } = req.query as { locale?: string };
    const translationLanguageId = await this.resolveTranslationLanguageId(locale);

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const seriesSlug = String(slug ?? '').trim();
    if (!seriesSlug) {
      throw new AppError('slug is required', 400);
    }

    const series = await prisma.event_series.findFirst({
      where: {
        slug: seriesSlug,
        is_deleted: false,
        is_active: true,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: { id: true },
    });

    if (!series) {
      throw new AppError('Event series not found', 404);
    }

    const eventConfigWhere: any = {
      is_deleted: false,
    };

    const productWhere: any = {
      is_deleted: false,
      status: 'PUBLISHED',
      product_type: 'EVENT',
      id: { in: allowedProductIds },
      business_unit_id: { in: allowedBusinessUnitIds },
      event_series_id: series.id,
      eventConfigs: {
        some: eventConfigWhere,
      },
    };

    const productSelect: any = {
      id: true,
      name: true,
      slug: true,
      description: true,
      short_description: true,
      status: true,
      event_thumbnail_url: true,
      images: {
        select: {
          imageUrl: true,
          image_set: {
            select: {
              name: true,
              height: true,
              width: true,
            },
          },
        },
      },
      eventConfigs: {
        where: eventConfigWhere,
        select: {
          id: true,
          name: true,
          description: true,
          time_slot_id: true,
          date: true,
          screen: {
            select: {
              id: true,
              name: true,
            },
          },
          layout: {
            select: {
              id: true,
              label: true,
            },
          },
          capacity: true,
        },
      },
      base_price_card: {
        select: {
          priceCardClasses: {
            select: {
              priceCardTicketTypes: {
                select: {
                  price: true,
                },
              },
            },
          },
        },
      },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    };

    if (translationLanguageId != null) {
      productSelect.productTranslations = {
        where: { language_id: translationLanguageId },
        take: 1,
        select: {
          name: true,
          description: true,
          short_description: true,
          event_thumbnail_url: true,
        },
      };
    }

    const rows = await prisma.product.findMany({
      where: productWhere,
      select: productSelect,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    const transformedRows = rows.map((row: any) => {
      const eventDates = (row.eventConfigs || [])
        .map((ec: any) => ec?.date)
        .filter((d: any) => d != null)
        .map((d: any) => new Date(d))
        .filter((d: Date) => !Number.isNaN(d.getTime()));

      const startDate =
        eventDates.length > 0
          ? new Date(Math.min(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      const endDate =
        eventDates.length > 0
          ? new Date(Math.max(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;

      const screens = Array.from(
        new Map(
          (row.eventConfigs || [])
            .map((ec: any) => ec?.screen)
            .filter((s: any) => s?.id != null)
            .map((s: any) => [s.id, s.name ?? null]),
        ).values(),
      );

      const ticketPrices =
        row.base_price_card?.priceCardClasses?.flatMap((pc: any) =>
          (pc?.priceCardTicketTypes ?? []).map((ptt: any) => ptt?.price),
        ) ?? [];
      const numericPrices = ticketPrices
        .map((p: unknown) => Number(p))
        .filter((n: number) => !Number.isNaN(n));
      const price = numericPrices.length > 0 ? Math.min(...numericPrices) : null;

      const tr = translationLanguageId != null ? row.productTranslations?.[0] : null;
      const nameEn = row.name;
      const descEn = row.description;
      const shortEn = row.short_description;
      const thumbEn = row.event_thumbnail_url;

      const name =
        tr?.name != null && String(tr.name).trim() !== '' ? String(tr.name).trim() : nameEn;
      const description =
        tr?.description != null && String(tr.description).trim() !== '' ? tr.description : descEn;
      const short_description =
        tr?.short_description != null && String(tr.short_description).trim() !== ''
          ? tr.short_description
          : shortEn;
      const thumbnail_url =
        tr?.event_thumbnail_url != null && String(tr.event_thumbnail_url).trim() !== ''
          ? tr.event_thumbnail_url
          : thumbEn;

      return {
        id: row.id,
        name,
        slug: row.slug,
        description,
        short_description,
        status: row.status,
        category: row.category,
        thumbnail_url,
        start_date: startDate,
        end_date: endDate,
        screens: screens,
        price,
        images:
          row.images.map((image: any) => ({
            imageUrl: image.imageUrl,
            name: image.image_set.name,
            height: image.image_set.height,
            width: image.image_set.width,
          })) ?? [],
      };
    });

    return {
      data: transformedRows,
      total: transformedRows.length,
    };
  }

  async getEventBySlugForDistributor(req: ExternalRequest, slug: string): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { locale } = req.query as { locale?: string };
    const translationLanguageId = await this.resolveTranslationLanguageId(locale);

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    const passwordFromBody =
      typeof (req.body as { password?: string })?.password === 'string'
        ? String((req.body as { password?: string }).password).trim()
        : '';
    const hasDraftPassword = passwordFromBody.length > 0;
    const statusFilter = [product_status.PUBLISHED, product_status.PRIVATE, product_status.DRAFT];

    const eventBySlugSelect: any = {
      id: true,
      name: true,
      slug: true,
      description: true,
      short_description: true,
      status: true,
      draft_password: true,
      event_default_duration: true,
      event_cast_and_crew_description: true,
      event_dress_code_description: true,
      event_dress_code_image_url: true,
      event_timeline_heading: true,
      event_timeline_subheading: true,
      event_timeline_programme: true,
      event_thumbnail_url: true,
      event_media_url: true,
      event_seo_title: true,
      event_seo_description: true,
      event_seo_keywords: true,
      event_seo_image_url: true,
      event_seo_image_alt_text: true,
      images: {
        select: {
          imageUrl: true,
          image_set: {
            select: {
              name: true,
              height: true,
              width: true,
            },
          },
        },
      },
      base_price_card: {
        select: {
          priceCardClasses: {
            select: {
              priceCardTicketTypes: {
                select: {
                  price: true,
                },
              },
            },
          },
        },
      },
      eventCastAndCrews: {
        where: { is_deleted: false, cast_and_crew: { is_deleted: false } },
        orderBy: { sort_order: 'asc' },
        select: {
          id: true,
          cast_and_crew_id: true,
          cast_and_crew: {
            select: {
              id: true,
              name: true,
              description: true,
              image_url: true,
              type: true,
            },
          },
          stage_name: true,
          sort_order: true,
        },
      },
      eventTimelines: {
        where: { is_deleted: false },
        orderBy: { sort_order: 'asc' },
        select: {
          id: true,
          title: true,
          description: true,
          duration: true,
          sort_order: true,
        },
      },
      eventGalleries: {
        where: { is_deleted: false },
        orderBy: { sort_order: 'asc' },
        select: {
          id: true,
          image_url: true,
          sort_order: true,
        },
      },
      event_terms_and_conditions: true,
      is_grouping: true,
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      business_unit: {
        select: {
          id: true,
          name: true,
          country: {
            select: {
              currency: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  symbol: true,
                },
              },
            },
          },
        },
      },
      product_addon: {
        where: { addon: { is_deleted: false, is_active: true } },
        take: 1,
        select: { addon_id: true },
      },
    };

    if (translationLanguageId != null) {
      eventBySlugSelect.productTranslations = {
        where: { language_id: translationLanguageId },
        take: 1,
        select: {
          name: true,
          description: true,
          short_description: true,
          event_thumbnail_url: true,
          event_media_url: true,
          event_terms_and_conditions: true,
          event_dress_code_description: true,
          event_timeline_heading: true,
          event_timeline_subheading: true,
          event_timeline_programme: true,
          event_cast_and_crew_description: true,
          event_seo_title: true,
          event_seo_description: true,
          event_seo_keywords: true,
          event_seo_image_url: true,
          event_seo_image_alt_text: true,
        },
      };
    }

    const product = (await prisma.product.findFirst({
      where: {
        slug,
        is_deleted: false,
        id: { in: allowedProductIds },
        status: { in: statusFilter },
        product_type: product_type.EVENT,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: eventBySlugSelect,
    })) as any;

    if (!product) {
      throw new AppError('Event not found', 404);
    }

    if (product.status === product_status.DRAFT) {
      if (!hasDraftPassword) {
        throw new AppError('DRAFT_PASSWORD_REQUIRED', 400);
      }
      const hash = product.draft_password as string | null;
      if (!hash || !(await bcrypt.compare(passwordFromBody, hash))) {
        throw new AppError('Invalid draft password', 401);
      }
    }

    const schedules = await prisma.schedule.findMany({
      where: {
        product_id: product.id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        date: true,
        product_time_slot: {
          select: {
            id: true,
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              },
            },
          },
        },
        price_card: {
          select: {
            priceCardClasses: {
              select: {
                ticket_class_id: true,
                ticket_class: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
                priceCardTicketTypes: {
                  select: {
                    price: true,
                    ticket_type: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        eventConfigs: {
          select: {
            id: true,
            is_seat_booking_enabled: true,
            registration_start_date: true,
            registration_end_date: true,
            screen: {
              select: {
                id: true,
                name: true,
              },
            },
            layout: {
              select: {
                chart_id: true,
              },
            },
          },
        },
      },
    });

    const ticketPrices =
      product.base_price_card?.priceCardClasses?.flatMap((pc: any) =>
        (pc?.priceCardTicketTypes ?? []).map((ptt: any) => ptt?.price),
      ) ?? [];
    const numericPrices = ticketPrices
      .map((p: unknown) => Number(p))
      .filter((n: number) => !Number.isNaN(n));
    const price = numericPrices.length > 0 ? Math.min(...numericPrices) : null;

    const tr = translationLanguageId != null ? product.productTranslations?.[0] : null;
    const pickStr = (localized: string | null | undefined, en: string | null | undefined) =>
      localized != null && String(localized).trim() !== '' ? localized : (en ?? null);
    const pickKeywords = (
      localized: string[] | null | undefined,
      en: string[] | null | undefined,
    ) =>
      Array.isArray(localized) && localized.length > 0 ? localized : Array.isArray(en) ? en : [];

    const name = pickStr(tr?.name, product.name);
    const description = pickStr(tr?.description, product.description);
    const short_description = pickStr(tr?.short_description, product.short_description);
    const thumbnail_url = pickStr(tr?.event_thumbnail_url, product.event_thumbnail_url);
    const media_url = pickStr(tr?.event_media_url, product.event_media_url);
    const terms_and_conditions = pickStr(
      tr?.event_terms_and_conditions,
      product.event_terms_and_conditions,
    );
    const dressDescription = pickStr(
      tr?.event_dress_code_description,
      product.event_dress_code_description,
    );
    const timelineHeading = pickStr(tr?.event_timeline_heading, product.event_timeline_heading);
    const timelineSubheading = pickStr(
      tr?.event_timeline_subheading,
      product.event_timeline_subheading,
    );
    const timelineProgramme = pickStr(
      tr?.event_timeline_programme,
      product.event_timeline_programme,
    );
    const castSectionDescription = pickStr(
      tr?.event_cast_and_crew_description,
      product.event_cast_and_crew_description,
    );
    const seoTitle = pickStr(tr?.event_seo_title, product.event_seo_title);
    const seoDescription = pickStr(tr?.event_seo_description, product.event_seo_description);
    const seoKeywords = pickKeywords(tr?.event_seo_keywords, product.event_seo_keywords);
    const seoImageUrl = pickStr(tr?.event_seo_image_url, product.event_seo_image_url);
    const seoImageAlt = pickStr(tr?.event_seo_image_alt_text, product.event_seo_image_alt_text);

    const transformedProduct = {
      id: product.id,
      name,
      slug: product.slug,
      description,
      short_description,
      status: product.status,
      category: product.category,
      thumbnail_url,
      business_unit: product.business_unit,
      is_grouping: product.is_grouping,
      currency: product.business_unit?.country?.currency ?? null,
      timeline: {
        event_default_duration: product.event_default_duration ?? null,
        heading: timelineHeading,
        late_comer_policy: timelineSubheading,
        timeline_data: product.eventTimelines
          .map((timeline: any) => ({
            id: timeline.id,
            title: timeline.title,
            description: timeline.description,
            duration: timeline.duration,
            sort_order: timeline.sort_order,
          }))
          .sort((a: any, b: any) => a.sort_order - b.sort_order),
      },
      cast_and_crew: {
        description: castSectionDescription,
        cast_and_crew_data: product.eventCastAndCrews
          .map((cc: any) => ({
            id: cc.id,
            name: cc.cast_and_crew.name,
            description: cc.cast_and_crew.description,
            image_url: cc.cast_and_crew.image_url,
            type: cc.cast_and_crew.type,
            stage_name: cc.stage_name,
          }))
          .sort((a: any, b: any) => a.sort_order - b.sort_order),
      },
      dress_code: {
        description: dressDescription,
        image_url: product.event_dress_code_image_url,
      },
      gallery: {
        gallery_data: product.eventGalleries
          .map((gallery: any) => ({
            id: gallery.id,
            image_url: gallery.image_url,
            sort_order: gallery.sort_order,
          }))
          .sort((a: any, b: any) => a.sort_order - b.sort_order),
      },
      programme: timelineProgramme,
      terms_and_conditions,
      seo: {
        title: seoTitle,
        description: seoDescription,
        keywords: seoKeywords,
        image_url: seoImageUrl,
        image_alt_text: seoImageAlt,
      },
      media_url,
      has_addons: Array.isArray(product.product_addon) && product.product_addon.length > 0,
      schedules: (schedules || [])
        .filter((schedule: any) => {
          const scheduleDate = schedule?.date ? new Date(schedule.date) : null;
          if (!scheduleDate || Number.isNaN(scheduleDate.getTime())) return false;

          const startTime = schedule?.product_time_slot?.time_slot_range?.start_time
            ? new Date(schedule.product_time_slot.time_slot_range.start_time)
            : null;

          const startDateTime = new Date(scheduleDate);
          if (startTime && !Number.isNaN(startTime.getTime())) {
            startDateTime.setUTCHours(startTime.getUTCHours(), startTime.getUTCMinutes(), 0, 0);
          } else {
            startDateTime.setUTCHours(23, 59, 59, 999);
          }

          return startDateTime >= new Date();
        })
        .map((schedule: any) => {
          const startTime = schedule.product_time_slot?.time_slot_range?.start_time;
          const endTime = schedule.product_time_slot?.time_slot_range?.end_time;
          const ec0 = schedule.eventConfigs?.[0];
          return {
            event_config_id: ec0?.id || null,
            schedule_id: schedule.id,
            date: schedule.date ? new Date(schedule.date).toISOString().split('T')[0] || '' : '',
            time_slot: {
              product_time_slot_id: schedule.product_time_slot?.id || null,
              time_slot_id: schedule.product_time_slot?.time_slot_range?.id || null,
              start_time: startTime ? new Date(startTime).toISOString().slice(11, 16) : null,
              end_time: endTime ? new Date(endTime).toISOString().slice(11, 16) : null,
            },
            screen: ec0?.screen || null,
            is_seat_booking_enabled: ec0?.is_seat_booking_enabled ?? false,
            registration_start_date: ec0?.registration_start_date ?? null,
            registration_end_date: ec0?.registration_end_date ?? null,
            chart_id: ec0?.layout?.chart_id ?? null,
            prices:
              schedule.price_card?.priceCardClasses?.map((pc: any) => ({
                class_id: pc?.ticket_class?.id ?? null,
                class_name: pc?.ticket_class?.name ?? null,
                types: (pc?.priceCardTicketTypes ?? []).map((ptt: any) => ({
                  type_id: ptt?.ticket_type?.id ?? null,
                  type_name: ptt?.ticket_type?.name ?? null,
                  price: ptt?.price ?? null,
                })),
              })) ?? [],
          };
        })
        .sort((a: any, b: any) => a.date.localeCompare(b.date)),
      min_price: price,
      images:
        product.images.map((image: any) => ({
          imageUrl: image.imageUrl,
          name: image.image_set.name,
          height: image.image_set.height,
          width: image.image_set.width,
        })) ?? [],
    };

    return transformedProduct;
  }

  async getEventSeasonList(req: ExternalRequest): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    const schedule = await prisma.schedule.findMany({
      where: {
        product_id: { in: allowedProductIds },
        is_deleted: false,
        is_active: true,
        business_unit_id: { in: allowedBusinessUnitIds },
        product: {
          is_deleted: false,
          business_unit_id: { in: allowedBusinessUnitIds },
          product_type: product_type.EVENT,
        },
      },
      select: {
        id: true,
        date: true,
      },
    });

    const seasonsSet = new Set<string>();

    for (const s of schedule) {
      const date = new Date(s.date);
      const month = date.getUTCMonth();
      const year = date.getUTCFullYear();

      // Financial year: Apr (month 3) to Mar (month 2)
      const startYear = month >= 3 ? year : year - 1;
      const endYearShort = String(startYear + 1).slice(-2);

      seasonsSet.add(`${startYear}-${endYearShort}`);
    }

    return Array.from(seasonsSet).sort();
  }

  /**
   * List active `event_series` for the distributor's allowed business units (from distributor
   * settings only; no query params). Each row must have at least one published EVENT product
   * in the allowed product list.
   */
  async getEventSeriesList(req: ExternalRequest): Promise<ExternalEventSeries[]> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    const rows = await prisma.event_series.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        business_unit_id: { in: allowedBusinessUnitIds },
        products: {
          some: {
            id: { in: allowedProductIds },
            is_deleted: false,
            status: product_status.PUBLISHED,
            product_type: product_type.EVENT,
          },
        },
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        short_description: true,
        description: true,
        slug: true,
        thumbnail_url: true,
        business_unit_id: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      },
    });

    return rows;
  }

  async getEventCategories(req: ExternalRequest): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    const categories = await prisma.category.findMany({
      where: {
        product_type: product_type.EVENT,
        products: {
          some: {
            id: { in: allowedProductIds },
            is_deleted: false,
            status: product_status.PUBLISHED,
            business_unit_id: { in: allowedBusinessUnitIds },
          },
        },
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });

    return categories;
  }

  async getEventScreens(req: ExternalRequest): Promise<ExternalEventScreen[]> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];

    const screens = await prisma.screen.findMany({
      where: {
        business_unit_id: { in: allowedBusinessUnitIds },
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        code: true,
        description: true,
        sort_order: true,
      },
      orderBy: {
        sort_order: 'asc',
      },
    });

    return screens;
  }

  async getEventSeatPrice(req: ExternalRequest): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const data = req.body;

    const payload = {
      price_card_id: data.price_card_id,
      ticket_class_id: data.ticket_class_id,
    };

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];

    const priceCard = await prisma.price_card.findFirst({
      where: {
        id: payload.price_card_id,
        is_deleted: false,
        is_active: true,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: {
        id: true,
      },
    });

    if (!priceCard) {
      throw new Error('Price card not found');
    }

    const ticketClassIds = Array.isArray(payload.ticket_class_id)
      ? payload.ticket_class_id
      : payload.ticket_class_id != null
        ? [payload.ticket_class_id]
        : [];

    const normalizedTicketClassIds = ticketClassIds
      .map((id: unknown) => Number(id))
      .filter((id: number) => Number.isFinite(id) && id > 0);

    const scheduleUser = {
      data_scope: {
        business_unit: allowedBusinessUnitIds
          .map(id => Number(id))
          .filter(id => Number.isFinite(id)),
      },
    } as any;

    const rows = await scheduleService.getSeatPriceRowsForPriceCard(
      scheduleUser,
      Number(payload.price_card_id),
      normalizedTicketClassIds,
    );

    return rows;
  }

  async createEventReservation(req: ExternalRequest): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = req.distributor;
    const distributorId = Number(req.distributor.id);

    const allowedBusinessUnitIds = [...new Set(settings.map(s => Number(s.business_unit_id)))];

    const business_unit = await prisma.business_unit.findFirst({
      where: {
        id: { in: allowedBusinessUnitIds },
        is_deleted: false,
        is_active: true,
      },
      select: {
        country: {
          select: {
            currency_id: true,
          },
        },
      },
    });

    const currency_id = business_unit?.country?.currency_id;

    if (!currency_id) {
      throw new Error('Currency not found');
    }

    const data = req.body as {
      reservation_id?: string;
      customer_name: string;
      email: string;
      phone: string;
      items: Array<{
        product_id: number;
        schedule_id: number;
        ticket_class_id: number;
        ticket_type_id: number;
        quantity: number;
        base_price_card_id?: number | null;
        is_deleted?: boolean;
        addons?: Array<{ id: number; quantity: number; price?: number }>;
        selected_addons?: Array<{ id: number; quantity: number; price?: number }>;
      }>;
      selected_seats?: unknown[];
    };

    const existingReservationId =
      typeof data.reservation_id === 'string' ? data.reservation_id.trim() : '';
    if (existingReservationId) {
      const owned = await prisma.reservation.findFirst({
        where: {
          id: existingReservationId,
          is_deleted: false,
          is_active: true,
          external_distributor_id: distributorId,
          expires_at: { gt: new Date() },
        },
        select: { id: true },
      });
      if (!owned) {
        throw new Error(
          'Reservation was not found, has expired, or does not belong to this distributor',
        );
      }
    }

    const items = data.items ?? [];
    const tcIds = [...new Set(items.map(i => Number(i.ticket_class_id)).filter(id => id > 0))];
    const ttIds = [...new Set(items.map(i => Number(i.ticket_type_id)).filter(id => id > 0))];
    const rawAddonRows = items.flatMap(i => {
      const list =
        Array.isArray(i.addons) && i.addons.length
          ? i.addons
          : Array.isArray(i.selected_addons)
            ? i.selected_addons
            : [];
      return list;
    });
    const addonIds = [
      ...new Set(rawAddonRows.map(a => Number(a.id)).filter(id => Number.isFinite(id) && id > 0)),
    ];
    const productIds = [...new Set(items.map(i => Number(i.product_id)).filter(id => id > 0))];

    const [ticketClasses, ticketTypes, addonRows, productAddonLinks] = await Promise.all([
      tcIds.length
        ? prisma.ticket_class.findMany({
            where: { id: { in: tcIds }, is_deleted: false },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      ttIds.length
        ? prisma.ticket_type.findMany({
            where: { id: { in: ttIds }, is_deleted: false },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      addonIds.length
        ? prisma.addon.findMany({
            where: {
              id: { in: addonIds },
              is_deleted: false,
              is_active: true,
              show_on_product_page: true,
            },
            select: { id: true, name: true, price: true },
          })
        : Promise.resolve([]),
      productIds.length
        ? prisma.product_addon.findMany({
            where: { product_id: { in: productIds } },
            select: { product_id: true, addon_id: true },
          })
        : Promise.resolve([]),
    ]);

    const tcNameById = new Map(ticketClasses.map(t => [t.id, t.name]));
    const ttNameById = new Map(ticketTypes.map(t => [t.id, t.name]));
    const addonById = new Map(addonRows.map(a => [a.id, { price: Number(a.price), name: a.name }]));
    const productAddonAllowed = new Set(
      productAddonLinks.map(l => `${l.product_id}:${l.addon_id}`),
    );

    const reservation_items: ReservationItem[] = items.map(item => {
      const pid = Number(item.product_id);
      const addonInput =
        Array.isArray(item.addons) && item.addons.length
          ? item.addons
          : Array.isArray(item.selected_addons)
            ? item.selected_addons
            : [];
      const selected_addons = addonInput.map(a => {
        const aid = Number(a.id);
        if (!productAddonAllowed.has(`${pid}:${aid}`)) {
          throw new Error(`Addon ${aid} is not configured for product ${pid}`);
        }
        const row = addonById.get(aid);
        if (!row) {
          throw new Error(`Addon ${aid} was not found or is inactive`);
        }
        const unit = a.price != null && Number(a.price) >= 0 ? Number(a.price) : row.price;
        return {
          id: aid,
          quantity: Number(a.quantity),
          price: unit,
        };
      });

      const tcId = Number(item.ticket_class_id);
      const ttId = Number(item.ticket_type_id);

      const row: ReservationItem = {
        product_id: pid,
        schedule_id: Number(item.schedule_id),
        name: '',
        description: null,
        short_description: null,
        ticket_class: {
          id: tcId,
          name: tcNameById.get(tcId) ?? `Class #${tcId}`,
        },
        ticket_type: {
          id: ttId,
          name: ttNameById.get(ttId) ?? `Type #${ttId}`,
        },
        price: 0,
        images: [],
        currency: {
          id: currency_id,
          name: '',
          code: '',
          symbol: '',
        },
        quantity: Number(item.quantity),
        is_deleted: Boolean(item.is_deleted),
        selected_addons,
        base_price_card_id:
          item.base_price_card_id != null ? Number(item.base_price_card_id) : undefined,
      };
      return row;
    });

    const reservation_payload: UpsertReservationPayload = {
      customer_id: null,
      customer_name: data.customer_name,
      email: data.email,
      phone: data.phone,
      reservation_items,
      source: 'EXTERNAL',
      external_distributor_id: distributorId,
      selected_seats: data.selected_seats,
    };

    if (existingReservationId) {
      reservation_payload.reservation_id = existingReservationId;
    }

    const reservation = await bookingService.upsertReservation(null, reservation_payload);

    return reservation;
  }

  async getEventBookingDetails(req: ExternalRequest, transactionId: number): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const transaction = await bookingService.getBookingDetails(transactionId);
    return transaction;
  }

  async getBookingDetailsByTransactionId(
    transactionId: number,
    entity_type: string,
    entity_id: number,
  ): Promise<any> {
    const keyMap = {
      business_unit: 'business_unit_id',
      location: 'location_id',
      sub_location: 'sub_location_id',
    };
    const key = keyMap[entity_type as keyof typeof keyMap];

    if (!key) {
      throw new Error('Invalid entity type');
    }

    const booking_record = await prisma.booking_record.findMany({
      where: {
        transaction_id: transactionId,
        is_deleted: false,
        is_active: true,
        [key]: entity_id,
        product_type: product_type.EVENT,
      },
    });

    if (!booking_record || booking_record.length === 0) {
      throw new AppError('Booking record not found', 404);
    }

    console.log('booking_record===>', booking_record);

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

    console.log('grouped===>', grouped);

    return grouped;
  }

  async redeemBooking(
    req: ExternalRequest,
    transactionId: number,
    businessUnitId: number,
    productId: number,
    booking_ids: number[],
  ): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const booking_record = await prisma.booking_record.findMany({
      where: {
        transaction_id: transactionId,
        business_unit_id: businessUnitId,
        product_id: productId,
        is_deleted: false,
        is_active: true,
        id: { in: booking_ids },
      },
    });

    if (booking_record.length === 0) {
      throw new Error('Booking records not found');
    }

    if (booking_record.length !== booking_ids.length) {
      throw new Error('Some booking records not found');
    }

    await prisma.booking_record.updateMany({
      where: {
        id: { in: booking_ids },
      },
      data: { is_redeemed: true, redeemed_at: new Date() },
    });

    return {
      success: true,
      message: 'Bookings redeemed successfully',
      data: booking_record,
    };
  }

  async createEventTransaction(
    req: ExternalRequest,
    payload: ExternalCreateEventTransactionPayload,
  ): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);
    const allowedBusinessUnitIds = [
      ...new Set(req.distributor.settings.map(s => Number(s.business_unit_id))),
    ];

    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: { in: allowedBusinessUnitIds },
        is_deleted: false,
        is_active: true,
      },
      select: {
        organization_id: true,
        country: {
          select: {
            currency_id: true,
          },
        },
      },
    });

    const currency_id = businessUnit?.country?.currency_id;
    if (!currency_id) {
      throw new Error('Currency was not found');
    }

    const reservation = await prisma.reservation.findFirst({
      where: {
        id: payload.reservation_id,
        is_deleted: false,
        is_active: true,
        expires_at: { gt: new Date() },
        OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
      },
    });

    if (!reservation) {
      throw new Error('Reservation was not found');
    }

    const terminal = await prisma.terminal.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: {
        id: true,
      },
    });

    if (!terminal) {
      throw new Error('Terminal was not found');
    }

    const terminal_id = terminal.id;

    const createTransactionPayload: CreateTransactionPayload = {
      customer_name: payload.customer_name,
      email: payload.email,
      phone: payload.phone,
      payment_mode_id: payload.payment_mode_id,
      terminal_id: terminal_id,
      payment_notes: payload.payment_notes ?? '',
      receiver_notes: '',
      sale_notes: '',
      staff_notes: '',
    };

    const posUSer = await prisma.users.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        is_pos_user: true,
      },
      select: { id: true },
    });

    if (!posUSer) {
      throw new Error('No active POS user was found for this distributor organization');
    }

    const syntheticUser: any = {
      id: posUSer.id,
      data_scope: { organization: businessUnit?.organization_id },
      token_record: {
        currency_id: currency_id,
        terminal_id: terminal_id,
      },
    };

    const transaction = await bookingService.createTransaction(
      syntheticUser,
      payload.reservation_id,
      createTransactionPayload,
    );
    return transaction;
  }

  async loginOrganiser(req: ExternalRequest, payload: ExternalLoginOrganiserPayload): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const user = await prisma.users.findFirst({
      where: {
        username: payload.username,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        username: true,
        email: true,
        mobile: true,
        first_name: true,
        last_name: true,
        password_hash: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!user) {
      throw new Error('User was not found');
    }

    const isPasswordValid = await bcrypt.compare(payload.password, user.password_hash);
    if (!isPasswordValid) {
      throw new Error('Invalid password');
    }

    const roleName = user.role?.name?.trim().toLowerCase() ?? '';
    if (roleName !== 'organiser') {
      throw new Error('This account is not authorised for organiser login');
    }

    const token = jwt.sign({ id: user.id }, config.JWT.SECRET, {
      expiresIn: config.JWT.EXPIRES_IN + 'd',
    } as jwt.SignOptions);

    const transformedUser = {
      id: user.id,
      username: user.username,
      email: user.email,
      mobile: user.mobile,
      first_name: user.first_name,
      last_name: user.last_name,
      role: user.role,
    };

    return { token, user: transformedUser };
  }

  async getOrganiserEvents(
    req: ExternalRequest,
    limit: number = 10,
    page: number = 1,
    sort: 'asc' | 'desc' = 'asc',
    search?: string,
  ): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
    if (!req.organiser) {
      throw new Error('The organiser is not authenticated');
    }

    const safeLimit = Math.min(100, Math.max(1, Number.isFinite(limit) && limit > 0 ? limit : 10));
    const safePage = Math.max(1, Number.isFinite(page) && page > 0 ? page : 1);
    const sortOrder: 'asc' | 'desc' = sort === 'desc' ? 'desc' : 'asc';

    const listWhere: any = {
      is_deleted: false,
      product_type: 'EVENT' as const,
      status: 'PUBLISHED' as const,
      organization_id: req.organiser.organization_id,
      eventOrganisers: {
        some: {
          organiser_id: req.organiser.id,
          is_deleted: false,
        },
      },
    };

    const searchTerm = typeof search === 'string' ? search.trim() : '';
    if (searchTerm) {
      listWhere.name = { contains: searchTerm };
    }

    const [total, events] = await Promise.all([
      prisma.product.count({ where: listWhere }),
      prisma.product.findMany({
        where: listWhere,
        select: {
          id: true,
          name: true,
          sku: true,
          status: true,
          product_type: true,
          business_unit_id: true,
          slug: true,
          updated_at: true,
        },
        orderBy: { name: sortOrder },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
    ]);

    return {
      page: safePage,
      limit: safeLimit,
      sort: sortOrder,
      total,
      total_pages: Math.ceil(total / safeLimit),
      data: events,
    };
  }

  async getOrganiserAnalyticsEventById(
    req: ExternalRequest,
    eventId: number,
    date_from?: string | null,
    date_to?: string | null,
    limit: number = 10,
    page: number = 1,
    sort: 'asc' | 'desc' = 'asc',
    search?: string,
  ): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
    if (!req.organiser) {
      throw new Error('The organiser is not authenticated');
    }
    const organiserId = req.organiser.id;

    const event = await prisma.product.findFirst({
      where: {
        id: eventId,
        is_deleted: false,
        product_type: 'EVENT',
        status: 'PUBLISHED',
        organization_id: req.organiser.organization_id,
        eventOrganisers: {
          some: {
            organiser_id: organiserId,
            is_deleted: false,
          },
        },
      },
      select: {
        id: true,
        name: true,
        sku: true,
        slug: true,
        business_unit_id: true,
      },
    });

    if (!event) {
      throw new Error('Event was not found for this organiser');
    }

    const fromRaw = date_from?.trim() ? String(date_from).trim() : '';
    const toRaw = date_to?.trim() ? String(date_to).trim() : '';
    if (fromRaw && !parseOrganiserAnalyticsDdMmYyyyStart(fromRaw)) {
      throw new Error('date_from must be a valid calendar date in DD-MM-YYYY format');
    }
    if (toRaw && !parseOrganiserAnalyticsDdMmYyyyEnd(toRaw)) {
      throw new Error('date_to must be a valid calendar date in DD-MM-YYYY format');
    }
    const from = fromRaw ? parseOrganiserAnalyticsDdMmYyyyStart(fromRaw) : null;
    const to = toRaw ? parseOrganiserAnalyticsDdMmYyyyEnd(toRaw) : null;
    if (from && to && from > to) {
      throw new Error('date_from must be on or before date_to');
    }

    const safeLimit = Math.min(100, Math.max(1, Number.isFinite(limit) && limit > 0 ? limit : 10));
    const safePage = Math.max(1, Number.isFinite(page) && page > 0 ? page : 1);
    const sortOrder: 'asc' | 'desc' = sort === 'desc' ? 'desc' : 'asc';

    const paymentDateFilter: { not: null; gte?: Date; lte?: Date } = { not: null };
    if (from) paymentDateFilter.gte = from;
    if (to) paymentDateFilter.lte = to;

    const searchTerm = typeof search === 'string' ? search.trim() : '';
    const ilikePattern =
      searchTerm.length > 0
        ? `%${searchTerm.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_')}%`
        : '';

    let refNumberMatchIds: number[] = [];
    if (searchTerm.length > 0) {
      const refRows = await prisma.$queryRaw<{ id: number }[]>`
        SELECT id FROM booking_record
        WHERE is_deleted = false
          AND booking_status = 'CONVERTED'
          AND product_id = ${eventId}
          AND organization_id = ${req.organiser.organization_id}
          AND payment_date IS NOT NULL
          ${from ? Prisma.sql`AND payment_date >= ${from}` : Prisma.empty}
          ${to ? Prisma.sql`AND payment_date <= ${to}` : Prisma.empty}
          AND array_to_string(payment_reference_numbers, ' ') ILIKE ${ilikePattern} ESCAPE '\\'
      `;
      refNumberMatchIds = refRows.map(r => r.id);
    }

    const bookingRecordSearchFields = [
      'customer_name',
      'customer_email',
      'customer_phone',
      'user_name',
      'user_email',
      'user_username',
      'terminal_name',
      'terminal_code',
      'product_name',
      'product_sku',
      'product_type',
      'product_category',
      'product_business_unit_name',
      'product_location_name',
      'product_sub_location_name',
      'ticket_class_name',
      'ticket_type_name',
      'payment_mode_name',
      'payment_mode_code',
      'currency_name',
      'currency_code',
      'voucher_code',
      'voucher_name',
      'external_distributor_name',
      'sale_channel_name',
      'sale_channel_code',
      'price_card_name',
    ] as const;

    const searchOrBranches: Prisma.booking_recordWhereInput[] =
      searchTerm.length > 0
        ? [
            ...bookingRecordSearchFields.map(field => ({
              [field]: { contains: searchTerm as const },
            })),
            ...(refNumberMatchIds.length > 0 ? [{ id: { in: refNumberMatchIds } }] : []),
          ]
        : [];

    const recordWhere: Prisma.booking_recordWhereInput = {
      is_deleted: false,
      booking_status: 'CONVERTED',
      product_id: eventId,
      organization_id: req.organiser.organization_id,
      payment_date: paymentDateFilter,
      ...(searchOrBranches.length > 0 ? { OR: searchOrBranches } : {}),
    };

    const orderBy = { payment_date: sortOrder } as const;

    const [total, records] = await Promise.all([
      prisma.booking_record.count({ where: recordWhere }),
      prisma.booking_record.findMany({
        where: recordWhere,
        select: {
          id: true,
          transaction_id: true,
          reservation_id: true,
          payment_date: true,
          payment_status: true,
          payment_mode_name: true,
          payment_reference_numbers: true,
          payment_gateway_names: true,
          user_name: true,
          terminal_name: true,
          terminal_type: true,
          source: true,
          customer_name: true,
          customer_email: true,
          business_unit_name: true,
          location_name: true,
          sub_location_name: true,
          product_id: true,
          product_name: true,
          product_sku: true,
          voucher_name: true,
          voucher_type: true,
          discount_amount: true,
          ticket_class_name: true,
          quantity: true,
          unit_price: true,
          total_price: true,
          tax_amount: true,
          addon_amount: true,
          schedule_date: true,
          schedule_start: true,
          schedule_end: true,
          seat_name: true,
          seat_number: true,
          zone_name: true,
          gate_name: true,
          addon_names: true,
          product_business_unit_name: true,
          product_location_name: true,
          product_sub_location_name: true,
          booking_created_at: true,
        },
        orderBy,
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
    ]);

    const data = records
      .filter(record => record.payment_date)
      .map(record => {
        const txnDate = record.payment_date!;
        const seatsLabel =
          [
            record.zone_name,
            `${record.seat_name ?? ''}${record.seat_number ?? ''}`,
            record.gate_name,
          ]
            .filter(Boolean)
            .join(' - ') || '—';

        return {
          ticket_no: record.id,
          booking_id: record.reservation_id,
          first_name: '—',
          last_name: '—',
          full_name: record.customer_name,
          nationality: '—',
          dob: '—',
          email: record.customer_email,
          address_1: '—',
          address_2: '—',
          city: '—',
          country: '—',
          county: '—',
          postal_code: '—',
          product_name: record.product_name,
          product_variant: record.ticket_class_name,
          visitor_category: '—',
          ticket_price_base: Number(record.unit_price ?? 0),
          final_price: Number(record.total_price ?? 0),
          total_amount_booking: Number(record.total_price ?? 0),
          total_payment_base: Number(record.unit_price ?? 0),
          fulfillment_datetime: formatOrganiserBookingDateTime(txnDate),
          event_start_datetime: formatOrganiserBookingDateTime(record.schedule_start),
          event_end_datetime: formatOrganiserBookingDateTime(record.schedule_end),
          status_reason: '—',
          last_printed_on: '—',
          last_valid_scan: '—',
          created_on: formatOrganiserBookingDateTime(record.booking_created_at),
          ticket_generation_method: '—',
          partner: '—',
          sales_channel: '—',
          external_ticket_no: '—',
          payment_mode: record.payment_mode_name ?? '—',
          wallet_type: '—',
          card_number: '—',
          offer_name: record.voucher_name ?? '—',
          screen_type: '—',
          seats: seatsLabel,
        };
      });

    return {
      event: {
        id: event.id,
        name: event.name,
        sku: event.sku,
        slug: event.slug,
        business_unit_id: event.business_unit_id,
      },
      date_from,
      date_to,
      page: safePage,
      limit: safeLimit,
      sort: sortOrder,
      total,
      data,
    };
  }

  async getOrganiserEventDetailById(
    req: ExternalRequest,
    eventId: number,
    date_from?: string | null,
    date_to?: string | null,
  ): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
    if (!req.organiser) {
      throw new Error('The organiser is not authenticated');
    }
    const organiserId = req.organiser.id;

    const event = await prisma.product.findFirst({
      where: {
        id: eventId,
        is_deleted: false,
        product_type: 'EVENT',
        status: 'PUBLISHED',
        organization_id: req.organiser.organization_id,
        eventOrganisers: {
          some: {
            organiser_id: organiserId,
            is_deleted: false,
          },
        },
      },
      select: {
        id: true,
        name: true,
        sku: true,
        slug: true,
        business_unit_id: true,
        eventConfigs: {
          where: { is_deleted: false },
          select: {
            capacity: true,
          },
        },
      },
    });

    if (!event) {
      throw new Error('Event was not found for this organiser');
    }

    const fromRaw = date_from?.trim() ? String(date_from).trim() : '';
    const toRaw = date_to?.trim() ? String(date_to).trim() : '';
    if (fromRaw && !parseOrganiserAnalyticsDdMmYyyyStart(fromRaw)) {
      throw new Error('date_from must be a valid calendar date in DD-MM-YYYY format');
    }
    if (toRaw && !parseOrganiserAnalyticsDdMmYyyyEnd(toRaw)) {
      throw new Error('date_to must be a valid calendar date in DD-MM-YYYY format');
    }
    const from = fromRaw ? parseOrganiserAnalyticsDdMmYyyyStart(fromRaw) : null;
    const to = toRaw ? parseOrganiserAnalyticsDdMmYyyyEnd(toRaw) : null;
    if (from && to && from > to) {
      throw new Error('date_from must be on or before date_to');
    }

    const defaultLastTenUtcDays = !fromRaw && !toRaw;
    let filterFrom = from;
    let filterTo = to;
    let responseDateFrom: string | null | undefined = date_from ?? null;
    let responseDateTo: string | null | undefined = date_to ?? null;

    if (defaultLastTenUtcDays) {
      const now = new Date();
      filterTo = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
      );
      filterFrom = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 9, 0, 0, 0, 0),
      );
      responseDateFrom = utcCalendarDateKeyToDdMmYyyy(toUtcCalendarDateKey(filterFrom));
      responseDateTo = utcCalendarDateKeyToDdMmYyyy(toUtcCalendarDateKey(filterTo));
    }

    const paymentDateFilter: { not: null; gte?: Date; lte?: Date } = { not: null };
    if (filterFrom) paymentDateFilter.gte = filterFrom;
    if (filterTo) paymentDateFilter.lte = filterTo;

    const recordWhere: Prisma.booking_recordWhereInput = {
      is_deleted: false,
      booking_status: 'CONVERTED',
      product_id: eventId,
      organization_id: req.organiser.organization_id,
      payment_date: paymentDateFilter,
    };

    const [total, records] = await Promise.all([
      prisma.booking_record.count({ where: recordWhere }),
      prisma.booking_record.findMany({
        where: recordWhere,
        select: {
          payment_date: true,
          ticket_class_name: true,
          zone_name: true,
          quantity: true,
          unit_price: true,
          discount_amount: true,
          total_price: true,
        },
      }),
    ]);

    const maxVenueCapacity = event.eventConfigs.reduce((max, cfg) => {
      const c = cfg.capacity;
      if (c == null) return max;
      return Math.max(max, c);
    }, 0);

    type ZoneClassAgg = {
      zone_name: string;
      class_name: string;
      total_tickets_sold: number;
      total_value: number;
    };

    const aggByKey = new Map<string, ZoneClassAgg>();
    const salesByUtcDay = new Map<string, Map<string, ZoneClassAgg>>();
    let complimentaryTickets = 0;
    let promotionalTickets = 0;

    for (const record of records) {
      if (!record.payment_date) continue;

      const qtyRaw = Number(record.quantity);
      const lineTickets = Number.isFinite(qtyRaw) && qtyRaw > 0 ? qtyRaw : 1;
      const unitPrice = Number(record.unit_price);
      const discountAmount = Number(record.discount_amount);

      if (unitPrice === 0) {
        complimentaryTickets += lineTickets;
      }
      if (discountAmount > 0) {
        promotionalTickets += lineTickets;
      }

      const zoneName = record.zone_name?.trim() ? record.zone_name.trim() : '—';
      const className = record.ticket_class_name?.trim() ? record.ticket_class_name.trim() : '—';
      const key = `${zoneName}\0${className}`;

      const lineValue = Number(record.total_price ?? 0);

      const existing = aggByKey.get(key);
      if (existing) {
        existing.total_tickets_sold += lineTickets;
        existing.total_value += lineValue;
      } else {
        aggByKey.set(key, {
          zone_name: zoneName,
          class_name: className,
          total_tickets_sold: lineTickets,
          total_value: lineValue,
        });
      }

      const dayKey = toUtcCalendarDateKey(record.payment_date);
      let dayMap = salesByUtcDay.get(dayKey);
      if (!dayMap) {
        dayMap = new Map<string, ZoneClassAgg>();
        salesByUtcDay.set(dayKey, dayMap);
      }
      const dayExisting = dayMap.get(key);
      if (dayExisting) {
        dayExisting.total_tickets_sold += lineTickets;
        dayExisting.total_value += lineValue;
      } else {
        dayMap.set(key, {
          zone_name: zoneName,
          class_name: className,
          total_tickets_sold: lineTickets,
          total_value: lineValue,
        });
      }
    }

    const data = Array.from(aggByKey.values())
      .map(row => ({
        zone_name: row.zone_name,
        class_name: row.class_name,
        total_tickets_sold: row.total_tickets_sold,
        price_per_ticket: row.total_tickets_sold > 0 ? row.total_value / row.total_tickets_sold : 0,
        total_value: row.total_value,
      }))
      .sort((a, b) => {
        const z = a.zone_name.localeCompare(b.zone_name);
        if (z !== 0) return z;
        return a.class_name.localeCompare(b.class_name);
      });

    const sales_by_date = Array.from(salesByUtcDay.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([dayKey, dayMap]) => ({
        date: utcCalendarDateKeyToDdMmYyyy(dayKey),
        by_zone_class: Array.from(dayMap.values())
          .map(row => ({
            zone_name: row.zone_name,
            class_name: row.class_name,
            total_tickets_sold: row.total_tickets_sold,
          }))
          .sort((a, b) => {
            const z = a.zone_name.localeCompare(b.zone_name);
            if (z !== 0) return z;
            return a.class_name.localeCompare(b.class_name);
          }),
      }));

    return {
      event: {
        id: event.id,
        name: event.name,
        sku: event.sku,
        slug: event.slug,
        business_unit_id: event.business_unit_id,
      },
      max_venue_capacity: maxVenueCapacity,
      complimentary_tickets: complimentaryTickets,
      promotional_tickets: promotionalTickets,
      date_from: responseDateFrom,
      date_to: responseDateTo,
      total,
      data,
      sales_by_date,
    };
  }

  async getEventListForBlogCMS(req: ExternalRequest): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const settings = req.distributor.settings;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    const event = await prisma.product.findMany({
      where: {
        id: { in: allowedProductIds },
        is_deleted: false,
        product_type: product_type.EVENT,
        status: product_status.PUBLISHED,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: {
        id: true,
        name: true,
        short_description: true,
        description: true,
        slug: true,
        event_thumbnail_url: true,
        event_media_url: true,
        event_seo_title: true,
        event_seo_description: true,
        event_seo_keywords: true,
        event_seo_image_url: true,
        event_seo_image_alt_text: true,
        productTranslations: {
          select: {
            language_id: true,
            language: {
              select: {
                code: true,
                name: true,
              },
            },
            name: true,
            description: true,
            short_description: true,
            event_thumbnail_url: true,
            event_media_url: true,
            event_seo_title: true,
            event_seo_description: true,
            event_seo_keywords: true,
            event_seo_image_url: true,
            event_seo_image_alt_text: true,
          },
        },
      },
    });

    return event;
  }

  async getValidOffers(req: ExternalRequest): Promise<any> {
    const { distributor } = req;
    if (!distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { settings } = distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    const body = req.body as {
      slug?: string;
      customer_email?: string | null;
      customer_phone?: string | null;
      card_first6?: string | null;
      card_last4?: string | null;
      selected_seats?: unknown;
      schedule_id?: number;
    };
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    if (!slug) {
      throw new AppError('slug is required', 400);
    }

    const at = new Date();

    const cardFirst6Trim = typeof body.card_first6 === 'string' ? body.card_first6.trim() : '';
    const cardLast4Trim = typeof body.card_last4 === 'string' ? body.card_last4.trim() : '';
    const hasCardFirst6 = cardFirst6Trim.length > 0;
    const hasCardLast4 = cardLast4Trim.length > 0;
    if (hasCardFirst6 !== hasCardLast4) {
      throw new AppError(
        'card_first6 and card_last4 must both be provided together for bank-offer card checks',
        400,
      );
    }
    const hasCardDetails = hasCardFirst6 && hasCardLast4;
    if (hasCardDetails && (!/^\d{6}$/.test(cardFirst6Trim) || !/^\d{4}$/.test(cardLast4Trim))) {
      throw new AppError(
        'card_first6 must be exactly 6 digits and card_last4 exactly 4 digits',
        400,
      );
    }

    const product = await prisma.product.findFirst({
      where: {
        slug,
        is_deleted: false,
        id: { in: allowedProductIds },
        status: { in: [product_status.PUBLISHED, product_status.PRIVATE] },
        product_type: product_type.EVENT,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        business_unit_id: true,
        business_unit: { select: { organization_id: true } },
      },
    });

    if (!product || product.business_unit_id == null || !product.business_unit?.organization_id) {
      throw new AppError('Event not found', 404);
    }

    if (body.selected_seats !== undefined && body.selected_seats !== null) {
      if (!Array.isArray(body.selected_seats)) {
        throw new AppError('selected_seats must be an array when provided', 400);
      }
    }

    const scheduleIdRaw = body.schedule_id;
    const schedule_id =
      scheduleIdRaw !== undefined && scheduleIdRaw !== null && (scheduleIdRaw as unknown) !== ''
        ? Number(scheduleIdRaw)
        : undefined;
    const hasScheduleId =
      schedule_id !== undefined && Number.isFinite(schedule_id) && schedule_id > 0;

    const seatTicketContext =
      Array.isArray(body.selected_seats) || hasScheduleId
        ? await buildSeatTicketContextForProduct(
            Array.isArray(body.selected_seats) ? body.selected_seats : [],
            product.id,
            hasScheduleId ? schedule_id : undefined,
          )
        : undefined;

    const organizationId = product.business_unit.organization_id;
    const businessUnitId = product.business_unit_id;
    const dayOfWeek = externalDateToDayOfWeek(at);

    const vouchers = await prisma.voucher.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        voucher_status: 'ACTIVE',
        business_unit_id: businessUnitId,
        valid_from: { lte: at },
        valid_until: { gte: at },
        OR: [
          { voucherApplicabilities: { some: { organization_id: organizationId } } },
          { voucherApplicabilities: { none: {} } },
        ],
      },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        voucher_type: true,
        is_price_card_based: true,
        value_type: true,
        value: true,
        min_transaction_amount: true,
        min_cart_items: true,
        max_discount_amount: true,
        buy_quantity: true,
        bxgy_type: true,
        get_quantity: true,
        valid_from: true,
        valid_until: true,
        time_start: true,
        time_end: true,
        valid_days: true,
        blackout_dates: true,
        max_redemptions: true,
        max_redemptions_per_user: true,
        max_redemptions_per_day: true,
        max_redemptions_per_week: true,
        max_redemptions_per_month: true,
        max_redemptions_per_year: true,
        voucherApplicabilities: {
          where: { organization_id: organizationId },
          select: {
            organization_id: true,
            product_id: true,
            ticket_class_id: true,
            ticket_type_id: true,
            sale_channel_id: true,
            price_card_id: true,
          },
        },
        voucherBankOffers: {
          select: {
            bank_id: true,
            bin_ranges: {
              where: { is_active: true, is_deleted: false },
              select: {
                is_active: true,
                is_deleted: true,
                bin_range: {
                  select: {
                    is_active: true,
                    is_deleted: true,
                    bin_start: true,
                    bin_end: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    console.log('vouchers===>', vouchers);

    const customerEmail =
      typeof body.customer_email === 'string' && body.customer_email.trim() !== ''
        ? body.customer_email.trim()
        : null;
    const customerPhone =
      typeof body.customer_phone === 'string' && body.customer_phone.trim() !== ''
        ? body.customer_phone.trim()
        : null;

    const valid = [] as typeof vouchers;
    for (const v of vouchers) {
      if (!isVoucherTemporallyEligibleAt(v, at, dayOfWeek)) continue;
      console.log('v===>', v.name);
      if (!voucherAppliesToEventProduct(v, organizationId, product.id, seatTicketContext)) continue;
      console.log('voucherAppliesToEventProduct===>', v.name);
      if (v.max_redemptions != null) {
        const used = await countDistinctReservationRedemptionsFromBookingRecords(v.id, product.id);
        if (used >= v.max_redemptions) continue;
      }
      console.log('max_redemptions===>', v.name);

      if (v.max_redemptions_per_user != null && (customerEmail != null || customerPhone != null)) {
        const userWhere: Prisma.booking_recordWhereInput =
          customerEmail != null && customerPhone != null
            ? { OR: [{ customer_email: customerEmail }, { customer_phone: customerPhone }] }
            : customerEmail != null
              ? { customer_email: customerEmail }
              : { customer_phone: customerPhone as string };
        const usedUser = await countDistinctReservationRedemptionsFromBookingRecords(
          v.id,
          product.id,
          userWhere,
        );
        if (usedUser >= v.max_redemptions_per_user) continue;
      }
      console.log('max_redemptions_per_user===>', v.name);
      if (v.max_redemptions_per_day != null) {
        const dayStart = new Date(at);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(at);
        dayEnd.setHours(23, 59, 59, 999);
        const usedDay = await countDistinctReservationRedemptionsFromBookingRecords(
          v.id,
          product.id,
          {
            booking_date: { gte: dayStart, lte: dayEnd },
          },
        );
        if (usedDay >= v.max_redemptions_per_day) continue;
      }
      console.log('max_redemptions_per_day===>', v.name);
      if (v.max_redemptions_per_week != null) {
        const weekStart = new Date(at);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        weekStart.setHours(0, 0, 0, 0);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);
        const usedWeek = await countDistinctReservationRedemptionsFromBookingRecords(
          v.id,
          product.id,
          { booking_date: { gte: weekStart, lte: weekEnd } },
        );
        if (usedWeek >= v.max_redemptions_per_week) continue;
      }
      console.log('max_redemptions_per_week===>', v.name);
      if (v.max_redemptions_per_month != null) {
        const monthStart = new Date(at.getFullYear(), at.getMonth(), 1);
        const monthEnd = new Date(at.getFullYear(), at.getMonth() + 1, 0);
        monthEnd.setHours(23, 59, 59, 999);
        const usedMonth = await countDistinctReservationRedemptionsFromBookingRecords(
          v.id,
          product.id,
          { booking_date: { gte: monthStart, lte: monthEnd } },
        );
        if (usedMonth >= v.max_redemptions_per_month) continue;
      }
      console.log('max_redemptions_per_month===>', v.name);
      if (v.max_redemptions_per_year != null) {
        const yearStart = new Date(at.getFullYear(), 0, 1);
        const yearEnd = new Date(at.getFullYear(), 11, 31);
        yearEnd.setHours(23, 59, 59, 999);
        const usedYear = await countDistinctReservationRedemptionsFromBookingRecords(
          v.id,
          product.id,
          { booking_date: { gte: yearStart, lte: yearEnd } },
        );
        if (usedYear >= v.max_redemptions_per_year) continue;
      }
      console.log('max_redemptions_per_year===>', v.name);
      if (v.voucher_type === 'BANK_OFFER' && hasCardDetails) {
        const bankRows = (v.voucherBankOffers ?? []) as any[];
        const activeBankRows = bankRows.map((offer: any) => ({
          ...offer,
          bin_ranges: (offer.bin_ranges ?? []).filter(
            (br: any) =>
              br.is_active &&
              !br.is_deleted &&
              br.bin_range?.is_active &&
              !br.bin_range?.is_deleted,
          ),
        }));
        const hasBinRanges = activeBankRows.some((o: any) => o.bin_ranges.length > 0);
        if (
          hasBinRanges &&
          !externalCardMatchesBankBins(cardFirst6Trim, cardLast4Trim, activeBankRows)
        ) {
          continue;
        }
      }
      console.log('hasCardDetails===>', v.name);
      valid.push(v);
    }

    console.log('valid===>', valid);

    return {
      product: { id: product.id, name: product.name, slug: product.slug },
      at: at.toISOString(),
      offers: valid.map(v => ({
        id: v.id,
        code: v.code,
        name: v.name,
        description: v.description,
        voucher_type: v.voucher_type,
        is_price_card_based: v.is_price_card_based,
        value_type: v.value_type,
        value: v.value != null ? Number(v.value) : null,
        min_transaction_amount:
          v.min_transaction_amount != null ? Number(v.min_transaction_amount) : null,
        min_cart_items: v.min_cart_items,
        max_discount_amount: v.max_discount_amount != null ? Number(v.max_discount_amount) : null,
        buy_quantity: v.buy_quantity,
        bxgy_type: v.bxgy_type,
        get_quantity: v.get_quantity,
        valid_from: v.valid_from,
        valid_until: v.valid_until,
        time_start: v.time_start,
        time_end: v.time_end,
        valid_days: v.valid_days,
        blackout_dates: v.blackout_dates,
      })),
    };
  }

  async applyOffer(req: ExternalRequest): Promise<any> {
    const { distributor } = req;
    if (!distributor) {
      throw new Error('The distributor is not authenticated');
    }
    const { settings } = distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    const body = req.body as Record<string, unknown>;
    const slug = typeof body['slug'] === 'string' ? body['slug'].trim() : '';
    const voucher_code =
      typeof body['voucher_code'] === 'string' ? body['voucher_code'].trim() : '';
    if (!slug || !voucher_code) {
      throw new AppError('slug and voucher_code are required', 400);
    }

    const reservationIdParsed = parseExternalPositiveIntId(body['reservation_id']);
    const hasReservationId = reservationIdParsed != null;

    const scheduleIdParsed = parseExternalPositiveIntId(body['schedule_id']);
    const selectedSeatsRaw = body['selected_seats'];
    const selected_seats = Array.isArray(selectedSeatsRaw) ? selectedSeatsRaw : [];

    const customer_email =
      typeof body['customer_email'] === 'string' && body['customer_email'].trim() !== ''
        ? body['customer_email'].trim()
        : null;
    const customer_phone =
      typeof body['customer_phone'] === 'string' && body['customer_phone'].trim() !== ''
        ? body['customer_phone'].trim()
        : null;

    const card_first6 = typeof body['card_first6'] === 'string' ? body['card_first6'].trim() : '';
    const card_last4 = typeof body['card_last4'] === 'string' ? body['card_last4'].trim() : '';
    const bank_id = parseExternalPositiveIntId(body['bank_id']);

    const product = await prisma.product.findFirst({
      where: {
        slug,
        is_deleted: false,
        id: { in: allowedProductIds },
        status: { in: [product_status.PUBLISHED, product_status.PRIVATE] },
        product_type: product_type.EVENT,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      include: {
        business_unit: { select: { organization_id: true } },
      },
    });
    if (!product || product.business_unit?.organization_id == null) {
      throw new AppError('Event not found', 404);
    }

    const organizationId = product.business_unit.organization_id;
    const businessUnitId = product.business_unit_id as number;

    const voucherFull = await prisma.voucher.findFirst({
      where: {
        code: voucher_code,
        is_deleted: false,
        is_active: true,
        voucher_status: 'ACTIVE',
        business_unit_id: businessUnitId,
        OR: [
          { voucherApplicabilities: { some: { organization_id: organizationId } } },
          { voucherApplicabilities: { none: {} } },
        ],
      },
      include: {
        voucherApplicabilities: { where: { organization_id: organizationId } },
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
    if (!voucherFull) {
      throw new AppError('Voucher not found or not available for this event', 404);
    }

    if (hasReservationId) {
      const reservation = await prisma.reservation.findFirst({
        where: {
          id: reservationIdParsed!,
          is_deleted: false,
          is_active: true,
        },
        include: {
          reservation_items: { where: { is_deleted: false }, select: { product_id: true } },
        },
      });
      if (!reservation) {
        throw new AppError('Reservation not found', 404);
      }
      for (const item of reservation.reservation_items ?? []) {
        if (Number(item.product_id) !== Number(product.id)) {
          throw new AppError('Reservation does not match this event product', 400);
        }
      }

      let bankIdForBankOfferApply: number | undefined;
      if (voucherFull.voucher_type === 'BANK_OFFER') {
        if (card_first6.length !== 6 || card_last4.length !== 4) {
          throw new AppError(
            'card_first6 (6 digits) and card_last4 (4 digits) are required for bank offers',
            400,
          );
        }
        if (!/^\d{6}$/.test(card_first6) || !/^\d{4}$/.test(card_last4)) {
          throw new AppError('Invalid card_first6 or card_last4', 400);
        }
        const resolved = externalResolveBankIdForBankOfferVoucher({
          voucherBankOffers: voucherFull.voucherBankOffers,
          cardFirst6: card_first6,
          cardLast4: card_last4,
          explicitBankId: bank_id,
        });
        if (resolved == null) {
          throw new AppError(
            'Could not determine bank from card details for this offer. The card may not match any configured BIN range.',
            400,
          );
        }
        bankIdForBankOfferApply = resolved;
      }

      const posUserId = await resolveExternalVoucherApplyUserId(organizationId);
      const posUserRow = await prisma.users.findUnique({
        where: { id: posUserId },
        select: { first_name: true, last_name: true },
      });
      const syntheticUser = buildExternalSyntheticPosUser(
        posUserId,
        organizationId,
        businessUnitId,
        posUserRow?.first_name,
        posUserRow?.last_name,
      );

      try {
        const result = await voucherPromotionService.applyVoucher(
          {
            reservation_id: reservationIdParsed!,
            voucher_id: voucherFull.id,
            card_number:
              voucherFull.voucher_type === 'BANK_OFFER'
                ? `${card_first6}xxxx${card_last4}`
                : undefined,
            bank_id:
              voucherFull.voucher_type === 'BANK_OFFER' ? bankIdForBankOfferApply : undefined,
            card_first6: voucherFull.voucher_type === 'BANK_OFFER' ? card_first6 : undefined,
            card_last4: voucherFull.voucher_type === 'BANK_OFFER' ? card_last4 : undefined,
          },
          syntheticUser,
        );

        const reservationInfo =
          result && typeof result === 'object' && 'reservation_info' in result
            ? (result as { reservation_info?: Record<string, unknown> }).reservation_info
            : undefined;
        const discountDetails =
          result && typeof result === 'object' && 'discount_details' in result
            ? (result as { discount_details?: Record<string, unknown> }).discount_details
            : undefined;
        const resolvedDiscountAmount =
          Number(
            (reservationInfo?.['discount_amount'] as number) ??
              (discountDetails?.['discount_amount'] as number) ??
              0,
          ) || 0;
        const resolvedSubTotal = Number((reservationInfo?.['sub_total'] as number) ?? NaN);
        const resolvedTaxAmount = Number((reservationInfo?.['tax_amount'] as number) ?? NaN);
        const resolvedGrandTotal = Number((reservationInfo?.['grand_total'] as number) ?? NaN);

        const reservationPatch: Prisma.reservationUpdateInput = {
          discount_type: mapVoucherValueTypeToReservationDiscountType(voucherFull.value_type),
          discount_code: voucherFull.code ?? null,
          discount_amount: new Prisma.Decimal(resolvedDiscountAmount),
        };
        if (Number.isFinite(resolvedSubTotal)) {
          reservationPatch.sub_total = new Prisma.Decimal(resolvedSubTotal);
        }
        if (Number.isFinite(resolvedTaxAmount)) {
          reservationPatch.tax_amount = new Prisma.Decimal(resolvedTaxAmount);
        }
        if (Number.isFinite(resolvedGrandTotal)) {
          reservationPatch.grand_total = new Prisma.Decimal(resolvedGrandTotal);
        }

        await prisma.reservation.update({
          where: { id: reservationIdParsed! },
          data: reservationPatch,
        });

        if (!voucherFull.is_price_card_based) {
          return { mode: 'applied', ...result };
        }
        const discounted_price_card = await externalBuildDiscountedPriceCardFromReservationItems({
          reservationId: reservationIdParsed!,
          productId: product.id,
        });
        return {
          mode: 'applied',
          ...result,
          is_price_card_based: true,
          discounted_price_card,
        };
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Offer could not be applied';
        throw new AppError(msg, 400);
      }
    }

    // --- Preview mode (no reservation): synthetic seat pricing ---
    if (scheduleIdParsed == null) {
      throw new AppError(
        'schedule_id is required for offer preview when reservation_id is omitted',
        400,
      );
    }
    if (!selected_seats.length) {
      throw new AppError(
        'selected_seats is required for offer preview when reservation_id is omitted',
        400,
      );
    }

    const at = new Date();
    const dayOfWeek = externalDateToDayOfWeek(at);
    if (!dayOfWeek) {
      throw new AppError('Unable to resolve day of week for voucher preview', 400);
    }

    if (!isVoucherTemporallyEligibleAt(voucherFull, at, dayOfWeek)) {
      throw new AppError('This voucher is not valid at the current date or time', 400);
    }

    const hasCardFirst6 = card_first6.length > 0;
    const hasCardLast4 = card_last4.length > 0;
    if (hasCardFirst6 !== hasCardLast4) {
      throw new AppError(
        'card_first6 and card_last4 must both be provided together for bank-offer BIN checks',
        400,
      );
    }

    if (voucherFull.voucher_type === 'BANK_OFFER') {
      if (!hasCardFirst6 || !hasCardLast4) {
        throw new AppError('card_first6 and card_last4 are required for bank-offer preview', 400);
      }
      if (!/^\d{6}$/.test(card_first6) || !/^\d{4}$/.test(card_last4)) {
        throw new AppError('card_first6 must be 6 digits and card_last4 4 digits', 400);
      }
      const activeBankRows = (voucherFull.voucherBankOffers ?? []).map((offer: any) => ({
        ...offer,
        bin_ranges: (offer.bin_ranges ?? []).filter(
          (br: any) =>
            br.is_active && !br.is_deleted && br.bin_range?.is_active && !br.bin_range?.is_deleted,
        ),
      }));
      const hasBinRanges = activeBankRows.some((o: any) => o.bin_ranges.length > 0);
      if (hasBinRanges && !externalCardMatchesBankBins(card_first6, card_last4, activeBankRows)) {
        throw new AppError('This bank offer is not valid for the provided card details', 400);
      }
      const resolvedBankIdPreview = externalResolveBankIdForBankOfferVoucher({
        voucherBankOffers: voucherFull.voucherBankOffers,
        cardFirst6: card_first6,
        cardLast4: card_last4,
        explicitBankId: bank_id,
      });
      if (resolvedBankIdPreview == null) {
        throw new AppError(
          'Could not determine bank from card details for this offer. The card may not match any configured BIN range.',
          400,
        );
      }
      const previewUser = buildExternalSyntheticPosUser(
        await resolveExternalVoucherApplyUserId(organizationId),
        organizationId,
        businessUnitId,
        null,
        null,
      );
      const grouped = await voucherPromotionService.getOffersByBankAndCard(
        { bank_id: resolvedBankIdPreview, card_first6, card_last4 },
        previewUser,
      );
      const eligibleBank = [...grouped.bank_offers, ...grouped.other_offers].some(
        o => o.voucher_id === voucherFull.id,
      );
      if (!eligibleBank) {
        throw new AppError('This bank offer is not valid for the selected bank and card', 400);
      }
    }

    await externalPreviewOffersLogRedemptionLimits({
      voucherId: voucherFull.id,
      max_redemptions: voucherFull.max_redemptions,
      max_redemptions_per_user: voucherFull.max_redemptions_per_user,
      max_redemptions_per_day: voucherFull.max_redemptions_per_day,
      max_redemptions_per_week: voucherFull.max_redemptions_per_week,
      max_redemptions_per_month: voucherFull.max_redemptions_per_month,
      max_redemptions_per_year: voucherFull.max_redemptions_per_year,
      at,
      customerEmail: customer_email,
      customerPhone: customer_phone,
    });

    let schedule: {
      id: number;
      sale_channel_id: number | null;
      price_card_id: number;
      price_on_class: boolean;
    };
    let priceByClass: Map<
      string,
      {
        price: number;
        ticket_type_id: number | null;
        natural_unit_price: number;
        ticket_class_id: number;
      }
    >;
    try {
      const built = await externalBuildPreviewPriceByClassMapForApplyOffer({
        voucher: voucherFull,
        organizationId,
        productId: product.id,
        scheduleId: scheduleIdParsed!,
        selected_seats,
      });
      schedule = built.schedule;
      priceByClass = built.priceByClass;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not resolve preview pricing';
      throw new AppError(msg, 400);
    }

    const seatLines: any[] = [];
    const priceOnClass = schedule.price_on_class !== false;
    for (let i = 0; i < selected_seats.length; i++) {
      const seat = selected_seats[i];
      const classId = externalExtractSeatClassIdFromSeatPayload(seat, product.id)!;
      const ticketTypeId = externalExtractSeatTicketTypeIdFromSeatPayload(seat, product.id);
      const mapKey = externalSeatPriceMapKey(priceOnClass, classId, ticketTypeId);
      const row = priceByClass.get(mapKey)!;
      const base = row.price;
      seatLines.push({
        _seatIndex: i,
        quantity: 1,
        unit_price: base,
        total_price: base,
        _natural_unit_price: row.natural_unit_price,
        addon_amount: 0,
        product_id: product.id,
        ticket_class_id: classId,
        ticket_type_id: row.ticket_type_id,
        schedule: {
          sale_channel_id: schedule.sale_channel_id,
          price_card_id: schedule.price_card_id,
          date: null,
          days_of_week: null,
        },
      });
    }

    const seatTicketContext = await buildSeatTicketContextForProduct(
      selected_seats,
      product.id,
      scheduleIdParsed,
    );
    if (!voucherAppliesToEventProduct(voucherFull, organizationId, product.id, seatTicketContext)) {
      throw new AppError('This voucher is not applicable for the selected seats / schedule', 400);
    }

    const subTotalPreview = seatLines.reduce(
      (s, l) => s + Number(l.total_price ?? l.unit_price ?? 0),
      0,
    );
    const subTotalNaturalPreview = seatLines.reduce(
      (s, l) => s + Number(l._natural_unit_price ?? l.unit_price ?? 0),
      0,
    );

    const ticketTypeIdsForValidate = [
      ...new Set(
        seatLines
          .map(l => l.ticket_type_id)
          .filter((t): t is number => t != null && Number.isFinite(Number(t)) && Number(t) > 0),
      ),
    ];

    try {
      await voucherPromotionService.validateVoucherAgainstSyntheticCart({
        voucher: voucherFull,
        reservationDate: at,
        dayOfWeek,
        dayOfWeekString: String(dayOfWeek),
        productIds: [product.id],
        ticketClassIds: [...new Set(seatLines.map(l => l.ticket_class_id))],
        ticketTypeIds: ticketTypeIdsForValidate,
        organizationId,
        reservationItems: seatLines,
        reservationSubTotal: subTotalPreview,
        reservationId: undefined,
        customerEmail: null,
        customerPhone: null,
        prismaClient: undefined,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Voucher validation failed';
      throw new AppError(msg, 400);
    }

    const isPcBased = Boolean(voucherFull.is_price_card_based);
    const discountTotal = isPcBased
      ? externalRoundMoneyPreview(Math.max(0, subTotalNaturalPreview - subTotalPreview))
      : voucherPromotionService.computeDiscountOnSyntheticLines(
          voucherFull,
          seatLines,
          organizationId,
        );

    const perSeatDiscount = isPcBased
      ? new Map<number, number>()
      : allocateExternalPreviewDiscountToSeatIndices({
          voucher: voucherFull,
          seatLines,
          organizationId,
          discountTotal,
        });

    const enrichedSeats = selected_seats.map((seat, i) => {
      const line = seatLines[i];
      const original = Number(
        isPcBased ? (line?._natural_unit_price ?? line?.unit_price ?? 0) : (line?.unit_price ?? 0),
      );
      const disc = isPcBased
        ? externalRoundMoneyPreview(Math.max(0, original - Number(line?.unit_price ?? 0)))
        : (perSeatDiscount.get(i) ?? 0);
      const after = isPcBased
        ? externalRoundMoneyPreview(Number(line?.unit_price ?? 0))
        : externalRoundMoneyPreview(Math.max(0, original - disc));
      return {
        ...(typeof seat === 'object' && seat !== null ? (seat as Record<string, unknown>) : {}),
        screen_seat_type_id:
          line?.ticket_class_id ?? externalExtractSeatClassIdFromSeatPayload(seat, product.id),
        original_price: original,
        discount_allocated: disc,
        discounted_price: after,
      };
    });

    const grandAfter = externalRoundMoneyPreview(
      enrichedSeats.reduce(
        (s, r: { discounted_price?: number }) => s + Number(r.discounted_price ?? 0),
        0,
      ),
    );

    const previewBase = {
      mode: 'preview' as const,
      product: { id: product.id, name: product.name, slug: product.slug },
      schedule_id: scheduleIdParsed,
      voucher: {
        id: voucherFull.id,
        code: voucherFull.code,
        name: voucherFull.name,
        voucher_type: voucherFull.voucher_type,
        is_price_card_based: voucherFull.is_price_card_based,
      },
      summary: {
        sub_total: externalRoundMoneyPreview(isPcBased ? subTotalNaturalPreview : subTotalPreview),
        discount_amount: externalRoundMoneyPreview(discountTotal),
        grand_total: grandAfter,
      },
      selected_seats: enrichedSeats,
    };

    if (!isPcBased) {
      return previewBase;
    }

    const classIdToPrice = new Map<number, number>();
    for (const [, row] of priceByClass) {
      const cid = row.ticket_class_id;
      const p = Number(row.price);
      const prev = classIdToPrice.get(cid);
      if (prev == null || p < prev) classIdToPrice.set(cid, p);
    }
    const discounted_price_card = await externalBuildDiscountedPriceCardFromClassPrices({
      classIdToPrice,
    });

    return {
      ...previewBase,
      is_price_card_based: true,
      discounted_price_card,
    };
  }

  /**
   * Same body as `applyOffer`, read-only: re-run rules as the user adds email, phone, or bank/card data so the
   * client can detect conflicts (e.g. another voucher already applied, or limits/BIN failures) before POST apply-offer.
   */
  async validateApplyOffer(req: ExternalRequest): Promise<ExternalValidateApplyOfferResponse> {
    const { distributor } = req;
    if (!distributor) {
      throw new Error('The distributor is not authenticated');
    }
    const { settings } = distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    const body = req.body as Record<string, unknown>;
    const slug = typeof body['slug'] === 'string' ? body['slug'].trim() : '';
    const voucher_code =
      typeof body['voucher_code'] === 'string' ? body['voucher_code'].trim() : '';
    if (!slug || !voucher_code) {
      return {
        valid: false,
        mode: 'preview',
        issues: ['slug and voucher_code are required'],
        code: 'MISSING_FIELDS',
      };
    }

    const reservationIdParsed = parseExternalPositiveIntId(body['reservation_id']);
    const hasReservationId = reservationIdParsed != null;
    const scheduleIdParsed = parseExternalPositiveIntId(body['schedule_id']);
    const selectedSeatsRaw = body['selected_seats'];
    const selected_seats = Array.isArray(selectedSeatsRaw) ? selectedSeatsRaw : [];

    const customer_email =
      typeof body['customer_email'] === 'string' && body['customer_email'].trim() !== ''
        ? body['customer_email'].trim()
        : null;
    const customer_phone =
      typeof body['customer_phone'] === 'string' && body['customer_phone'].trim() !== ''
        ? body['customer_phone'].trim()
        : null;

    const card_first6 = typeof body['card_first6'] === 'string' ? body['card_first6'].trim() : '';
    const card_last4 = typeof body['card_last4'] === 'string' ? body['card_last4'].trim() : '';
    const bank_id = parseExternalPositiveIntId(body['bank_id']);

    const product = await prisma.product.findFirst({
      where: {
        slug,
        is_deleted: false,
        id: { in: allowedProductIds },
        status: { in: [product_status.PUBLISHED, product_status.PRIVATE] },
        product_type: product_type.EVENT,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      include: {
        business_unit: { select: { organization_id: true } },
      },
    });
    if (!product || product.business_unit?.organization_id == null) {
      return {
        valid: false,
        mode: hasReservationId ? 'reservation_no_voucher' : 'preview',
        issues: ['Event not found'],
        code: 'EVENT_NOT_FOUND',
      };
    }

    const organizationId = product.business_unit.organization_id;
    const businessUnitId = product.business_unit_id as number;

    const voucherFull = await prisma.voucher.findFirst({
      where: {
        code: voucher_code,
        is_deleted: false,
        is_active: true,
        voucher_status: 'ACTIVE',
        business_unit_id: businessUnitId,
        OR: [
          { voucherApplicabilities: { some: { organization_id: organizationId } } },
          { voucherApplicabilities: { none: {} } },
        ],
      },
      include: {
        voucherApplicabilities: { where: { organization_id: organizationId } },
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
    if (!voucherFull) {
      return {
        valid: false,
        mode: hasReservationId ? 'reservation_no_voucher' : 'preview',
        issues: ['Voucher not found or not available for this event'],
        code: 'VOUCHER_NOT_FOUND',
        product: { id: product.id, name: product.name, slug: product.slug },
      };
    }

    if (hasReservationId) {
      const reservation = await prisma.reservation.findFirst({
        where: {
          id: reservationIdParsed!,
          is_deleted: false,
          is_active: true,
        },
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
              course_session_count: true,
              private_session_slots: true,
              private_session_config_id: true,
              schedule: {
                select: {
                  date: true,
                  days_of_week: true,
                  sale_channel_id: true,
                  price_card_id: true,
                },
              },
              product: { select: { id: true, business_unit_id: true } },
              ticket_class: { select: { id: true } },
              ticket_type: { select: { id: true } },
            },
          },
        },
      });
      if (!reservation) {
        return {
          valid: false,
          mode: 'reservation_no_voucher',
          issues: ['Reservation not found'],
          code: 'RESERVATION_NOT_FOUND',
          product: { id: product.id, name: product.name, slug: product.slug },
        };
      }
      for (const item of reservation.reservation_items ?? []) {
        if (Number(item.product_id) !== Number(product.id)) {
          return {
            valid: false,
            mode: 'reservation_no_voucher',
            issues: ['Reservation does not match this event product'],
            code: 'PRODUCT_MISMATCH',
            product: { id: product.id, name: product.name, slug: product.slug },
          };
        }
      }

      const appliedOffer = await prisma.offers_log.findFirst({
        where: {
          reservation_id: reservationIdParsed!,
          booking_status: { in: ['LOCKED', 'APPLIED', 'COMPLETED'] },
          is_deleted: false,
        },
        include: {
          voucher: { select: { id: true, code: true, name: true } },
        },
      });

      if (appliedOffer && Number(appliedOffer.voucher_id) !== Number(voucherFull.id)) {
        const v = appliedOffer.voucher as { id: number; code: string; name: string } | null;
        return {
          valid: false,
          mode: 'reservation_voucher_applied',
          requires_remove_voucher: true,
          code: 'DIFFERENT_VOUCHER_APPLIED',
          issues: [
            'Another voucher is already applied to this reservation. Remove it before applying a different offer.',
          ],
          applied_voucher: v
            ? { id: v.id, code: v.code, name: v.name }
            : {
                id: appliedOffer.voucher_id,
                code: String((appliedOffer as any).offer_code ?? ''),
                name: String((appliedOffer as any).offer_name ?? ''),
              },
          product: { id: product.id, name: product.name, slug: product.slug },
          voucher: {
            id: voucherFull.id,
            code: voucherFull.code,
            name: voucherFull.name,
            voucher_type: voucherFull.voucher_type,
            is_price_card_based: voucherFull.is_price_card_based,
          },
        };
      }

      if (voucherFull.voucher_type === 'BANK_OFFER') {
        if (card_first6.length !== 6 || card_last4.length !== 4) {
          return {
            valid: false,
            mode: appliedOffer ? 'reservation_voucher_applied' : 'reservation_no_voucher',
            issues: [
              'card_first6 (6 digits) and card_last4 (4 digits) are required for bank offers',
            ],
            code: 'BANK_OFFER_INCOMPLETE',
            product: { id: product.id, name: product.name, slug: product.slug },
            voucher: {
              id: voucherFull.id,
              code: voucherFull.code,
              name: voucherFull.name,
            },
            applied_voucher: appliedOffer
              ? {
                  id: (appliedOffer.voucher as any)?.id ?? appliedOffer.voucher_id,
                  code: String((appliedOffer as any).voucher?.code ?? appliedOffer.offer_code),
                  name: String((appliedOffer as any).voucher?.name ?? appliedOffer.offer_name),
                }
              : null,
          };
        }
        if (!/^\d{6}$/.test(card_first6) || !/^\d{4}$/.test(card_last4)) {
          return {
            valid: false,
            mode: appliedOffer ? 'reservation_voucher_applied' : 'reservation_no_voucher',
            issues: ['Invalid card_first6 or card_last4'],
            code: 'INVALID_CARD',
            product: { id: product.id, name: product.name, slug: product.slug },
            voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
          };
        }
        const activeBankRows = (voucherFull.voucherBankOffers ?? []).map((offer: any) => ({
          ...offer,
          bin_ranges: (offer.bin_ranges ?? []).filter(
            (br: any) =>
              br.is_active &&
              !br.is_deleted &&
              br.bin_range?.is_active &&
              !br.bin_range?.is_deleted,
          ),
        }));
        const hasBinRanges = activeBankRows.some((o: any) => o.bin_ranges.length > 0);
        if (hasBinRanges && !externalCardMatchesBankBins(card_first6, card_last4, activeBankRows)) {
          return {
            valid: false,
            mode: appliedOffer ? 'reservation_voucher_applied' : 'reservation_no_voucher',
            issues: ['This bank offer is not valid for the provided card details'],
            code: 'BIN_MISMATCH',
            product: { id: product.id, name: product.name, slug: product.slug },
            voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
          };
        }
        const resolvedBankValidateRes = externalResolveBankIdForBankOfferVoucher({
          voucherBankOffers: voucherFull.voucherBankOffers,
          cardFirst6: card_first6,
          cardLast4: card_last4,
          explicitBankId: bank_id,
        });
        if (resolvedBankValidateRes == null) {
          return {
            valid: false,
            mode: appliedOffer ? 'reservation_voucher_applied' : 'reservation_no_voucher',
            issues: [
              'Could not determine bank from card details for this offer. The card may not match any configured BIN range.',
            ],
            code: 'BANK_NOT_RESOLVED',
            product: { id: product.id, name: product.name, slug: product.slug },
            voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
          };
        }
        const previewUser = buildExternalSyntheticPosUser(
          await resolveExternalVoucherApplyUserId(organizationId),
          organizationId,
          businessUnitId,
          null,
          null,
        );
        const grouped = await voucherPromotionService.getOffersByBankAndCard(
          { bank_id: resolvedBankValidateRes, card_first6, card_last4 },
          previewUser,
        );
        const eligibleBank = [...grouped.bank_offers, ...grouped.other_offers].some(
          o => o.voucher_id === voucherFull.id,
        );
        if (!eligibleBank) {
          return {
            valid: false,
            mode: appliedOffer ? 'reservation_voucher_applied' : 'reservation_no_voucher',
            issues: ['This bank offer is not valid for the selected bank and card'],
            code: 'BANK_OFFER_NOT_ELIGIBLE',
            product: { id: product.id, name: product.name, slug: product.slug },
            voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
          };
        }
      }

      const reservationDate = reservation.created_at;
      if (!reservationDate) {
        return {
          valid: false,
          mode: 'reservation_no_voucher',
          issues: ['Reservation has no created_at'],
          code: 'INVALID_RESERVATION',
        };
      }
      const dayOfWeek = externalDateToDayOfWeek(reservationDate);
      if (!dayOfWeek) {
        return {
          valid: false,
          mode: 'reservation_no_voucher',
          issues: ['Unable to resolve day of week for reservation'],
          code: 'INVALID_DAY',
        };
      }

      const merged = externalMergeCustomerForVoucherValidate({
        bodyEmail: customer_email,
        bodyPhone: customer_phone,
        reservationEmail: reservation.email,
        reservationPhone: reservation.phone,
      });

      const items = reservation.reservation_items ?? [];
      const productIds = [...new Set(items.map(i => i.product_id))];
      const ticketClassIds = [...new Set(items.map(i => i.ticket_class_id))];
      const ticketTypeIds = [...new Set(items.map(i => i.ticket_type_id))];
      const subTotal = Number(reservation.sub_total);

      try {
        await voucherPromotionService.validateVoucherAgainstSyntheticCart({
          voucher: voucherFull,
          reservationDate,
          dayOfWeek,
          dayOfWeekString: String(dayOfWeek),
          productIds,
          ticketClassIds,
          ticketTypeIds,
          organizationId,
          reservationItems: items as any[],
          reservationSubTotal: subTotal,
          reservationId: reservation.id,
          customerEmail: merged.customerEmail,
          customerPhone: merged.customerPhone,
          prismaClient: prisma,
        });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Voucher validation failed';
        return {
          valid: false,
          mode: appliedOffer ? 'reservation_voucher_applied' : 'reservation_no_voucher',
          issues: [msg],
          code: 'VOUCHER_RULES_FAILED',
          product: { id: product.id, name: product.name, slug: product.slug },
          voucher: {
            id: voucherFull.id,
            code: voucherFull.code,
            name: voucherFull.name,
            voucher_type: voucherFull.voucher_type,
            is_price_card_based: voucherFull.is_price_card_based,
          },
          applied_voucher: appliedOffer
            ? {
                id: (appliedOffer.voucher as any)?.id ?? appliedOffer.voucher_id,
                code: String((appliedOffer as any).voucher?.code ?? appliedOffer.offer_code),
                name: String((appliedOffer as any).voucher?.name ?? appliedOffer.offer_name),
              }
            : null,
        };
      }

      const appliedVoucherPayload = appliedOffer
        ? {
            id: (appliedOffer.voucher as any)?.id ?? appliedOffer.voucher_id,
            code: String((appliedOffer as any).voucher?.code ?? appliedOffer.offer_code),
            name: String((appliedOffer as any).voucher?.name ?? appliedOffer.offer_name),
          }
        : null;

      return {
        valid: true,
        mode: appliedOffer ? 'reservation_voucher_applied' : 'reservation_no_voucher',
        product: { id: product.id, name: product.name, slug: product.slug },
        voucher: {
          id: voucherFull.id,
          code: voucherFull.code,
          name: voucherFull.name,
          voucher_type: voucherFull.voucher_type,
          is_price_card_based: voucherFull.is_price_card_based,
        },
        applied_voucher: appliedVoucherPayload,
        requires_remove_voucher: false,
      };
    }

    if (scheduleIdParsed == null) {
      return {
        valid: false,
        mode: 'preview',
        issues: ['schedule_id is required for offer preview when reservation_id is omitted'],
        code: 'MISSING_SCHEDULE',
        product: { id: product.id, name: product.name, slug: product.slug },
        voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
      };
    }
    if (!selected_seats.length) {
      return {
        valid: false,
        mode: 'preview',
        issues: ['selected_seats is required for offer preview when reservation_id is omitted'],
        code: 'MISSING_SEATS',
        product: { id: product.id, name: product.name, slug: product.slug },
        voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
      };
    }

    const at = new Date();
    const dayOfWeek = externalDateToDayOfWeek(at);
    if (!dayOfWeek) {
      return {
        valid: false,
        mode: 'preview',
        issues: ['Unable to resolve day of week for voucher preview'],
        code: 'INVALID_DAY',
        product: { id: product.id, name: product.name, slug: product.slug },
        voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
      };
    }

    if (!isVoucherTemporallyEligibleAt(voucherFull, at, dayOfWeek)) {
      return {
        valid: false,
        mode: 'preview',
        issues: ['This voucher is not valid at the current date or time'],
        code: 'TEMPORAL_INVALID',
        product: { id: product.id, name: product.name, slug: product.slug },
        voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
      };
    }

    const hasCardFirst6 = card_first6.length > 0;
    const hasCardLast4 = card_last4.length > 0;
    if (hasCardFirst6 !== hasCardLast4) {
      return {
        valid: false,
        mode: 'preview',
        issues: ['card_first6 and card_last4 must both be provided together or both omitted'],
        code: 'CARD_INCOMPLETE',
        product: { id: product.id, name: product.name, slug: product.slug },
        voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
      };
    }

    if (voucherFull.voucher_type === 'BANK_OFFER') {
      if (!hasCardFirst6 || !hasCardLast4) {
        return {
          valid: false,
          mode: 'preview',
          issues: ['card_first6 and card_last4 are required for bank-offer preview'],
          code: 'MISSING_CARD',
          product: { id: product.id, name: product.name, slug: product.slug },
          voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
        };
      }
      if (!/^\d{6}$/.test(card_first6) || !/^\d{4}$/.test(card_last4)) {
        return {
          valid: false,
          mode: 'preview',
          issues: ['card_first6 must be 6 digits and card_last4 4 digits'],
          code: 'INVALID_CARD',
          product: { id: product.id, name: product.name, slug: product.slug },
          voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
        };
      }
      const activeBankRows = (voucherFull.voucherBankOffers ?? []).map((offer: any) => ({
        ...offer,
        bin_ranges: (offer.bin_ranges ?? []).filter(
          (br: any) =>
            br.is_active && !br.is_deleted && br.bin_range?.is_active && !br.bin_range?.is_deleted,
        ),
      }));
      const hasBinRanges = activeBankRows.some((o: any) => o.bin_ranges.length > 0);
      if (hasBinRanges && !externalCardMatchesBankBins(card_first6, card_last4, activeBankRows)) {
        return {
          valid: false,
          mode: 'preview',
          issues: ['This bank offer is not valid for the provided card details'],
          code: 'BIN_MISMATCH',
          product: { id: product.id, name: product.name, slug: product.slug },
          voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
        };
      }
      const resolvedBankValidatePreview = externalResolveBankIdForBankOfferVoucher({
        voucherBankOffers: voucherFull.voucherBankOffers,
        cardFirst6: card_first6,
        cardLast4: card_last4,
        explicitBankId: bank_id,
      });
      if (resolvedBankValidatePreview == null) {
        return {
          valid: false,
          mode: 'preview',
          issues: [
            'Could not determine bank from card details for this offer. The card may not match any configured BIN range.',
          ],
          code: 'BANK_NOT_RESOLVED',
          product: { id: product.id, name: product.name, slug: product.slug },
          voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
        };
      }
      const previewUser = buildExternalSyntheticPosUser(
        await resolveExternalVoucherApplyUserId(organizationId),
        organizationId,
        businessUnitId,
        null,
        null,
      );
      const grouped = await voucherPromotionService.getOffersByBankAndCard(
        { bank_id: resolvedBankValidatePreview, card_first6, card_last4 },
        previewUser,
      );
      const eligibleBank = [...grouped.bank_offers, ...grouped.other_offers].some(
        o => o.voucher_id === voucherFull.id,
      );
      if (!eligibleBank) {
        return {
          valid: false,
          mode: 'preview',
          issues: ['This bank offer is not valid for the selected bank and card'],
          code: 'BANK_OFFER_NOT_ELIGIBLE',
          product: { id: product.id, name: product.name, slug: product.slug },
          voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
        };
      }
    }

    try {
      await externalPreviewOffersLogRedemptionLimits({
        voucherId: voucherFull.id,
        max_redemptions: voucherFull.max_redemptions,
        max_redemptions_per_user: voucherFull.max_redemptions_per_user,
        max_redemptions_per_day: voucherFull.max_redemptions_per_day,
        max_redemptions_per_week: voucherFull.max_redemptions_per_week,
        max_redemptions_per_month: voucherFull.max_redemptions_per_month,
        max_redemptions_per_year: voucherFull.max_redemptions_per_year,
        at,
        customerEmail: customer_email,
        customerPhone: customer_phone,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Redemption limit check failed';
      return {
        valid: false,
        mode: 'preview',
        issues: [msg],
        code: 'REDEMPTION_LIMIT',
        product: { id: product.id, name: product.name, slug: product.slug },
        voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
      };
    }

    let schedule: {
      id: number;
      sale_channel_id: number | null;
      price_card_id: number;
      price_on_class: boolean;
    };
    let priceByClass: Map<
      string,
      {
        price: number;
        ticket_type_id: number | null;
        natural_unit_price: number;
        ticket_class_id: number;
      }
    >;
    try {
      const built = await externalBuildPreviewPriceByClassMapForApplyOffer({
        voucher: voucherFull,
        organizationId,
        productId: product.id,
        scheduleId: scheduleIdParsed!,
        selected_seats,
      });
      schedule = built.schedule;
      priceByClass = built.priceByClass;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not load schedule pricing';
      return {
        valid: false,
        mode: 'preview',
        issues: [msg],
        code: 'PRICING_ERROR',
        product: { id: product.id, name: product.name, slug: product.slug },
        voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
      };
    }

    const seatLines: any[] = [];
    const priceOnClassValidate = schedule.price_on_class !== false;
    for (let i = 0; i < selected_seats.length; i++) {
      const seat = selected_seats[i];
      const classId = externalExtractSeatClassIdFromSeatPayload(seat, product.id)!;
      const ticketTypeId = externalExtractSeatTicketTypeIdFromSeatPayload(seat, product.id);
      const mapKey = externalSeatPriceMapKey(priceOnClassValidate, classId, ticketTypeId);
      const row = priceByClass.get(mapKey)!;
      const base = row.price;
      seatLines.push({
        _seatIndex: i,
        quantity: 1,
        unit_price: base,
        total_price: base,
        _natural_unit_price: row.natural_unit_price,
        addon_amount: 0,
        product_id: product.id,
        ticket_class_id: classId,
        ticket_type_id: row.ticket_type_id,
        schedule: {
          sale_channel_id: schedule.sale_channel_id,
          price_card_id: schedule.price_card_id,
          date: null,
          days_of_week: null,
        },
      });
    }

    const seatTicketContext = await buildSeatTicketContextForProduct(
      selected_seats,
      product.id,
      scheduleIdParsed,
    );
    if (!voucherAppliesToEventProduct(voucherFull, organizationId, product.id, seatTicketContext)) {
      return {
        valid: false,
        mode: 'preview',
        issues: ['This voucher is not applicable for the selected seats / schedule'],
        code: 'NOT_APPLICABLE',
        product: { id: product.id, name: product.name, slug: product.slug },
        voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
      };
    }

    const subTotalPreview = seatLines.reduce(
      (s, l) => s + Number(l.total_price ?? l.unit_price ?? 0),
      0,
    );
    const subTotalNaturalPreview = seatLines.reduce(
      (s, l) => s + Number(l._natural_unit_price ?? l.unit_price ?? 0),
      0,
    );

    const ticketTypeIdsForValidate = [
      ...new Set(
        seatLines
          .map(l => l.ticket_type_id)
          .filter((t): t is number => t != null && Number.isFinite(Number(t)) && Number(t) > 0),
      ),
    ];

    const previewCustomer = externalMergeCustomerForVoucherValidate({
      bodyEmail: customer_email,
      bodyPhone: customer_phone,
      reservationEmail: null,
      reservationPhone: null,
    });

    try {
      await voucherPromotionService.validateVoucherAgainstSyntheticCart({
        voucher: voucherFull,
        reservationDate: at,
        dayOfWeek,
        dayOfWeekString: String(dayOfWeek),
        productIds: [product.id],
        ticketClassIds: [...new Set(seatLines.map(l => l.ticket_class_id))],
        ticketTypeIds: ticketTypeIdsForValidate,
        organizationId,
        reservationItems: seatLines,
        reservationSubTotal: subTotalPreview,
        reservationId: undefined,
        customerEmail: previewCustomer.customerEmail,
        customerPhone: previewCustomer.customerPhone,
        prismaClient: undefined,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Voucher validation failed';
      return {
        valid: false,
        mode: 'preview',
        issues: [msg],
        code: 'VOUCHER_RULES_FAILED',
        product: { id: product.id, name: product.name, slug: product.slug },
        voucher: { id: voucherFull.id, code: voucherFull.code, name: voucherFull.name },
      };
    }

    const isPcBasedVal = Boolean(voucherFull.is_price_card_based);
    const discountTotal = isPcBasedVal
      ? externalRoundMoneyPreview(Math.max(0, subTotalNaturalPreview - subTotalPreview))
      : voucherPromotionService.computeDiscountOnSyntheticLines(
          voucherFull,
          seatLines,
          organizationId,
        );

    const perSeatDiscountVal = isPcBasedVal
      ? new Map<number, number>()
      : allocateExternalPreviewDiscountToSeatIndices({
          voucher: voucherFull,
          seatLines,
          organizationId,
          discountTotal,
        });

    const enrichedSeats: ExternalApplyOfferPreviewSeat[] = selected_seats.map((seat, i) => {
      const line = seatLines[i];
      const original = Number(
        isPcBasedVal
          ? (line?._natural_unit_price ?? line?.unit_price ?? 0)
          : (line?.unit_price ?? 0),
      );
      const disc = isPcBasedVal
        ? externalRoundMoneyPreview(Math.max(0, original - Number(line?.unit_price ?? 0)))
        : (perSeatDiscountVal.get(i) ?? 0);
      const after = isPcBasedVal
        ? externalRoundMoneyPreview(Number(line?.unit_price ?? 0))
        : externalRoundMoneyPreview(Math.max(0, original - disc));
      return {
        ...(typeof seat === 'object' && seat !== null ? (seat as Record<string, unknown>) : {}),
        screen_seat_type_id:
          line?.ticket_class_id ?? externalExtractSeatClassIdFromSeatPayload(seat, product.id),
        original_price: original,
        discount_allocated: disc,
        discounted_price: after,
      };
    });

    const grandAfter = externalRoundMoneyPreview(
      enrichedSeats.reduce((s, r) => s + Number(r.discounted_price ?? 0), 0),
    );

    return {
      valid: true,
      mode: 'preview',
      product: { id: product.id, name: product.name, slug: product.slug },
      schedule_id: scheduleIdParsed,
      voucher: {
        id: voucherFull.id,
        code: voucherFull.code,
        name: voucherFull.name,
        voucher_type: voucherFull.voucher_type,
        is_price_card_based: voucherFull.is_price_card_based,
      },
      preview: {
        summary: {
          sub_total: externalRoundMoneyPreview(
            isPcBasedVal ? subTotalNaturalPreview : subTotalPreview,
          ),
          discount_amount: externalRoundMoneyPreview(discountTotal),
          grand_total: grandAfter,
        },
        selected_seats: enrichedSeats,
      },
    };
  }

  /**
   * Remove applied voucher on a real reservation (`VoucherPromotionService.removeVoucher`), or preview
   * natural seat prices (first `price_card_ticket_types` row per class) as after a remove when there is no cart.
   */
  async removeVoucher(req: ExternalRequest): Promise<any> {
    const { distributor } = req;
    if (!distributor) {
      throw new Error('The distributor is not authenticated');
    }
    const { settings } = distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    const body = req.body as Record<string, unknown>;
    const slug = typeof body['slug'] === 'string' ? body['slug'].trim() : '';
    const voucher_code =
      typeof body['voucher_code'] === 'string' ? body['voucher_code'].trim() : '';
    if (!slug || !voucher_code) {
      throw new AppError('slug and voucher_code are required', 400);
    }

    const reservationIdParsed = parseExternalPositiveIntId(body['reservation_id']);
    const hasReservationId = reservationIdParsed != null;
    const scheduleIdParsed = parseExternalPositiveIntId(body['schedule_id']);
    const selectedSeatsRaw = body['selected_seats'];
    const selected_seats = Array.isArray(selectedSeatsRaw) ? selectedSeatsRaw : [];

    const product = await prisma.product.findFirst({
      where: {
        slug,
        is_deleted: false,
        id: { in: allowedProductIds },
        status: { in: [product_status.PUBLISHED, product_status.PRIVATE] },
        product_type: product_type.EVENT,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      include: {
        business_unit: { select: { organization_id: true } },
      },
    });
    if (!product || product.business_unit?.organization_id == null) {
      throw new AppError('Event not found', 404);
    }

    const organizationId = product.business_unit.organization_id;
    const businessUnitId = product.business_unit_id as number;

    const voucherRow = await prisma.voucher.findFirst({
      where: {
        code: voucher_code,
        is_deleted: false,
        is_active: true,
        voucher_status: 'ACTIVE',
        business_unit_id: businessUnitId,
        OR: [
          { voucherApplicabilities: { some: { organization_id: organizationId } } },
          { voucherApplicabilities: { none: {} } },
        ],
      },
      select: { id: true, code: true, name: true },
    });
    if (!voucherRow) {
      throw new AppError('Voucher not found or not available for this event', 404);
    }

    if (hasReservationId) {
      const reservation = await prisma.reservation.findFirst({
        where: {
          id: reservationIdParsed!,
          is_deleted: false,
          is_active: true,
        },
        include: {
          reservation_items: { where: { is_deleted: false }, select: { product_id: true } },
        },
      });
      if (!reservation) {
        throw new AppError('Reservation not found', 404);
      }
      for (const item of reservation.reservation_items ?? []) {
        if (Number(item.product_id) !== Number(product.id)) {
          throw new AppError('Reservation does not match this event product', 400);
        }
      }

      const appliedOffer = await prisma.offers_log.findFirst({
        where: {
          reservation_id: reservationIdParsed!,
          booking_status: { in: ['LOCKED', 'APPLIED', 'COMPLETED'] },
          is_deleted: false,
        },
        select: { voucher_id: true },
      });
      if (!appliedOffer) {
        throw new AppError('No voucher is currently applied to this reservation', 400);
      }
      if (Number(appliedOffer.voucher_id) !== Number(voucherRow.id)) {
        throw new AppError(
          'voucher_code does not match the voucher applied on this reservation',
          400,
        );
      }

      const posUserId = await resolveExternalVoucherApplyUserId(organizationId);
      const posUserRow = await prisma.users.findUnique({
        where: { id: posUserId },
        select: { first_name: true, last_name: true },
      });
      const syntheticUser = buildExternalSyntheticPosUser(
        posUserId,
        organizationId,
        businessUnitId,
        posUserRow?.first_name,
        posUserRow?.last_name,
      );

      try {
        const result = await voucherPromotionService.removeVoucher(
          { reservation_id: reservationIdParsed! },
          syntheticUser,
        );
        return { mode: 'removed', ...result };
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Voucher could not be removed';
        throw new AppError(msg, 400);
      }
    }

    if (scheduleIdParsed == null) {
      throw new AppError(
        'schedule_id is required for remove preview when reservation_id is omitted',
        400,
      );
    }
    if (!selected_seats.length) {
      throw new AppError(
        'selected_seats is required for remove preview when reservation_id is omitted',
        400,
      );
    }

    const { schedule, priceByClass } = await externalLoadSchedulePriceByClassMap({
      productId: product.id,
      scheduleId: scheduleIdParsed!,
      selected_seats,
    });

    const priceOnClassRemove = schedule.price_on_class !== false;
    const enrichedSeats = selected_seats.map(seat => {
      const classId = externalExtractSeatClassIdFromSeatPayload(seat, product.id)!;
      const ticketTypeId = externalExtractSeatTicketTypeIdFromSeatPayload(seat, product.id);
      const mapKey = externalSeatPriceMapKey(priceOnClassRemove, classId, ticketTypeId);
      const row = priceByClass.get(mapKey)!;
      const actual = externalRoundMoneyPreview(row.price);
      return {
        ...(typeof seat === 'object' && seat !== null ? (seat as Record<string, unknown>) : {}),
        screen_seat_type_id: classId,
        actual_price: actual,
      };
    });

    const subTotal = externalRoundMoneyPreview(
      enrichedSeats.reduce((s, r: { actual_price?: number }) => s + Number(r.actual_price ?? 0), 0),
    );

    return {
      mode: 'preview',
      product: { id: product.id, name: product.name, slug: product.slug },
      schedule_id: scheduleIdParsed,
      voucher: {
        id: voucherRow.id,
        code: voucherRow.code,
        name: voucherRow.name,
      },
      summary: {
        sub_total: subTotal,
        discount_amount: 0,
        grand_total: subTotal,
      },
      selected_seats: enrichedSeats,
      /** Same schedule context used for price resolution (sale channel + price card). */
      schedule: {
        id: schedule.id,
        sale_channel_id: schedule.sale_channel_id,
        price_card_id: schedule.price_card_id,
      },
    };
  }

  async getProductScheduleBySlug(req: ExternalRequest): Promise<any> {
    const { distributor } = req;
    if (!distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const allowedBusinessUnitIds = [...new Set(distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(distributor.product_ids.map(Number))];
    const saleChannelId = distributor.sale_channel.id;

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const slug = (req.params as { slug: string }).slug;
    if (!slug) {
      throw new AppError('slug is required', 400);
    }

    const start = moment().startOf('day').toDate();
    const end = moment().endOf('day').toDate();

    const scheduleSaleChannelWhere = {
      sale_channel_id: saleChannelId,
      is_deleted: false,
      is_active: true,
    };

    const product = await prisma.product.findFirst({
      where: {
        slug,
        is_deleted: false,
        id: { in: allowedProductIds },
        status: { in: [product_status.PUBLISHED, product_status.DRAFT,product_status.OPEN_TO_SALE,product_status.SALE_OPENING_SOON,product_status.OPEN_TO_REGISTER] },
        product_type: product_type.SINGLE,
        business_unit_id: { in: allowedBusinessUnitIds },
        schedules: {
          some: {
            is_deleted: false,
            is_active: true,
            start_datetime: {
              gte: start,
              lte: end,
            },
            schedulePriceCards: {
              some: scheduleSaleChannelWhere,
            },
          },
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        short_description: true,
        status: true,
        business_unit: {
          select: {
            country: {
              select: {
                currency: {
                  select: {
                    id: true,
                    name: true,
                    code: true,
                    symbol: true,
                  },
                },
              },
            },
          },
        },
        product_addon: {
          select: {
            id: true,
          },
        },
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        images: {
          select: {
            id: true,
            imageUrl: true,
            image_set: {
              select: {
                name: true,
                height: true,
                width: true,
              },
            },
          },
        },
      },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const schedulesRaw = await prisma.schedule.findMany({
      where: {
        product_id: product.id,
        is_deleted: false,
        is_active: true,
        start_datetime: {
          gte: start,
          lte: end,
        },
        schedulePriceCards: {
          some: scheduleSaleChannelWhere,
        },
      },
      select: {
        id: true,
        start_datetime: true,
        end_datetime: true,
        product_time_slot: {
          select: {
            id: true,
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              },
            },
          },
        },
        schedulePriceCards: {
          where: scheduleSaleChannelWhere,
          select: {
            price_card: {
              select: {
                priceCardClasses: {
                  select: {
                    ticket_class_id: true,
                    ticket_class: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                    priceCardTicketTypes: {
                      select: {
                        ticket_type_id: true,
                        ticket_type: {
                          select: {
                            id: true,
                            name: true,
                          },
                        },
                        price: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const schedules = schedulesRaw
      .map(schedule => {
        const startTime = schedule.product_time_slot?.time_slot_range?.start_time;
        const endTime = schedule.product_time_slot?.time_slot_range?.end_time;
        return {
          schedule_id: schedule.id,
          date: schedule.start_datetime
            ? moment(schedule.start_datetime).format('YYYY-MM-DD')
            : '',
          time_slot: {
            time_slot_id: schedule.product_time_slot?.time_slot_range?.id,
            start_time: startTime ? moment(startTime).format('HH:mm') : null,
            end_time: endTime ? moment(endTime).format('HH:mm') : null,
          },
          tickets:
            (schedule.schedulePriceCards ?? []).flatMap(spc =>
              spc.price_card?.priceCardClasses?.map(pc => ({
                class_id: pc.ticket_class_id,
                class_name: pc.ticket_class?.name,
                types: pc.priceCardTicketTypes?.map(ptt => ({
                  type_id: ptt.ticket_type_id,
                  type_name: ptt.ticket_type?.name,
                  price: Number(ptt.price ?? 0),
                })),
              })) ?? [],
            ) ?? [],
        };
      })
      .filter(schedule => (schedule.tickets?.length ?? 0) > 0);

    const min_price = schedules.reduce<number | null>((min, schedule) => {
      schedule.tickets?.forEach(ticket => {
        ticket.types?.forEach(type => {
          if (typeof type.price !== 'number') return;
          if (min === null || type.price < min) {
            min = type.price;
          }
        });
      });
      return min;
    }, null);

    const max_price = schedules.reduce<number | null>((max, schedule) => {
      schedule.tickets?.forEach(ticket => {
        ticket.types?.forEach(type => {
          if (typeof type.price !== 'number') return;
          if (max === null || type.price > max) {
            max = type.price;
          }
        });
      });
      return max;
    }, null);

    const durations = schedules
      .map(schedule => {
        const start = schedule.time_slot?.start_time;
        const end = schedule.time_slot?.end_time;

        if (!start || !end) return null;

        const startMoment = moment(start, 'HH:mm', true);
        const endMoment = moment(end, 'HH:mm', true);

        if (!startMoment.isValid() || !endMoment.isValid()) return null;

        let duration = endMoment.diff(startMoment, 'minutes');
        if (duration < 0) {
          duration += 24 * 60;
        }

        return duration;
      })
      .filter((duration): duration is number => duration !== null);

    const min_duration = durations.length ? Math.min(...durations) : null;
    const max_duration = durations.length ? Math.max(...durations) : null;

    return {
      product_id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      short_description: product.short_description,
      status: product.status,
      category: product.category,
      images: product.images.map(image => ({
        imageUrl: image.imageUrl,
        name: image.image_set?.name ?? null,
        height: image.image_set?.height ?? null,
        width: image.image_set?.width ?? null,
      })),
      currency: product.business_unit?.country?.currency ?? null,
      has_addons: Array.isArray(product.product_addon) && product.product_addon.length > 0,
      min_price,
      max_price,
      min_duration,
      max_duration,
      schedules,
    };
  }
}
