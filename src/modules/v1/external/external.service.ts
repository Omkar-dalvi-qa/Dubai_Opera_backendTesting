import { prisma } from '@/config/prisma';
import type { ExternalRequest } from '@/middleware/externalAuth';
import type {
  ExternalBusinessUnitsResponse,
  ExternalEventScreen,
  ExternalProduct,
  ExternalProductsResponse,
  ExternalScheduleDetail,
  ExternalScheduleDetailNoPrice,
  ExternalBookPayload,
  ExternalReservePayload,
  ExternalCreateEventTransactionPayload,
  ExternalLoginOrganiserPayload,
} from './external.types';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import type {
  CreateTransactionPayload,
  ReservationItem,
  UpsertReservationPayload,
} from '@/modules/v1/pos/booking/booking.types';
import { formatTimeToString } from '@/utils/commonFunctions';
import { CourseService } from '@/modules/v1/course/course.service';
import { ProductService } from '@/modules/v1/pos/product/product.service';
import { ScheduleService } from '@/modules/v1/pos/schedule/schedule.service';
import { DayOfWeek, Prisma, product_status, product_type } from '@prisma/client';
import { DateTime } from 'luxon';
import { AppError } from '@/middleware/errorHandler';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '@/config/env';
import { externalOfferApplyEngine } from './external-offer-apply.engine';

const bookingService = new BookingService();
const courseService = new CourseService();
const posProductService = new ProductService();
const scheduleService = new ScheduleService();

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

function parseExternalOptionalMoney(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

async function externalResolveScheduleTicketUnitPrice(
  scheduleId: number,
  ticketClassId: number,
  ticketTypeId: number,
): Promise<number | null> {
  if (!scheduleId || !ticketClassId || !ticketTypeId) return null;
  const schedule = await prisma.schedule.findFirst({
    where: { id: scheduleId, is_active: true, is_deleted: false },
    select: {
      price_card: {
        select: {
          priceCardClasses: {
            select: {
              ticket_class_id: true,
              priceCardTicketTypes: {
                select: { ticket_type_id: true, price: true },
              },
            },
          },
        },
      },
    },
  });
  const unitPrice = Number(
    schedule?.price_card?.priceCardClasses
      ?.find(card => card.ticket_class_id === ticketClassId)
      ?.priceCardTicketTypes.find(tt => tt.ticket_type_id === ticketTypeId)?.price ?? 0,
  );
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) return null;
  return unitPrice;
}

