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

/** Half-open overlap on UTC wall times from `time_slot_range` (same convention as the grid). */
function utcWallTimeRangesOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

function mergeUpdateSchedulerOccurrenceBody(
  existing: {
    name: string | null;
    description: string | null;
    price_card_id: number;
    layout_id: number | null;
    capacity: number | null;
    is_seat_booking_enabled: boolean;
    registration_start_date: Date | null;
    registration_end_date: Date | null;
    is_active: boolean;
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
    price_card_id: body.price_card_id ?? existing.price_card_id,
    layout_id: body.layout_id !== undefined ? body.layout_id : existing.layout_id ?? 0,
    capacity: body.capacity !== undefined ? body.capacity : existing.capacity,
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
  };
}

function extractLayoutTicketClassIds(layoutSeats: unknown): number[] {
  if (!Array.isArray(layoutSeats)) return [];
  const out = new Set<number>();
  for (const rawSeat of layoutSeats) {
    if (!rawSeat || typeof rawSeat !== 'object') continue;
    const seat = rawSeat as Record<string, unknown>;
    const meta =
      seat['sl_meta_data'] && typeof seat['sl_meta_data'] === 'object'
        ? (seat['sl_meta_data'] as Record<string, unknown>)
        : null;

    const rawClass =
      seat['screen_seat_type_id'] ??
      seat['ticket_class_id'] ??
      seat['seat_class_id'] ??
      seat['category'] ??
      meta?.['screen_seat_type_id'] ??
      meta?.['ticket_class_id'] ??
      meta?.['seat_class_id'] ??
      meta?.['category'];
    const classId = Number(rawClass);
    if (Number.isFinite(classId) && classId > 0) {
      out.add(classId);
    }
  }
  return Array.from(out);
}

async function findOrCreateTimeSlotRangeForBusinessUnit(
  tx: Prisma.TransactionClient,
  businessUnitId: number,
  startUtcRef: Date,
  endUtcRef: Date,
): Promise<number> {
  const wantStart = timeDateToHHmmUTC(startUtcRef);
  const wantEnd = timeDateToHHmmUTC(endUtcRef);

  const ranges = await tx.time_slot_range.findMany({
    where: {
      is_deleted: false,
      timeSlotDistributionMappers: {
        some: {
          business_unit_id: businessUnitId,
          location_id: null,
          sub_location_id: null,
          is_deleted: false,
        },
      },
    },
    select: { id: true, start_time: true, end_time: true },
  });

  for (const r of ranges) {
    if (
      timeDateToHHmmUTC(r.start_time) === wantStart &&
      timeDateToHHmmUTC(r.end_time) === wantEnd
    ) {
      return r.id;
    }
  }

  const created = await tx.time_slot_range.create({
    data: {
      start_time: startUtcRef,
      end_time: endUtcRef,
      is_active: true,
      is_deleted: false,
      timeSlotDistributionMappers: {
        create: {
          business_unit_id: businessUnitId,
          location_id: null,
          sub_location_id: null,
          is_active: true,
          is_deleted: false,
        },
      },
    },
    select: { id: true },
  });
  return created.id;
}

