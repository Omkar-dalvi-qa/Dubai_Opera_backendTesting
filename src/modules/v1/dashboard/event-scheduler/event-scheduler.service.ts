// @ts-nocheck
import { prisma } from '@/config/prisma';
import { Prisma, product_status, product_type } from '@prisma/client';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser } from '@/utils/commonFunctions';
import type {
  CopySchedulerScheduleBody,
  CopySchedulerScheduleResult,
  CreateSchedulerOccurrenceBody,
  CreateSchedulerOccurrenceResult,
  DeleteSchedulerOccurrenceResult,
  EventSchedulerConfigRow,
  EventSchedulerEventProductRow,
  UpdateSchedulerOccurrenceBody,
} from './event-scheduler.types';

function utcDayStart(ymd: string): Date {
  const parts = ymd.split('-').map(p => Number.parseInt(p, 10));
  const y = parts[0] ?? 1970;
  const mo = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return new Date(Date.UTC(y, mo - 1, d, 0, 0, 0, 0));
}

function utcDayEnd(ymd: string): Date {
  const parts = ymd.split('-').map(p => Number.parseInt(p, 10));
  const y = parts[0] ?? 1970;
  const mo = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return new Date(Date.UTC(y, mo - 1, d, 23, 59, 59, 999));
}

