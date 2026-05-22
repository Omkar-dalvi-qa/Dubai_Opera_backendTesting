import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { AppError } from '@/middleware/errorHandler';
import { resolveScheduleAccess } from '@/modules/v1/external-new/utils/schedule-sale-channel-access';
import { reservation_item_seat_status } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/client';

type BlockedSeatEntry = {
  seat_id: string;
  blocked_at: Date;
  blocked_by: 'system' | 'user';
  blocked_reason: string;
};

function buildSeatSlotKeyFromSeat(
  seat: {
    seat_id: string;
    row?: number | null;
    name?: string | null;
    col?: number | null;
    zone_id?: string | null;
  },
  chartId: string,
): string {
  const rawLabel = String(seat.name ?? '').trim();
  const normalizedLabel = rawLabel.replace(/^([A-Za-z]+)[\s_-]+(\d+)$/, '$1$2').trim();
  const m = normalizedLabel.match(/^([A-Za-z]+)(\d+)$/);
  const seat_row = m?.[1] ? String(m[1]).toUpperCase() : seat.row != null ? String(seat.row) : '';
  const seat_number = m?.[2] ? String(m[2]) : seat.col != null ? String(seat.col) : rawLabel;
  const zone_id = String(seat.zone_id ?? '').trim();
  const layout_seat_id = String(seat.seat_id ?? '').trim();
  return layout_seat_id
    ? `${chartId}|${zone_id}|${seat_row}|${seat_number}|${layout_seat_id}`
    : `${chartId}|${zone_id}|${seat_row}|${seat_number}`;
}

function resolveLayoutSeatId(
  line: { layout_seat_id: string | null; seat_slot_key: string },
  seatIdBySlotKey: Map<string, string>,
): string {
  let seatId = String(line.layout_seat_id ?? '').trim();
  if (seatId) return seatId;

  const slotKey = String(line.seat_slot_key ?? '').trim();
  seatId = seatIdBySlotKey.get(slotKey) ?? '';
  if (seatId) return seatId;

  const parts = slotKey.split('|');
  if (parts.length >= 5) {
    return String(parts[4] ?? '').trim();
  }
  return '';
}

function seatStatusRank(status: reservation_item_seat_status): number {
  if (status === reservation_item_seat_status.SOLD) return 3;
  if (status === reservation_item_seat_status.RESERVED) return 2;
  return 1;
}

function blockedReasonFromStatus(status: reservation_item_seat_status): string {
  if (status === reservation_item_seat_status.SOLD) return 'sold';
  if (status === reservation_item_seat_status.RESERVED) return 'reserved';
  return 'hold';
}

function pickScheduleScopedEntry<T extends { schedule_id: number | null }>(
  entries: T[],
  scheduleId: number,
): T | undefined {
  if (!entries.length) return undefined;
  const forSchedule = entries.find(e => e.schedule_id === scheduleId);
  if (forSchedule) return forSchedule;
  return entries[0] as T;
}

function dedupeSeatsForSchedule<T extends { seat_id: string; schedule_id: number | null }>(
  seats: T[],
  scheduleId: number,
): T[] {
  const bySeatId = new Map<string, T[]>();
  const withoutSeatId: T[] = [];

  for (const seat of seats) {
    const seatId = String(seat.seat_id ?? '').trim();
    if (!seatId) {
      withoutSeatId.push(seat);
      continue;
    }
    const group = bySeatId.get(seatId) ?? [];
    group.push(seat);
    bySeatId.set(seatId, group);
  }

  const deduped = Array.from(bySeatId.values()).map(group =>
    pickScheduleScopedEntry(group, scheduleId),
  );
  return [...withoutSeatId, ...(deduped.filter(Boolean) as T[])];
}

function dedupeGeometryForSchedule<T extends { geometry_id: string; schedule_id: number | null }>(
  geometry: T[],
  scheduleId: number,
): T[] {
  const byGeometryId = new Map<string, T[]>();

  for (const entry of geometry) {
    const geometryId = String(entry.geometry_id ?? '').trim();
    if (!geometryId) continue;
    const group = byGeometryId.get(geometryId) ?? [];
    group.push(entry);
    byGeometryId.set(geometryId, group);
  }

  return Array.from(byGeometryId.values())
    .map(group => pickScheduleScopedEntry(group, scheduleId))
    .filter(Boolean) as T[];
}