async function getOrCreateProductTimeSlotId(
  tx: Prisma.TransactionClient,
  productId: number,
  timeSlotRangeId: number,
): Promise<number> {
  const active = await tx.product_time_slot.findFirst({
    where: {
      product_id: productId,
      time_slot_range_id: timeSlotRangeId,
      is_deleted: false,
    },
    select: { id: true },
  });
  if (active) return active.id;

  const soft = await tx.product_time_slot.findFirst({
    where: {
      product_id: productId,
      time_slot_range_id: timeSlotRangeId,
      is_deleted: true,
    },
    select: { id: true },
  });
  if (soft) {
    await tx.product_time_slot.update({
      where: { id: soft.id },
      data: { is_deleted: false, is_active: true },
    });
    return soft.id;
  }

  const created = await tx.product_time_slot.create({
    data: {
      product_id: productId,
      time_slot_range_id: timeSlotRangeId,
      is_deleted: false,
      is_active: true,
    },
    select: { id: true },
  });
  return created.id;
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
        price_card_id: p.base_price_card_id ?? null,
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
        price_card: {
          select: { name: true },
        },
        layout_id: true,
        layout: {
          select: { label: true },
        },
        // capacity: true,
        is_seat_booking_enabled: true,
        registration_start_date: true,
        registration_end_date: true,
        is_active: true,
          // time_slot: {
          //   select: { start_time: true, end_time: true },
          // },
        product: {
          select: { id: true, business_unit_id: true },
        },
      },
    });

    const out: EventSchedulerConfigRow[] = [];

    for (const ec of rows) {
      // const ts = ec.time_slot;
      // if (!ts) continue;

      const y = ec.start_datetime?.getUTCFullYear() ?? 0;
      const mo = ec.start_datetime?.getUTCMonth() ?? 0 + 1;
      const da = ec.start_datetime?.getUTCDate() ?? 0;
      const dateStr = `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;

      out.push({
        id: ec.id,
        product_id: ec.product_id,
        business_unit_id: ec.product.business_unit_id ?? business_unit_id,
        name: ec.name ?? null,
        description: ec.description ?? null,
        // price_card_id: ec.price_card_id,
        price_card_name: ec.price_card?.name ?? null,
        start_time: timeDateToHHmmUTC(ec.start_datetime ?? new Date()),
        end_time: timeDateToHHmmUTC(ec.start_datetime ?? new Date()),
        layout_id: ec.layout_id ?? null,
        layout_name: ec.layout?.label ?? null,
        date: dateStr,
        // capacity: ec.capacity ?? null,
        is_seat_booking_enabled: ec.is_seat_booking_enabled,
        registration_start_date: ec.registration_start_date
          ? utcDateToYmd(ec.registration_start_date)
          : null,
        registration_end_date: ec.registration_end_date
          ? utcDateToYmd(ec.registration_end_date)
          : null,
        is_active: ec.is_active,
      });
    }

    return out;
  }

  /**
   * Copies every `event_config` on `source_date` for this BU + screen into each
   * `target_date`. Skips when `target_date` is the source day, or when another
   * occurrence already uses this screen on that calendar day with an overlapping
   * `time_slot_range` (any product — same screen cannot double-book wall time).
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
      include: {
        time_slot: { select: { start_time: true, end_time: true } },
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

        const targetDate = utcMidnightFromYmd(targetYmd);

        const existingOnScreenDay = await tx.event_config.findMany({
          where: {
            is_deleted: false,
            is_active: true,
            date: targetDate,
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
          include: {
            time_slot: { select: { start_time: true, end_time: true } },
          },
        });

        const occupiedRanges: { start: Date; end: Date }[] = [];
        for (const row of existingOnScreenDay) {
          const slot = row.time_slot;
          if (!slot) continue;
          occupiedRanges.push({ start: slot.start_time, end: slot.end_time });
        }

        for (const ec of templates) {
          const templateSlot = ec.time_slot;
          if (!templateSlot) {
            skipped_clash += 1;
            continue;
          }
          const t0 = templateSlot.start_time;
          const t1 = templateSlot.end_time;
          if (t1.getTime() <= t0.getTime()) {
            skipped_clash += 1;
            continue;
          }

          const clashes = occupiedRanges.some(({ start, end }) =>
            utcWallTimeRangesOverlap(t0, t1, start, end),
          );
          if (clashes) {
            skipped_clash += 1;
            continue;
          }

          const firstProductPrice = await tx.product_price.findFirst({
            where: { product_id: ec.product_id, is_deleted: false },
            orderBy: { id: 'asc' },
            select: { sale_channel_id: true },
          });
          const scheduleSaleChannelId = firstProductPrice?.sale_channel_id ?? null;

          const productTimeSlotId = await getOrCreateProductTimeSlotId(
            tx,
            ec.product_id,
            ec.time_slot_id,
          );

          const createdSchedule = await tx.schedule.create({
            data: {
              business_unit_id: body.business_unit_id,
              sale_channel_id: scheduleSaleChannelId,
              product_id: ec.product_id,
              date: targetDate,
              days_of_week: scheduleDayCodeFromUtcDate(targetDate),
              time_slots: productTimeSlotId,
              price_card_id: ec.price_card_id,
              is_active: ec.is_active,
              is_deleted: false,
            },
          });

          await tx.event_config.create({
            data: {
              product_id: ec.product_id,
              name: ec.name,
              description: ec.description,
              date: targetDate,
              time_slot_id: ec.time_slot_id,
              price_card_id: ec.price_card_id,
              screen_id: ec.screen_id,
              layout_id: ec.layout_id,
              capacity: ec.capacity,
              is_seat_booking_enabled: ec.is_seat_booking_enabled,
              registration_start_date: ec.registration_start_date,
              registration_end_date: ec.registration_end_date,
              schedule_id: createdSchedule.id,
              is_active: ec.is_active,
              is_deleted: false,
            },
          });

          occupiedRanges.push({ start: t0, end: t1 });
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
   * Creates `event_config` + `schedule` from the event-scheduler v1 dialog, mirroring
   * `ProductService.syncEventConfigs` behaviour: resolves `time_slot_range` by wall time
   * for BU mappers with null location/sublocation, ensures `product_time_slot`, then inserts.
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

    const priceCard = await prisma.price_card.findFirst({
      where: {
        id: body.price_card_id,
        business_unit_id: body.business_unit_id,
        is_deleted: false,
      },
      select: { id: true },
    });
    if (!priceCard) {
      throw new Error('Price card was not found for this business unit');
    }

    const layout_id = body.layout_id ?? null;
    let screen_id: number | null = body.screen_id;

    if (layout_id != null) {
      const layout = await prisma.screen_layout.findFirst({
        where: { id: layout_id, is_deleted: false },
        select: {
          layout_seats: true,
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

      const layoutTicketClassIds = extractLayoutTicketClassIds(layout.layout_seats);
      if (layoutTicketClassIds.length > 0) {
        const rows = await prisma.price_card_class.findMany({
          where: {
            price_card_id: body.price_card_id,
            ticket_class_id: { in: layoutTicketClassIds },
          },
          select: { ticket_class_id: true },
        });
        const covered = new Set(
          rows
            .map(r => Number(r.ticket_class_id))
            .filter(id => Number.isFinite(id) && id > 0),
        );
        const missingClassIds = layoutTicketClassIds.filter(id => !covered.has(id));
        if (missingClassIds.length > 0) {
          const missingClasses = await prisma.ticket_class.findMany({
            where: { id: { in: missingClassIds }, is_deleted: false },
            select: { id: true, name: true },
            orderBy: { id: 'asc' },
          });
          const missingLabel =
            missingClasses.length > 0
              ? missingClasses.map(tc => tc.name?.trim() || `#${tc.id}`).join(', ')
              : missingClassIds.join(', ');
          throw new Error(
            `Selected price card does not include all layout seat classes. Missing classes: ${missingLabel}.`,
          );
        }
      }
    }

    const eventDate = utcMidnightFromYmd(body.date);
    const startUtcRef = utcReferenceDateFromHHmm(body.start_time);
    const endUtcRef = utcReferenceDateFromHHmm(body.end_time);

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

    const firstProductPrice = await prisma.product_price.findFirst({
      where: { product_id: body.product_id, is_deleted: false },
      orderBy: { id: 'asc' },
      select: { sale_channel_id: true },
    });
    const scheduleSaleChannelId = firstProductPrice?.sale_channel_id ?? null;

    return await prisma.$transaction(async tx => {
      const timeSlotRangeId = await findOrCreateTimeSlotRangeForBusinessUnit(
        tx,
        body.business_unit_id,
        startUtcRef,
        endUtcRef,
      );

      const duplicate = await tx.event_config.findFirst({
        where: {
          product_id: body.product_id,
          date: eventDate,
          time_slot_id: timeSlotRangeId,
          is_deleted: false,
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new Error(
          'An occurrence for this product, date, and time window already exists. Adjust the slot or edit the existing occurrence.',
        );
      }

      const productTimeSlotId = await getOrCreateProductTimeSlotId(
        tx,
        body.product_id,
        timeSlotRangeId,
      );

      const scheduleData = {
        business_unit_id: body.business_unit_id,
        sale_channel_id: scheduleSaleChannelId,
        product_id: body.product_id,
        date: eventDate,
        days_of_week: scheduleDayCodeFromUtcDate(eventDate),
        time_slots: productTimeSlotId,
        price_card_id: body.price_card_id,
        is_active: body.is_active ?? true,
        is_deleted: false,
      };

      const createdSchedule = await tx.schedule.create({
        data: scheduleData,
      });

      const name =
        body.name != null && String(body.name).trim() !== ''
          ? String(body.name).trim()
          : null;
      const description =
        body.description != null && String(body.description).trim() !== ''
          ? String(body.description).trim()
          : null;

      const ec = await tx.event_config.create({
        data: {
          product_id: body.product_id,
          name,
          description,
          date: eventDate,
          time_slot_id: timeSlotRangeId,
          price_card_id: body.price_card_id,
          screen_id,
          layout_id,
          capacity: body.capacity ?? null,
          is_seat_booking_enabled: body.is_seat_booking_enabled ?? false,
          registration_start_date,
          registration_end_date,
          schedule_id: createdSchedule.id,
          is_active: body.is_active ?? true,
          is_deleted: false,
        },
        select: { id: true },
      });

      return {
        id: ec.id,
        time_slot_range_id: timeSlotRangeId,
        schedule_id: createdSchedule.id,
      };
    });
  }

  /**
   * Updates an existing `event_config` and its linked `schedule`, reusing the same
   * time-slot resolution and `product_time_slot` rules as {@link createSchedulerOccurrence}.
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
        price_card_id: existingEc.price_card_id,
        layout_id: existingEc.layout_id,
        capacity: existingEc.capacity,
        is_seat_booking_enabled: existingEc.is_seat_booking_enabled,
        registration_start_date: existingEc.registration_start_date,
        registration_end_date: existingEc.registration_end_date,
        is_active: existingEc.is_active,
      },
      body,
    );

    const priceCard = await prisma.price_card.findFirst({
      where: {
        id: merged.price_card_id,
        business_unit_id: merged.business_unit_id,
        is_deleted: false,
      },
      select: { id: true },
    });
    if (!priceCard) {
      throw new Error('Price card was not found for this business unit');
    }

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

    const eventDate = utcMidnightFromYmd(merged.date);
    const startUtcRef = utcReferenceDateFromHHmm(merged.start_time);
    const endUtcRef = utcReferenceDateFromHHmm(merged.end_time);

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

    const firstProductPrice = await prisma.product_price.findFirst({
      where: { product_id: merged.product_id, is_deleted: false },
      orderBy: { id: 'asc' },
      select: { sale_channel_id: true },
    });
    const scheduleSaleChannelId = firstProductPrice?.sale_channel_id ?? null;

    const scheduleId = existingEc.schedule_id;
    if (!scheduleId) {
      throw new Error('This occurrence has no linked schedule record; fix data or recreate it.');
    }

    return await prisma.$transaction(async tx => {
      const timeSlotRangeId = await findOrCreateTimeSlotRangeForBusinessUnit(
        tx,
        merged.business_unit_id,
        startUtcRef,
        endUtcRef,
      );

      const duplicate = await tx.event_config.findFirst({
        where: {
          id: { not: eventConfigId },
          product_id: merged.product_id,
          date: eventDate,
          time_slot_id: timeSlotRangeId,
          is_deleted: false,
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new Error(
          'Another occurrence for this product already uses this date and time window.',
        );
      }

      const productTimeSlotId = await getOrCreateProductTimeSlotId(
        tx,
        merged.product_id,
        timeSlotRangeId,
      );

      const scheduleData = {
        business_unit_id: merged.business_unit_id,
        sale_channel_id: scheduleSaleChannelId,
        product_id: merged.product_id,
        date: eventDate,
        days_of_week: scheduleDayCodeFromUtcDate(eventDate),
        time_slots: productTimeSlotId,
        price_card_id: merged.price_card_id,
        is_active: merged.is_active ?? true,
        is_deleted: false,
      };

      await tx.schedule.update({
        where: { id: scheduleId },
        data: scheduleData,
      });

      const name =
        merged.name != null && String(merged.name).trim() !== ''
          ? String(merged.name).trim()
          : null;
      const description =
        merged.description != null && String(merged.description).trim() !== ''
          ? String(merged.description).trim()
          : null;

      await tx.event_config.update({
        where: { id: eventConfigId },
        data: {
          name,
          description,
          date: eventDate,
          time_slot_id: timeSlotRangeId,
          price_card_id: merged.price_card_id,
          screen_id,
          layout_id,
          capacity: merged.capacity ?? null,
          is_seat_booking_enabled: merged.is_seat_booking_enabled ?? false,
          registration_start_date,
          registration_end_date,
          is_active: merged.is_active ?? true,
          is_deleted: false,
        },
      });

      return {
        id: eventConfigId,
        time_slot_range_id: timeSlotRangeId,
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
        date: true,
        schedule_id: true,
        time_slot: {
          select: {
            start_time: true,
          },
        },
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

    const startDateTime = new Date(existingEc.date);
    const startTime = existingEc.time_slot?.start_time
      ? new Date(existingEc.time_slot.start_time)
      : null;
    if (startTime && !Number.isNaN(startTime.getTime())) {
      startDateTime.setUTCHours(startTime.getUTCHours(), startTime.getUTCMinutes(), 0, 0);
    } else {
      startDateTime.setUTCHours(23, 59, 59, 999);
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