function timeDateToHHmmUTC(d: Date): string {
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function utcReferenceDateFromHHmm(hhmm: string): Date {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number.parseInt(hStr ?? '0', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  return new Date(Date.UTC(2000, 0, 1, h, m, 0, 0));
}

function scheduleDayCodeFromUtcDate(date: Date): string {
  const codes = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
  return codes[date.getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6];
}

function utcMidnightFromYmd(ymd: string): Date {
  const parts = ymd.split('-').map(p => Number.parseInt(p, 10));
  const y = parts[0] ?? 1970;
  const mo = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return new Date(Date.UTC(y, mo - 1, d, 0, 0, 0, 0));
}

function utcDateToYmd(d: Date): string {
  const y = d.getUTCFullYear();
  const mo = d.getUTCMonth() + 1;
  const da = d.getUTCDate();
  return `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
}

/** UTC instant on calendar day `ymd` at wall time `hh:mm` (same convention as the scheduler grid). */
function utcDateTimeFromYmdAndHHmm(ymd: string, hhmm: string): Date {
  const day = utcMidnightFromYmd(ymd);
  const ref = utcReferenceDateFromHHmm(hhmm);
  return new Date(
    Date.UTC(
      day.getUTCFullYear(),
      day.getUTCMonth(),
      day.getUTCDate(),
      ref.getUTCHours(),
      ref.getUTCMinutes(),
      0,
      0,
    ),
  );
}

async function linkEventPricingRowsToSchedule(
  tx: Prisma.TransactionClient,
  productId: number,
  scheduleId: number,
): Promise<void> {
  const rows = await tx.event_pricing.findMany({
    where: { product_id: productId, is_deleted: false, is_active: true },
    select: { id: true },
  });
  for (const r of rows) {
    const existing = await tx.event_pricing_schedule.findFirst({
      where: {
        event_pricing_id: r.id,
        schedule_id: scheduleId,
        is_deleted: false,
      },
      select: { id: true },
    });
    if (existing) continue;
    await tx.event_pricing_schedule.create({
      data: {
        event_pricing_id: r.id,
        schedule_id: scheduleId,
        is_active: true,
        is_deleted: false,
      },
    });
  }
}

async function cloneEventPricingSchedulesForSchedule(
  tx: Prisma.TransactionClient,
  sourceScheduleId: number,
  targetScheduleId: number,
): Promise<void> {
  const links = await tx.event_pricing_schedule.findMany({
    where: {
      schedule_id: sourceScheduleId,
      is_deleted: false,
      is_active: true,
    },
    select: { event_pricing_id: true },
  });
  for (const link of links) {
    const existing = await tx.event_pricing_schedule.findFirst({
      where: {
        event_pricing_id: link.event_pricing_id,
        schedule_id: targetScheduleId,
        is_deleted: false,
      },
      select: { id: true },
    });
    if (existing) continue;
    await tx.event_pricing_schedule.create({
      data: {
        event_pricing_id: link.event_pricing_id,
        schedule_id: targetScheduleId,
        is_active: true,
        is_deleted: false,
      },
    });
  }
}

/** Half-open overlap on UTC wall times from `time_slot_range` (same convention as the grid). */
function utcWallTimeRangesOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

function normalizeSchedulerDetPerformanceCode(
  value: string | null | undefined,
): string | null {
  if (value == null) return null;
  const t = String(value).trim();
  return t.length ? t : null;
}

function mergeUpdateSchedulerOccurrenceBody(
  existing: {
    name: string | null;
    description: string | null;
    layout_id: number | null;
    is_seat_booking_enabled: boolean;
    registration_start_date: Date | null;
    registration_end_date: Date | null;
    is_active: boolean;
    det_performance_code: string | null;
  },
  body: UpdateSchedulerOccurrenceBody,
): CreateSchedulerOccurrenceBody {
  return {
    business_unit_id: body.business_unit_id,
    screen_id: body.screen_id,
    product_id: body.product_id,
    date: body.date,
    start_time: body.start_time,
    end_time: body.end_time,
    name: body.name !== undefined ? body.name : existing.name,
    description: body.description !== undefined ? body.description : existing.description,
    layout_id: body.layout_id !== undefined ? body.layout_id : existing.layout_id ?? 0,
    is_seat_booking_enabled:
      body.is_seat_booking_enabled ?? existing.is_seat_booking_enabled,
    registration_start_date:
      body.registration_start_date !== undefined
        ? body.registration_start_date
        : existing.registration_start_date
          ? utcDateToYmd(existing.registration_start_date)
          : null,
    registration_end_date:
      body.registration_end_date !== undefined
        ? body.registration_end_date
        : existing.registration_end_date
          ? utcDateToYmd(existing.registration_end_date)
          : null,
    is_active: body.is_active ?? existing.is_active,
    det_performance_code:
      body.det_performance_code !== undefined
        ? normalizeSchedulerDetPerformanceCode(body.det_performance_code)
        : existing.det_performance_code,
  };
}

export class EventSchedulerService {
  async getEventProductsForScheduler(
    business_unit_id: number,
    user: AuthenticatedRequest['user'],
  ): Promise<EventSchedulerEventProductRow[]> {
    const { business_unit } = user.data_scope;

    if (isBusinessUnitUser(user.data_scope)) {
      if (!business_unit.includes(business_unit_id)) {
        return [];
      }
    }

    const buRow = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!buRow) {
      return [];
    }

    const products = await prisma.product.findMany({
      where: {
        business_unit_id,
        product_type: product_type.EVENT,
        is_deleted: false,
        status: product_status.PUBLISHED,
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        short_description: true,
        business_unit_id: true,
        event_default_duration: true,
        base_price_card_id: true,
      },
    });

    return products.map(p => {
      return {
        id: p.id,
        business_unit_id: p.business_unit_id ?? business_unit_id,
        name: p.name,
        description: p.short_description ?? '',
        /** Occurrence pricing uses `event_pricing` + `event_pricing_schedule` (see Event details). */
        price_card_id: null,
        duration: p.event_default_duration ?? 60,
      };
    });
  }

  async getEventConfigsForScheduler(
    business_unit_id: number,
    start_date: string,
    end_date: string,
    screen_id: number,
    user: AuthenticatedRequest['user'],
  ): Promise<EventSchedulerConfigRow[]> {
    const { business_unit } = user.data_scope;

    if (isBusinessUnitUser(user.data_scope)) {
      if (!business_unit.includes(business_unit_id)) {
        return [];
      }
    }

    if (start_date > end_date) {
      throw new Error('start_date must be before or equal to end_date');
    }

    const buRow = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!buRow) {
      return [];
    }

    const screen = await prisma.screen.findFirst({
      where: {
        id: screen_id,
        business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!screen) {
      return [];
    }

    const rangeStart = utcDayStart(start_date);
    const rangeEnd = utcDayEnd(end_date);

    const rows = await prisma.event_config.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: rangeStart, lte: rangeEnd },
        product: {
          business_unit_id,
          is_deleted: false,
          product_type: product_type.EVENT,
        },
        OR: [
          {
            layout: {
              screen_id,
              is_deleted: false,
            },
          },
          {
            screen_id,
            screen: {
              id: screen_id,
              business_unit_id,
              is_deleted: false,
            },
          },
        ],
      },
      orderBy: [{ start_datetime: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        product_id: true,
        name: true,
        description: true,
        price_card_id: true,
        start_datetime: true,
        end_datetime: true,
        layout_id: true,
        layout: {
          select: { label: true },
        },
        is_seat_booking_enabled: true,
        registration_start_date: true,
        registration_end_date: true,
        is_active: true,
        det_performance_code: true,
        schedule: {
          select: {
            id: true,
            eventPricingSchedules: {
              where: { is_deleted: false, is_active: true },
              select: { id: true },
            },
          },
        },
        product: {
          select: { id: true, business_unit_id: true },
        },
      },
    });

    const out: EventSchedulerConfigRow[] = [];

    for (const ec of rows) {
      const start = ec.start_datetime;
      const end = ec.end_datetime;
      if (!start || !end) continue;

      const dateStr = utcDateToYmd(start);
      const pricingLinkCount = ec.schedule?.eventPricingSchedules?.length ?? 0;
      const price_card_name =
        pricingLinkCount > 0
          ? `Ticket pricing (${pricingLinkCount})`
          : ec.price_card_id != null
            ? 'Price card (legacy)'
            : null;

      out.push({
        id: ec.id,
        product_id: ec.product_id,
        business_unit_id: ec.product.business_unit_id ?? business_unit_id,
        name: ec.name ?? null,
        description: ec.description ?? null,
        price_card_id: ec.price_card_id ?? null,
        price_card_name,
        start_time: timeDateToHHmmUTC(start),
        end_time: timeDateToHHmmUTC(end),
        layout_id: ec.layout_id ?? null,
        layout_name: ec.layout?.label ?? null,
        date: dateStr,
        is_seat_booking_enabled: ec.is_seat_booking_enabled,
        registration_start_date: ec.registration_start_date
          ? utcDateToYmd(ec.registration_start_date)
          : null,
        registration_end_date: ec.registration_end_date
          ? utcDateToYmd(ec.registration_end_date)
          : null,
        is_active: ec.is_active,
        det_performance_code: ec.det_performance_code ?? null,
      });
    }

    return out;
  }

  /**
   * Copies every `event_config` on `source_date` for this BU + screen into each
   * `target_date`. Skips when `target_date` is the source day, or when another
   * occurrence already uses this screen on that calendar day with an overlapping
   * time window (any product — same screen cannot double-book wall time).
   */
  async copySchedulerSchedule(
    body: CopySchedulerScheduleBody,
    user: AuthenticatedRequest['user'],
  ): Promise<CopySchedulerScheduleResult> {
    const { business_unit } = user.data_scope;
    if (isBusinessUnitUser(user.data_scope)) {
      if (!business_unit.includes(body.business_unit_id)) {
        throw new Error('You do not have access to this business unit');
      }
    }

    const buRow = await prisma.business_unit.findFirst({
      where: {
        id: body.business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!buRow) {
      throw new Error('Business unit was not found');
    }

    const screen = await prisma.screen.findFirst({
      where: {
        id: body.screen_id,
        business_unit_id: body.business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!screen) {
      throw new Error('Screen was not found for this business unit');
    }

    const sourceStart = utcDayStart(body.source_date);
    const sourceEnd = utcDayEnd(body.source_date);

    const templates = await prisma.event_config.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: sourceStart, lte: sourceEnd },
        product: {
          business_unit_id: body.business_unit_id,
          is_deleted: false,
          product_type: product_type.EVENT,
        },
        OR: [
          {
            layout: {
              screen_id: body.screen_id,
              is_deleted: false,
            },
          },
          {
            screen_id: body.screen_id,
            screen: {
              id: body.screen_id,
              business_unit_id: body.business_unit_id,
              is_deleted: false,
            },
          },
        ],
      },
      orderBy: [{ id: 'asc' }],
      select: {
        id: true,
        product_id: true,
        name: true,
        description: true,
        start_datetime: true,
        end_datetime: true,
        screen_id: true,
        layout_id: true,
        is_seat_booking_enabled: true,
        registration_start_date: true,
        registration_end_date: true,
        is_active: true,
        schedule_id: true,
        det_performance_code: true,
        det_datetime_verification_status: true,
      },
    });

    const uniqueTargets = [...new Set(body.target_dates)].sort();
    let created = 0;
    let skipped_clash = 0;
    let skipped_same_source_day = 0;

    await prisma.$transaction(async tx => {
      for (const targetYmd of uniqueTargets) {
        if (targetYmd === body.source_date) {
          skipped_same_source_day += templates.length;
          continue;
        }

        const targetDayStart = utcDayStart(targetYmd);
        const targetDayEnd = utcDayEnd(targetYmd);

        const existingOnScreenDay = await tx.event_config.findMany({
          where: {
            is_deleted: false,
            is_active: true,
            start_datetime: { gte: targetDayStart, lte: targetDayEnd },
            product: {
              business_unit_id: body.business_unit_id,
              is_deleted: false,
              product_type: product_type.EVENT,
            },
            OR: [
              {
                layout: {
                  screen_id: body.screen_id,
                  is_deleted: false,
                },
              },
              {
                screen_id: body.screen_id,
                screen: {
                  id: body.screen_id,
                  business_unit_id: body.business_unit_id,
                  is_deleted: false,
                },
              },
            ],
          },
          orderBy: [{ id: 'asc' }],
          select: {
            start_datetime: true,
            end_datetime: true,
          },
        });

        const occupiedRanges: { start: Date; end: Date }[] = [];
        for (const row of existingOnScreenDay) {
          if (!row.start_datetime || !row.end_datetime) continue;
          occupiedRanges.push({ start: row.start_datetime, end: row.end_datetime });
        }

        for (const ec of templates) {
          if (!ec.start_datetime || !ec.end_datetime) {
            skipped_clash += 1;
            continue;
          }
          const startHHmm = timeDateToHHmmUTC(ec.start_datetime);
          const endHHmm = timeDateToHHmmUTC(ec.end_datetime);
          const newStart = utcDateTimeFromYmdAndHHmm(targetYmd, startHHmm);
          const newEnd = utcDateTimeFromYmdAndHHmm(targetYmd, endHHmm);
          if (newEnd.getTime() <= newStart.getTime()) {
            skipped_clash += 1;
            continue;
          }

          const clashes = occupiedRanges.some(({ start, end }) =>
            utcWallTimeRangesOverlap(newStart, newEnd, start, end),
          );
          if (clashes) {
            skipped_clash += 1;
            continue;
          }

          const createdSchedule = await tx.schedule.create({
            data: {
              name: ec.name,
              business_unit_id: body.business_unit_id,
              product_id: ec.product_id,
              days_of_week: scheduleDayCodeFromUtcDate(newStart),
              time_slots: null,
              start_datetime: newStart,
              end_datetime: newEnd,
              is_active: ec.is_active,
              is_deleted: false,
            },
          });

          await tx.event_config.create({
            data: {
              product_id: ec.product_id,
              name: ec.name,
              description: ec.description,
              start_datetime: newStart,
              end_datetime: newEnd,
              price_card_id: null,
              screen_id: ec.screen_id,
              layout_id: ec.layout_id,
              is_seat_booking_enabled: ec.is_seat_booking_enabled,
              registration_start_date: ec.registration_start_date,
              registration_end_date: ec.registration_end_date,
              schedule_id: createdSchedule.id,
              is_active: ec.is_active,
              is_deleted: false,
              det_performance_code: ec.det_performance_code ?? null,
              det_datetime_verification_status:
                ec.det_datetime_verification_status ?? false,
            },
          });

          if (ec.schedule_id) {
            await cloneEventPricingSchedulesForSchedule(tx, ec.schedule_id, createdSchedule.id);
          } else {
            await linkEventPricingRowsToSchedule(tx, ec.product_id, createdSchedule.id);
          }

          occupiedRanges.push({ start: newStart, end: newEnd });
          created += 1;
        }
      }
    });

    return {
      created,
      skipped_clash,
      skipped_same_source_day,
      source_templates: templates.length,
    };
  }

  /**
   * Creates `event_config` + `schedule` for event-scheduler v1, aligned with
   * {@link ProductService.syncEventConfigs}: `start_datetime` / `end_datetime` on both models,
   * then links active product `event_pricing` rows to the new schedule (same pattern as DET
   * event pricing in `product-det.services.ts`).
   */
  async createSchedulerOccurrence(
    body: CreateSchedulerOccurrenceBody,
    user: AuthenticatedRequest['user'],
  ): Promise<CreateSchedulerOccurrenceResult> {
    const { business_unit } = user.data_scope;
    if (isBusinessUnitUser(user.data_scope)) {
      if (!business_unit.includes(body.business_unit_id)) {
        throw new Error('You do not have access to this business unit');
      }
    }

    const buRow = await prisma.business_unit.findFirst({
      where: {
        id: body.business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!buRow) {
      throw new Error('Business unit was not found');
    }

    const screen = await prisma.screen.findFirst({
      where: {
        id: body.screen_id,
        business_unit_id: body.business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!screen) {
      throw new Error('Screen was not found for this business unit');
    }

    const product = await prisma.product.findFirst({
      where: {
        id: body.product_id,
        business_unit_id: body.business_unit_id,
        is_deleted: false,
        product_type: product_type.EVENT,
        status: product_status.PUBLISHED,
      },
      select: { id: true, business_unit_id: true },
    });
    if (!product) {
      throw new Error(
        'Event product was not found, is not published, or belongs to another business unit',
      );
    }

    const layout_id = body.layout_id ?? null;
    let screen_id: number | null = body.screen_id;

    if (layout_id != null) {
      const layout = await prisma.screen_layout.findFirst({
        where: { id: layout_id, is_deleted: false },
        select: {
          screen: {
            select: { id: true, business_unit_id: true, is_deleted: true },
          },
        },
      });
      if (!layout || layout.screen?.is_deleted) {
        throw new Error(
          `Screen layout ${layout_id} does not exist. Create the layout under Screens or pick a valid layout.`,
        );
      }
      if (
        product.business_unit_id != null &&
        layout.screen.business_unit_id !== product.business_unit_id
      ) {
        throw new Error(
          `Screen layout ${layout_id} belongs to a different business unit than this product.`,
        );
      }
      screen_id = layout.screen.id;
    }

    const startDateTime = utcDateTimeFromYmdAndHHmm(body.date, body.start_time);
    const endDateTime = utcDateTimeFromYmdAndHHmm(body.date, body.end_time);
    if (endDateTime.getTime() <= startDateTime.getTime()) {
      throw new Error('End time must be after start time');
    }

    const regStartRaw = body.registration_start_date;
    const regEndRaw = body.registration_end_date;
    const registration_start_date =
      regStartRaw && String(regStartRaw).trim().length >= 10
        ? utcMidnightFromYmd(String(regStartRaw).trim().slice(0, 10))
        : null;
    const registration_end_date =
      regEndRaw && String(regEndRaw).trim().length >= 10
        ? utcMidnightFromYmd(String(regEndRaw).trim().slice(0, 10))
        : null;

    return await prisma.$transaction(async tx => {
      const duplicate = await tx.event_config.findFirst({
        where: {
          product_id: body.product_id,
          is_deleted: false,
          start_datetime: { lt: endDateTime },
          end_datetime: { gt: startDateTime },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new Error(
          'An occurrence for this product already overlaps this time window. Adjust the slot or edit the existing occurrence.',
        );
      }

      const name =
        body.name != null && String(body.name).trim() !== ''
          ? String(body.name).trim()
          : null;
      const description =
        body.description != null && String(body.description).trim() !== ''
          ? String(body.description).trim()
          : null;

      const scheduleData = {
        name,
        business_unit_id: body.business_unit_id,
        product_id: body.product_id,
        days_of_week: scheduleDayCodeFromUtcDate(startDateTime),
        time_slots: null,
        start_datetime: startDateTime,
        end_datetime: endDateTime,
        is_active: body.is_active ?? true,
        is_deleted: false,
      };

      const createdSchedule = await tx.schedule.create({
        data: scheduleData,
      });

      const ec = await tx.event_config.create({
        data: {
          product_id: body.product_id,
          name,
          description,
          start_datetime: startDateTime,
          end_datetime: endDateTime,
          price_card_id: null,
          screen_id,
          layout_id,
          is_seat_booking_enabled: body.is_seat_booking_enabled ?? false,
          registration_start_date,
          registration_end_date,
          schedule_id: createdSchedule.id,
          is_active: body.is_active ?? true,
          is_deleted: false,
          det_performance_code: normalizeSchedulerDetPerformanceCode(
            body.det_performance_code,
          ),
          det_datetime_verification_status: false,
        },
        select: { id: true },
      });

      await linkEventPricingRowsToSchedule(tx, body.product_id, createdSchedule.id);

      return {
        id: ec.id,
        time_slot_range_id: 0,
        schedule_id: createdSchedule.id,
      };
    });
  }

  /**
   * Updates an existing `event_config` and its linked `schedule` using the same
   * `start_datetime` / `end_datetime` model as {@link createSchedulerOccurrence}.
   */
  async updateSchedulerOccurrence(
    eventConfigId: number,
    body: UpdateSchedulerOccurrenceBody,
    user: AuthenticatedRequest['user'],
  ): Promise<CreateSchedulerOccurrenceResult> {
    const { business_unit } = user.data_scope;
    if (isBusinessUnitUser(user.data_scope)) {
      if (!business_unit.includes(body.business_unit_id)) {
        throw new Error('You do not have access to this business unit');
      }
    }

    const buRow = await prisma.business_unit.findFirst({
      where: {
        id: body.business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!buRow) {
      throw new Error('Business unit was not found');
    }

    const screen = await prisma.screen.findFirst({
      where: {
        id: body.screen_id,
        business_unit_id: body.business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!screen) {
      throw new Error('Screen was not found for this business unit');
    }

    const product = await prisma.product.findFirst({
      where: {
        id: body.product_id,
        business_unit_id: body.business_unit_id,
        is_deleted: false,
        product_type: product_type.EVENT,
        status: product_status.PUBLISHED,
      },
      select: { id: true, business_unit_id: true },
    });
    if (!product) {
      throw new Error(
        'Event product was not found, is not published, or belongs to another business unit',
      );
    }

    const existingEc = await prisma.event_config.findFirst({
      where: {
        id: eventConfigId,
        is_deleted: false,
        product_id: body.product_id,
        product: {
          business_unit_id: body.business_unit_id,
          is_deleted: false,
          product_type: product_type.EVENT,
        },
      },
      include: {
        schedule: { select: { id: true } },
        layout: { select: { screen_id: true, is_deleted: true } },
      },
    });
    if (!existingEc) {
      throw new Error('Event occurrence was not found for this product and business unit');
    }

    const merged = mergeUpdateSchedulerOccurrenceBody(
      {
        name: existingEc.name,
        description: existingEc.description,
        layout_id: existingEc.layout_id,
        is_seat_booking_enabled: existingEc.is_seat_booking_enabled,
        registration_start_date: existingEc.registration_start_date,
        registration_end_date: existingEc.registration_end_date,
        is_active: existingEc.is_active,
        det_performance_code: existingEc.det_performance_code ?? null,
      },
      body,
    );

    const onSelectedScreen =
      (existingEc.layout_id != null &&
        existingEc.layout &&
        !existingEc.layout.is_deleted &&
        existingEc.layout.screen_id === body.screen_id) ||
      existingEc.screen_id === body.screen_id;

    if (!onSelectedScreen) {
      throw new Error(
        'This occurrence is not linked to the selected screen. Refresh the schedule and try again.',
      );
    }

    const layout_id = merged.layout_id ?? null;
    let screen_id: number | null = merged.screen_id;

    if (layout_id != null) {
      const layout = await prisma.screen_layout.findFirst({
        where: { id: layout_id, is_deleted: false },
        include: {
          screen: {
            select: { id: true, business_unit_id: true, is_deleted: true },
          },
        },
      });
      if (!layout || layout.screen?.is_deleted) {
        throw new Error(
          `Screen layout ${layout_id} does not exist. Create the layout under Screens or pick a valid layout.`,
        );
      }
      if (
        product.business_unit_id != null &&
        layout.screen.business_unit_id !== product.business_unit_id
      ) {
        throw new Error(
          `Screen layout ${layout_id} belongs to a different business unit than this product.`,
        );
      }
      screen_id = layout.screen.id;
    }

    const startDateTime = utcDateTimeFromYmdAndHHmm(merged.date, merged.start_time);
    const endDateTime = utcDateTimeFromYmdAndHHmm(merged.date, merged.end_time);
    if (endDateTime.getTime() <= startDateTime.getTime()) {
      throw new Error('End time must be after start time');
    }

    const regStartRaw = merged.registration_start_date;
    const regEndRaw = merged.registration_end_date;
    const registration_start_date =
      regStartRaw && String(regStartRaw).trim().length >= 10
        ? utcMidnightFromYmd(String(regStartRaw).trim().slice(0, 10))
        : null;
    const registration_end_date =
      regEndRaw && String(regEndRaw).trim().length >= 10
        ? utcMidnightFromYmd(String(regEndRaw).trim().slice(0, 10))
        : null;

    const scheduleId = existingEc.schedule_id;
    if (!scheduleId) {
      throw new Error('This occurrence has no linked schedule record; fix data or recreate it.');
    }

    return await prisma.$transaction(async tx => {
      const duplicate = await tx.event_config.findFirst({
        where: {
          id: { not: eventConfigId },
          product_id: merged.product_id,
          is_deleted: false,
          start_datetime: { lt: endDateTime },
          end_datetime: { gt: startDateTime },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new Error(
          'Another occurrence for this product already overlaps this time window.',
        );
      }

      const name =
        merged.name != null && String(merged.name).trim() !== ''
          ? String(merged.name).trim()
          : null;
      const description =
        merged.description != null && String(merged.description).trim() !== ''
          ? String(merged.description).trim()
          : null;

      const nextDetCode = normalizeSchedulerDetPerformanceCode(
        merged.det_performance_code,
      );
      const prevDetCode = normalizeSchedulerDetPerformanceCode(
        existingEc.det_performance_code,
      );
      const resetDetVerification =
        body.det_performance_code !== undefined && prevDetCode !== nextDetCode;

      const scheduleData = {
        name,
        business_unit_id: merged.business_unit_id,
        product_id: merged.product_id,
        days_of_week: scheduleDayCodeFromUtcDate(startDateTime),
        time_slots: null,
        start_datetime: startDateTime,
        end_datetime: endDateTime,
        is_active: merged.is_active ?? true,
        is_deleted: false,
      };

      await tx.schedule.update({
        where: { id: scheduleId },
        data: scheduleData,
      });

      await tx.event_config.update({
        where: { id: eventConfigId },
        data: {
          name,
          description,
          start_datetime: startDateTime,
          end_datetime: endDateTime,
          price_card_id: null,
          screen_id,
          layout_id,
          is_seat_booking_enabled: merged.is_seat_booking_enabled ?? false,
          registration_start_date,
          registration_end_date,
          is_active: merged.is_active ?? true,
          is_deleted: false,
          det_performance_code: nextDetCode,
          ...(resetDetVerification
            ? { det_datetime_verification_status: false }
            : {}),
        },
      });

      await linkEventPricingRowsToSchedule(tx, merged.product_id, scheduleId);

      return {
        id: eventConfigId,
        time_slot_range_id: 0,
        schedule_id: scheduleId,
      };
    });
  }

  async deleteSchedulerOccurrence(
    eventConfigId: number,
    user: AuthenticatedRequest['user'],
  ): Promise<DeleteSchedulerOccurrenceResult> {
    const existingEc = await prisma.event_config.findFirst({
      where: {
        id: eventConfigId,
        is_deleted: false,
        product: {
          is_deleted: false,
          product_type: product_type.EVENT,
        },
      },
      select: {
        id: true,
        start_datetime: true,
        schedule_id: true,
        product: {
          select: {
            business_unit_id: true,
          },
        },
      },
    });
    if (!existingEc) {
      throw new Error('Event occurrence was not found');
    }

    const buId = existingEc.product.business_unit_id;
    if (
      isBusinessUnitUser(user.data_scope) &&
      buId != null &&
      !user.data_scope.business_unit.includes(buId)
    ) {
      throw new Error('You do not have access to this business unit');
    }

    const startDateTime = existingEc.start_datetime
      ? new Date(existingEc.start_datetime)
      : null;
    if (!startDateTime || Number.isNaN(startDateTime.getTime())) {
      throw new Error('This occurrence has no start time; fix data or recreate it.');
    }
    if (startDateTime < new Date()) {
      throw new Error('Past events cannot be deleted');
    }

    const scheduleId = existingEc.schedule_id;
    if (!scheduleId) {
      throw new Error('This occurrence has no linked schedule record');
    }

    const [bookingExists, ticketExists] = await Promise.all([
      prisma.reservation_item.findFirst({
        where: {
          schedule_id: scheduleId,
          is_deleted: false,
          reservation: {
            is_deleted: false,
          },
        },
        select: { id: true },
      }),
      prisma.ticket.findFirst({
        where: {
          schedule_id: scheduleId,
          is_deleted: false,
        },
        select: { id: true },
      }),
    ]);
    if (bookingExists || ticketExists) {
      throw new Error('Event occurrence with bookings cannot be deleted');
    }

    return await prisma.$transaction(async tx => {
      await tx.event_config.update({
        where: { id: eventConfigId },
        data: {
          is_deleted: true,
          is_active: false,
        },
      });

      const otherActiveConfigs = await tx.event_config.count({
        where: {
          schedule_id: scheduleId,
          is_deleted: false,
        },
      });
      if (otherActiveConfigs === 0) {
        await tx.schedule.update({
          where: { id: scheduleId },
          data: {
            is_deleted: true,
            is_active: false,
          },
        });
      }

      return {
        id: eventConfigId,
        schedule_id: scheduleId,
      };
    });
  }
}