/** Builds synthetic reservation lines from POS `selected_seats` for voucher preview (one line per seat). */
async function buildSyntheticReservationItemsForOfferPreview(params: {
  selectedSeats: unknown[];
  productId: number;
  businessUnitId: number;
}): Promise<any[]> {
  const rows: any[] = [];
  const filtered: unknown[] = [];
  for (const raw of params.selectedSeats) {
    if (raw == null || typeof raw !== 'object') continue;
    const s = raw as Record<string, unknown>;
    const holdPid = s['pos_hold_product_id'];
    if (holdPid !== undefined && holdPid !== null && String(holdPid) !== String(params.productId)) {
      continue;
    }
    filtered.push(raw);
  }
  if (filtered.length === 0) {
    throw new AppError('No selected_seats matched this event product', 400);
  }

  const scheduleIds = [
    ...new Set(
      filtered
        .map(seat => {
          const sid = Number((seat as Record<string, unknown>)['pos_hold_schedule_id']);
          return Number.isFinite(sid) && sid > 0 ? sid : null;
        })
        .filter((x): x is number => x != null),
    ),
  ];
  const schedules =
    scheduleIds.length > 0
      ? await prisma.schedule.findMany({
          where: { id: { in: scheduleIds }, product_id: params.productId, is_deleted: false },
          select: {
            id: true,
            date: true,
            days_of_week: true,
            sale_channel_id: true,
            price_card_id: true,
            price_card: {
              select: {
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
        })
      : [];
  const scheduleById = new Map(schedules.map(s => [s.id, s]));
  /** `scheduleId` + `ticket_class_id` → first `ticket_type_id` on that schedule’s price card (by `ticket_type_id` order). */
  const firstTicketTypeByScheduleAndClass = new Map<string, number>();
  for (const sch of schedules) {
    for (const row of sch.price_card?.priceCardClasses ?? []) {
      const classId = row.ticket_class_id;
      const firstTt = row.priceCardTicketTypes?.[0]?.ticket_type_id;
      if (classId != null && firstTt != null) {
        firstTicketTypeByScheduleAndClass.set(`${sch.id}:${classId}`, firstTt);
      }
    }
  }

  let lineId = 1;
  for (const raw of filtered) {
    const s = raw as Record<string, unknown>;
    const scheduleId = Number(s['pos_hold_schedule_id']);
    const ticketClass = s['ticket_class'];
    const ticketType = s['ticket_type'];
    const tc = parseExternalPositiveIntId(
      s['screen_seat_type_id'] ??
        s['pos_hold_ticket_class_id'] ??
        s['category'] ??
        s['ticket_class_id'] ??
        (typeof ticketClass === 'object' && ticketClass !== null
          ? (ticketClass as Record<string, unknown>)['id']
          : undefined),
    );
    let tt = parseExternalPositiveIntId(
      s['pos_hold_ticket_type_id'] ??
        s['ticket_type_id'] ??
        (typeof ticketType === 'object' && ticketType !== null
          ? (ticketType as Record<string, unknown>)['id']
          : undefined),
    );
    if (tt == null && tc != null && Number.isFinite(scheduleId) && scheduleId > 0) {
      tt = firstTicketTypeByScheduleAndClass.get(`${scheduleId}:${tc}`) ?? null;
    }
    if (tc == null || tt == null) {
      throw new AppError(
        'Each selected seat must include ticket class; ticket type (pos_hold_ticket_type_id or nested) or a matching price-card type for the class on pos_hold_schedule_id',
        400,
      );
    }
    if (!Number.isFinite(scheduleId) || scheduleId <= 0) {
      throw new AppError('Each selected seat must include pos_hold_schedule_id', 400);
    }

    let unit = parseExternalOptionalMoney(s['unit_price'] ?? s['price']);
    if (unit == null) {
      unit = await externalResolveScheduleTicketUnitPrice(scheduleId, tc, tt);
    }
    if (unit == null) {
      throw new AppError(
        `Could not resolve price for seat (schedule ${scheduleId}, class ${tc}, type ${tt}). Send unit_price on the seat or ensure schedule price card has a rate.`,
        400,
      );
    }

    const qty = Math.max(1, parseExternalPositiveIntId(s['quantity']) ?? 1);
    const sch = scheduleById.get(scheduleId);
    rows.push({
      id: lineId++,
      product_id: params.productId,
      schedule_id: scheduleId,
      ticket_class_id: tc,
      ticket_type_id: tt,
      quantity: qty,
      unit_price: unit,
      total_price: unit * qty,
      addon_amount: 0,
      schedule: sch
        ? {
            date: sch.date,
            days_of_week: sch.days_of_week,
            sale_channel_id: sch.sale_channel_id,
            price_card_id: sch.price_card_id,
          }
        : {
            date: null,
            days_of_week: '',
            sale_channel_id: null,
            price_card_id: null,
          },
      product: { id: params.productId, business_unit_id: params.businessUnitId },
      ticket_class: { id: tc },
      ticket_type: { id: tt },
    });
  }
  return rows;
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
    // const ticketType = s['ticket_type'];
    const tcRaw =
      s['screen_seat_type_id'] ??
      s['pos_hold_ticket_class_id'] ??
      s['category'] ??
      s['ticket_class_id'] ??
      (typeof ticketClass === 'object' && ticketClass !== null
        ? (ticketClass as Record<string, unknown>)['id']
        : undefined);
    

    const tc = parseExternalPositiveIntId(tcRaw);
    // const tt = parseExternalPositiveIntId(ttRaw);
    if (tc != null) classSet.add(tc);
    // if (tt != null) typeSet.add(tt);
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

    for (const row of schedule.price_card.priceCardClasses) {
      const tclass = row.ticket_class_id;
      if (tclass != null && Number.isFinite(tclass) && tclass > 0) {
        classSet.add(tclass);
        const firstType = row.priceCardTicketTypes?.[0]?.ticket_type_id;
        if (firstType != null && Number.isFinite(firstType) && firstType > 0) {
          typeSet.add(firstType);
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
        { name: { contains: searchTerm, mode: 'insensitive' } },
        { sku: { contains: searchTerm, mode: 'insensitive' } },
        { description: { contains: searchTerm, mode: 'insensitive' } },
        { short_description: { contains: searchTerm, mode: 'insensitive' } },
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
        { name: { contains: searchTerm, mode: 'insensitive' } },
        { code: { contains: searchTerm, mode: 'insensitive' } },
        { phone_primary: { contains: searchTerm, mode: 'insensitive' } },
        { email_primary: { contains: searchTerm, mode: 'insensitive' } },
        { registration_number: { contains: searchTerm, mode: 'insensitive' } },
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

    // Security: ensure all reservation items are within distributor's allowed products / schedules
    for (const item of payload.reservation_items) {
      if (!allowedProductIds.includes(item.product_id)) {
        throw new Error('This product is not allowed for this distributor');
      }

      const schedule = await prisma.schedule.findFirst({
        where: {
          id: item.schedule_id,
          product_id: item.product_id,
          business_unit_id: { in: allowedBusinessUnitIds },
          sale_channel_id: { in: allowedSaleChannelIds },
          is_active: true,
        },
      });

      if (!schedule) {
        throw new Error('Schedule was not found or is not allowed for this product');
      }
    }

    // Map external payload to UpsertReservationPayload expected by BookingService
    const upsertPayload: UpsertReservationPayload = {
      // External API does not currently send customer info; set as empty strings
      customer_name: '',
      email: '',
      phone: '',
      // Mark as external distributor reservation
      source: 'EXTERNAL',
      external_distributor_id: Number(req.distributor.id),
      reservation_items: payload.reservation_items.map(item => ({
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
        id: Number(payload.reservation_id),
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
      Number(payload.reservation_id),
      transactionPayload,
    );

    return transaction;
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
      select: { id: true },
    });

    if (!tx) {
      throw new Error('Transaction was not found');
    }

    return await bookingService.getBookingDetails(transactionId);
  }

  /**
   * Get addons for a reservation for external distributors.
   * Wraps POS BookingService.getAddons.
   *
   * Security: reservation must belong to this distributor.
   */
  async getAddons(req: ExternalRequest, reservationId: number): Promise<any> {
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

  async getReservationDetails(req: ExternalRequest, reservationId: number): Promise<any> {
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

    return filteredProducts;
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
        code: { equals: localeCodeRaw, mode: 'insensitive' },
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

      seasonStart = new Date(Date.UTC(startYear, 0, 1, 0, 0, 0, 0));
      seasonEnd = new Date(Date.UTC(endYear, 11, 31, 23, 59, 59, 999));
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
      total,
      page: pageNum,
      limit: limitNum,
      total_pages: Math.ceil(total / limitNum),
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
      event_cast_and_crew_description: true,
      event_dress_code_description: true,
      event_dress_code_image_url: true,
      event_timeline_heading: true,
      event_timeline_subheading: true,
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
        select: {
          id: true,
          title: true,
          description: true,
          duration: true,
          sort_order: true,
        },
      },
      eventGalleries: {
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
        },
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
      timeline: {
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
      terms_and_conditions,
      seo: {
        title: seoTitle,
        description: seoDescription,
        keywords: seoKeywords,
        image_url: seoImageUrl,
        image_alt_text: seoImageAlt,
      },
      media_url,
      schedules: (schedules || [])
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
      const year = date.getFullYear();

      // Dubai financial year = calendar year
      const startYear = year;
      const endYearShort = (year + 1).toString().slice(-2);

      seasonsSet.add(`${startYear}-${endYearShort}`);
    }

    return Array.from(seasonsSet).sort();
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
      reservation_id?: number;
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

    if (data.reservation_id != null && data.reservation_id > 0) {
      const owned = await prisma.reservation.findFirst({
        where: {
          id: Number(data.reservation_id),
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
            where: { id: { in: addonIds }, is_deleted: false, is_active: true },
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
      ...(data.reservation_id != null && data.reservation_id > 0
        ? { reservation_id: Number(data.reservation_id) }
        : {}),
      customer_name: data.customer_name,
      email: data.email,
      phone: data.phone,
      reservation_items,
      source: 'EXTERNAL',
      external_distributor_id: distributorId,
      selected_seats: data.selected_seats,
    };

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
      listWhere.name = { contains: searchTerm, mode: 'insensitive' };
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
              [field]: { contains: searchTerm, mode: 'insensitive' as const },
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
    if (!slug) {
      throw new AppError('slug is required', 400);
    }
    const voucherIdRaw = body['voucher_id'];
    const voucher_id = typeof voucherIdRaw === 'number' ? voucherIdRaw : Number(voucherIdRaw);
    if (!Number.isFinite(voucher_id) || voucher_id <= 0 || !Number.isInteger(voucher_id)) {
      throw new AppError('voucher_id must be a positive integer', 400);
    }

    const reservationIdRaw = body['reservation_id'];
    const reservation_id =
      reservationIdRaw !== undefined && reservationIdRaw !== null && reservationIdRaw !== ''
        ? Number(reservationIdRaw)
        : undefined;
    const selected_seats = body['selected_seats'];
    const hasReservation =
      reservation_id !== undefined && Number.isFinite(reservation_id) && reservation_id > 0;
    const hasSeats = Array.isArray(selected_seats) && selected_seats.length > 0;
    if (hasReservation === hasSeats) {
      throw new AppError(
        'Provide exactly one of: reservation_id (positive integer) or selected_seats (non-empty array)',
        400,
      );
    }

    const bank_id =
      body['bank_id'] !== undefined && body['bank_id'] !== null && body['bank_id'] !== ''
        ? Number(body['bank_id'])
        : undefined;
    const card_first6 =
      typeof body['card_first6'] === 'string' ? body['card_first6'].trim() : undefined;
    const card_last4 =
      typeof body['card_last4'] === 'string' ? body['card_last4'].trim() : undefined;
    const card_number =
      typeof body['card_number'] === 'string' ? body['card_number'].trim() : undefined;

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

    if (!product?.business_unit_id || !product.business_unit?.organization_id) {
      throw new AppError('Event not found', 404);
    }

    const organizationId = product.business_unit.organization_id;

    if (hasReservation) {
      const res = await prisma.reservation.findFirst({
        where: { id: reservation_id!, is_deleted: false },
        include: {
          reservation_items: {
            where: { is_deleted: false, is_active: true },
            include: {
              product: { select: { id: true, business_unit_id: true } },
            },
          },
        },
      });
      if (!res?.reservation_items?.length) {
        throw new AppError('Reservation not found or has no active items', 404);
      }
      for (const it of res.reservation_items) {
        if (Number(it.product_id) !== Number(product.id)) {
          throw new AppError('Reservation must only contain the event from slug', 400);
        }
        if (!allowedProductIds.includes(it.product_id)) {
          throw new AppError('Access denied for this reservation product', 403);
        }
        const bu = it.product?.business_unit_id;
        if (bu == null || !allowedBusinessUnitIds.includes(bu)) {
          throw new AppError('Access denied for this reservation business unit', 403);
        }
      }

      return externalOfferApplyEngine.applyVoucher(
        {
          reservation_id: reservation_id!,
          voucher_id,
          bank_id:
            bank_id !== undefined && Number.isFinite(bank_id) && bank_id > 0 ? bank_id : undefined,
          card_first6,
          card_last4,
          card_number,
        },
        organizationId,
      );
    }

    const preview = await externalOfferApplyEngine.previewVoucherOnSyntheticReservationItems({
      voucher_id,
      organizationId,
      reservationItems: await buildSyntheticReservationItemsForOfferPreview({
        selectedSeats: selected_seats as unknown[],
        productId: product.id,
        businessUnitId: product.business_unit_id,
      }),
      bank_id:
        bank_id !== undefined && Number.isFinite(bank_id) && bank_id > 0 ? bank_id : undefined,
      card_first6,
      card_last4,
      card_number,
    });

    return {
      mode: 'preview',
      product: { id: product.id, name: product.name, slug: product.slug },
      ...preview,
    };
  }

  /**
   * Remove applied voucher on a real reservation, or preview base pricing on synthetic `selected_seats`
   * (XOR: exactly one of `reservation_id` or non-empty `selected_seats`, same as `applyOffer`).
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
    if (!slug) {
      throw new AppError('slug is required', 400);
    }

    const reservationIdRaw = body['reservation_id'];
    const reservation_id =
      reservationIdRaw !== undefined && reservationIdRaw !== null && reservationIdRaw !== ''
        ? Number(reservationIdRaw)
        : undefined;
    const selected_seats = body['selected_seats'];
    const hasReservation =
      reservation_id !== undefined && Number.isFinite(reservation_id) && reservation_id > 0;
    const hasSeats = Array.isArray(selected_seats) && selected_seats.length > 0;
    if (hasReservation === hasSeats) {
      throw new AppError(
        'Provide exactly one of: reservation_id (positive integer) or selected_seats (non-empty array)',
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

    if (!product?.business_unit_id || !product.business_unit?.organization_id) {
      throw new AppError('Event not found', 404);
    }

    const organizationId = product.business_unit.organization_id;

    if (hasReservation) {
      const res = await prisma.reservation.findFirst({
        where: { id: reservation_id!, is_deleted: false },
        include: {
          reservation_items: {
            where: { is_deleted: false, is_active: true },
            include: {
              product: { select: { id: true, business_unit_id: true } },
            },
          },
        },
      });
      if (!res?.reservation_items?.length) {
        throw new AppError('Reservation not found or has no active items', 404);
      }
      for (const it of res.reservation_items) {
        if (Number(it.product_id) !== Number(product.id)) {
          throw new AppError('Reservation must only contain the event from slug', 400);
        }
        if (!allowedProductIds.includes(it.product_id)) {
          throw new AppError('Access denied for this reservation product', 403);
        }
        const bu = it.product?.business_unit_id;
        if (bu == null || !allowedBusinessUnitIds.includes(bu)) {
          throw new AppError('Access denied for this reservation business unit', 403);
        }
      }

      try {
        return await externalOfferApplyEngine.removeVoucherForExternal(
          { reservation_id: reservation_id! },
          organizationId,
        );
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        if (msg.includes('Reservation was not found')) {
          throw new AppError('Reservation was not found', 404);
        }
        if (msg.includes('No voucher is currently applied')) {
          throw new AppError('No voucher is currently applied to this reservation', 400);
        }
        throw e;
      }
    }

    const preview = await externalOfferApplyEngine.previewRemoveVoucherOnSyntheticReservationItems({
      organizationId,
      reservationItems: await buildSyntheticReservationItemsForOfferPreview({
        selectedSeats: selected_seats as unknown[],
        productId: product.id,
        businessUnitId: product.business_unit_id,
      }),
    });

    return {
      mode: 'preview',
      product: { id: product.id, name: product.name, slug: product.slug },
      ...preview,
    };
  }
}