export class SeatLayoutService {
  async getSeatLayoutPublicNew(req: AuthenticatedRequest, scheduleId: number): Promise<any> {
    const schedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        start_datetime: true,
        business_unit: {
          select: {
            country: {
              select: {
                currency: {
                  select: {
                    code: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!schedule) {
      throw new AppError('Schedule not found', 404);
    }

    if (!req.posSession?.sale_channel_id) {
      throw new AppError('Sale channel not found', 404);
    }

    const accessCtx = {
      saleChannelId: req.posSession?.sale_channel_id,
    };

    const { scheduleIdsUsingOverrides } = await resolveScheduleAccess([scheduleId], accessCtx);

    // if (!allowedScheduleIds.has(scheduleId)) {
    //   throw new AppError('Schedule not available for this distributor', 404);
    // }

    const usesScheduleSaleChannelOverrides = scheduleIdsUsingOverrides.has(scheduleId);

    const eventConfigRecord = await prisma.event_config.findFirst({
      where: {
        schedule_id: scheduleId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        is_seat_booking_enabled: true,
        product_id: true,
        layout: {
          select: {
            chart_id: true,
          },
        },
      },
    });

    if (!eventConfigRecord) {
      throw new Error('Schedule no found');
    }

    if (!eventConfigRecord.is_seat_booking_enabled) {
      throw new Error('No seat layout available for this schedule');
    }

    const layoutChartId = String(eventConfigRecord.layout?.chart_id ?? '').trim();
    // const eventConfigId = eventConfigRecord.id;

    const layoutRecord = await prisma.screen_layout.findFirst({
      where: {
        chart_id: layoutChartId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        seats: {
          where: {
            is_deleted: false,
            is_active: true,
            OR: [{ schedule_id: scheduleId }, { schedule_id: null }],
          },
          select: {
            id: true,
            row: true,
            name: true,
            col: true,
            ticket_class_id: true,
            status: true,
            group_id: true,
            reserve_type_id: true,
            seat_id: true,
            Xposition: true,
            Yposition: true,
            rotation: true,
            is_table_seat: true,
            is_round: true,
            zone_id: true,
            zone_name: true,
            gate_id: true,
            gate_name: true,
            seat_type: true,
            is_standing_section: true,
            standing_id: true,
            standing_name: true,
            schedule_id: true,
          },
        },
      },
    });

    if (!layoutRecord) {
      throw new AppError('Layout not found for this schedule', 404);
    }

    const geometry = await prisma.layout_geometry.findMany({
      where: {
        screen_layout_id: layoutRecord.id,
        OR: [{ schedule_id: scheduleId }, { schedule_id: null }],
      },
      select: {
        id: true,
        geometry_id: true,
        type: true,
        geometry: true,
        schedule_id: true,
      },
    });

    const seatsForSchedule = dedupeSeatsForSchedule(layoutRecord.seats, scheduleId);
    const geometryForSchedule = dedupeGeometryForSchedule(geometry, scheduleId);

    const eventPricingRecords = await prisma.event_pricing.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        product_id: eventConfigRecord.product_id,
        eventPricingVouchers: { none: {} },
        eventPricingSchedules: {
          some: {
            schedule_id: scheduleId,
            is_active: true,
            is_deleted: false,
          },
        },
        ...(!usesScheduleSaleChannelOverrides && {
          eventPricingSaleChannels: {
            some: {
              sale_channel_id: accessCtx.saleChannelId,
              is_active: true,
              is_deleted: false,
            },
          },
        }),
      },
      select: {
        id: true,
        price: true,
        det_section: true,
        ticket_class: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
      },
    });

    const classPricingMap = new Map<
      number,
      {
        class_id: number;
        class_name: string | null;
        class_color: string | null;
        price: Decimal;
        price_variants: {
          name: string;
          price: Decimal;
        }[];
      }
    >();

    eventPricingRecords.forEach(ep => {
      const ticketClassId = ep.ticket_class?.id;

      if (!ticketClassId) return;

      if (!classPricingMap.has(ticketClassId)) {
        classPricingMap.set(ticketClassId, {
          class_id: ticketClassId,
          class_name: ep.ticket_class?.name ?? null,
          class_color: ep.ticket_class?.color ?? null,
          price: ep.price,
          price_variants: [],
        });
      }

      classPricingMap.get(ticketClassId)?.price_variants.push({
        name: ep.det_section ?? '',
        price: ep.price,
      });
    });

    const class_pricing = Array.from(classPricingMap.values());

    const seatIdBySlotKey = new Map<string, string>();
    for (const seat of seatsForSchedule) {
      const seatId = String(seat.seat_id ?? '').trim();
      if (!seatId) continue;
      const slotKey = buildSeatSlotKeyFromSeat(seat, layoutChartId);
      if (slotKey) seatIdBySlotKey.set(slotKey, seatId);
    }

    const heldReservationSeatLines = await prisma.reservation_item.findMany({
      where: {
        schedule_id: scheduleId,
        is_deleted: false,
        seat_slot_key: { not: '' },
        reservation: { is_deleted: false },
        OR: [
          { seat_status: reservation_item_seat_status.SOLD },
          { seat_status: reservation_item_seat_status.RESERVED },
          {
            seat_status: reservation_item_seat_status.HOLD,
            seat_release_time: { gt: new Date() },
          },
        ],
      },
      select: {
        seat_slot_key: true,
        layout_seat_id: true,
        seat_status: true,
        created_at: true,
        reservation: {
          select: {
            user_id: true,
            external_distributor_id: true,
          },
        },
      },
    });

    const blockedSeatById = new Map<string, BlockedSeatEntry>();
    const statusBySeatId = new Map<string, reservation_item_seat_status>();

    for (const line of heldReservationSeatLines) {
      const status = line.seat_status;
      if (!status) continue;

      const seatId = resolveLayoutSeatId(line, seatIdBySlotKey);
      if (!seatId) continue;

      const prev = statusBySeatId.get(seatId);
      if (prev && seatStatusRank(status) < seatStatusRank(prev)) continue;

      statusBySeatId.set(seatId, status);
      blockedSeatById.set(seatId, {
        seat_id: seatId,
        blocked_at: line.created_at,
        blocked_by:
          line.reservation?.user_id != null || line.reservation?.external_distributor_id != null
            ? 'user'
            : 'system',
        blocked_reason: blockedReasonFromStatus(status),
      });
    }

    const blocked_seats = Array.from(blockedSeatById.values());

    const dataToSend = {
      layout_id: layoutRecord.id,
      chart_id: layoutChartId,
      schedule_id: scheduleId,
      event_config_id: eventConfigRecord.id,
      currency_code: schedule?.business_unit?.country?.currency?.code,
      seats: seatsForSchedule,
      geometry: geometryForSchedule.map(g => ({
        type: g.type,
        geometry: g.geometry,
      })),
      seat_classes: class_pricing,
      blocked_seats: blocked_seats,
    };

    return dataToSend;
  }
}
