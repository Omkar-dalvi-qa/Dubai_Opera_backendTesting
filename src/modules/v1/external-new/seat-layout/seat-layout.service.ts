import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import { ExternalRequest } from '@/middleware/externalAuth';
import { ScheduleService } from '@/modules/v1/pos/schedule/schedule.service';
import { resolveScheduleAccess } from '@/modules/v1/external-new/utils/schedule-sale-channel-access';
import { reservation_item_seat_status, seat_status, seat_type } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/client';
import moment from 'moment';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';

type SeatLayoutLogContext = {
  operation: string;
  distributorId?: number;
  scheduleId?: number;
  eventConfigId?: number;
  layoutChartId?: string;
  businessUnitId?: number;
};

function logSeatLayoutFetched(ctx: SeatLayoutLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'external_seat_layout_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.scheduleId != null ? { scheduleId: ctx.scheduleId } : {}),
      ...(ctx.eventConfigId != null ? { eventConfigId: ctx.eventConfigId } : {}),
      ...(ctx.layoutChartId ? { layoutChartId: ctx.layoutChartId } : {}),
      ...(ctx.businessUnitId != null ? { businessUnitId: ctx.businessUnitId } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'External seat layout fetched',
  );
}

function logSeatLayoutFailed(ctx: SeatLayoutLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_seat_layout_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.scheduleId != null ? { scheduleId: ctx.scheduleId } : {}),
      ...(ctx.eventConfigId != null ? { eventConfigId: ctx.eventConfigId } : {}),
      ...(ctx.layoutChartId ? { layoutChartId: ctx.layoutChartId } : {}),
      ...(ctx.businessUnitId != null ? { businessUnitId: ctx.businessUnitId } : {}),
      err: error,
    },
    'External seat layout failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'seat-layout.service',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.scheduleId != null ? { scheduleId: ctx.scheduleId } : {}),
    ...(ctx.eventConfigId != null ? { eventConfigId: ctx.eventConfigId } : {}),
    ...(ctx.layoutChartId ? { layoutChartId: ctx.layoutChartId } : {}),
    ...(ctx.businessUnitId != null ? { businessUnitId: ctx.businessUnitId } : {}),
  });
}

const scheduleService = new ScheduleService();

type BlockedSeatEntry = {
  seat_id: string;
  layout_seat_id?: string | null;
  blocked_at: Date;
  blocked_by: 'system' | 'user';
  blocked_reason: string;
  blocked_until?: string | null;
  blocked_type_code?: string | null;
  sale_channel_id?: number | null;
  sale_channel_code?: string | null;
  sale_channel_name?: string | null;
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

type LayoutSeatWithZone = {
  id?: number;
  row?: number | null;
  name?: string | null;
  col?: number | null;
  ticket_class_id: number | null;
  status?: seat_status | null;
  group_id?: number | null;
  reserve_type_id?: number | null;
  seat_id: string;
  Xposition: number | null;
  Yposition: number | null;
  rotation?: number | null;
  is_table_seat?: boolean | null;
  is_round?: boolean | null;
  zone_id: string | null;
  zone_name: string | null;
  gate_id?: string | null;
  gate_name?: string | null;
  seat_type?: seat_type | null;
  is_standing_section: boolean | null;
  standing_id: string | null;
  standing_name: string | null;
  seat_group_id?: string | null;
  schedule_id?: number | null;
  blocked_until?: Date | null;
  blocked_type_id?: number | null;
  blocked_type?: { code: string | null; name: string | null } | null;
  sale_channel_id?: number | null;
  sale_channel?: { code: string | null; name: string | null } | null;
};

function isBlockedSeatEligibleForChannel(
  seat: {
    sale_channel_id?: number | null;
    sale_channel?: { code?: string | null; name?: string | null } | null;
  },
  saleChannelId: number | null,
  saleChannelCode: string | null,
): boolean {
  if (saleChannelId == null) return false;
  if (seat.sale_channel_id === saleChannelId) return true;
  if (
    saleChannelCode != null &&
    seat.sale_channel?.code &&
    String(seat.sale_channel.code).trim().toUpperCase() === String(saleChannelCode).trim().toUpperCase()
  ) {
    return true;
  }
  return false;
}

type ZoneArea = {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

function strOrNull(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s || null;
}

function mergeLayoutSeatsForSchedule<T extends { seat_id: string; schedule_id?: number | null }>(
  seats: T[],
  scheduleId: number,
): T[] {
  const master = seats.filter(s => s.schedule_id == null);
  const overrides = seats.filter(s => s.schedule_id === scheduleId);
  const byKey = new Map(master.map(s => [s.seat_id, s]));
  for (const s of overrides) {
    byKey.set(s.seat_id, s);
  }
  return Array.from(byKey.values());
}

function mergeLayoutGeometryForSchedule<
  T extends { geometry_id: string | null; schedule_id: number | null },
>(rows: T[], scheduleId: number): T[] {
  const master = rows.filter(g => g.schedule_id == null);
  const overrides = rows.filter(g => g.schedule_id === scheduleId);
  const byKey = new Map(master.map(g => [String(g.geometry_id), g]));
  for (const g of overrides) {
    byKey.set(String(g.geometry_id), g);
  }
  return Array.from(byKey.values());
}

function buildZoneAreasFromGeometry(geometry: { type: string; geometry: unknown }[]): ZoneArea[] {
  const areas: ZoneArea[] = [];
  for (const row of geometry) {
    const geo =
      row.geometry && typeof row.geometry === 'object'
        ? (row.geometry as Record<string, unknown>)
        : null;
    if (!geo) continue;
    const zoneName = strOrNull(geo['zoneName']);
    if (!zoneName) continue;
    const x = Number(geo['x']);
    const y = Number(geo['y']);
    const radius = Number(geo['radius']);
    const width = Number(geo['width'] ?? (Number.isFinite(radius) ? radius * 2 : 0));
    const height = Number(geo['height'] ?? (Number.isFinite(radius) ? radius * 2 : 0));
    if (!Number.isFinite(x) || !Number.isFinite(y) || width <= 0 || height <= 0) continue;
    areas.push({
      id: strOrNull(geo['id']) ?? zoneName,
      name: zoneName,
      x,
      y,
      width,
      height,
    });
  }
  return areas;
}

function findZoneForSeatPosition(
  x: number | null | undefined,
  y: number | null | undefined,
  areas: ZoneArea[],
): { id: string; name: string } | null {
  if (x == null || y == null) return null;
  const px = Number(x);
  const py = Number(y);
  if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
  for (let i = areas.length - 1; i >= 0; i--) {
    const area = areas[i]!;
    if (px >= area.x && px <= area.x + area.width && py >= area.y && py <= area.y + area.height) {
      return { id: area.id, name: area.name };
    }
  }
  return null;
}

function enrichSeatZones<T extends LayoutSeatWithZone>(seats: T[], zoneAreas: ZoneArea[]): T[] {
  return seats.map(seat => {
    let zone_id = strOrNull(seat.zone_id);
    let zone_name = strOrNull(seat.zone_name);

    if (!zone_name && seat.is_standing_section) {
      zone_name = strOrNull(seat.standing_name);
      zone_id = zone_id ?? strOrNull(seat.standing_id);
    }

    if (!zone_name) {
      const hit = findZoneForSeatPosition(seat.Xposition, seat.Yposition, zoneAreas);
      if (hit) {
        zone_id = zone_id ?? hit.id;
        zone_name = hit.name;
      }
    }

    return { ...seat, zone_id, zone_name };
  });
}

function finalizeLayoutSeats<T extends LayoutSeatWithZone>(
  seats: T[],
  scheduleId: number,
  geometry: { type: string; geometry: unknown }[],
): Omit<T, 'schedule_id'>[] {
  const merged = mergeLayoutSeatsForSchedule(seats, scheduleId);
  const zoneAreas = buildZoneAreasFromGeometry(geometry);
  return enrichSeatZones(merged, zoneAreas).map(({ schedule_id: _scheduleId, ...seat }) => seat);
}

function shapeBasicSeatResponse(
  seat: {
    id: number;
    row: number | null;
    name: string | null;
    col: number | null;
    ticket_class_id: number | null;
    status: seat_status | null;
    reserve_type_id: number | null;
    seat_id: string;
    is_table_seat: boolean | null;
    is_round: boolean | null;
    zone_id: string | null;
    zone_name: string | null;
    gate_id: string | null;
    gate_name: string | null;
    seat_type: seat_type | null;
    is_standing_section: boolean | null;
    standing_id: string | null;
    standing_name: string | null;
    seat_group_id: string | null;
  },
  screenLayoutId: number,
) {
  const statusMap: Record<seat_status, number> = {
    [seat_status.AVAILABLE]: 0,
    [seat_status.HOLD]: 1,
    [seat_status.BOOKED]: 2,
    [seat_status.RESERVED]: 3,
    [seat_status.BLOCKED]: 4,
    [seat_status.HIDDEN]: 5,
  };
  const status = seat.status == null ? 0 : (statusMap[seat.status] ?? 0);

  return {
    id: seat.id,
    screen_layout_id: screenLayoutId,
    row: seat.row ?? 0,
    name: seat.name ?? '',
    col: seat.col ?? 0,
    ticket_class_id: seat.ticket_class_id ?? 0,
    status,
    reserve_type_id: seat.reserve_type_id,
    seat_id: seat.seat_id,
    is_table_seat: seat.is_table_seat,
    is_round: seat.is_round ?? false,
    zone_id: seat.zone_id,
    zone_name: seat.zone_name,
    gate_id: seat.gate_id,
    gate_name: seat.gate_name,
    seat_type: seat.seat_type ?? seat_type.NORMAL,
    is_standing_section: Boolean(seat.is_standing_section),
    standing_id: seat.standing_id,
    standing_name: seat.standing_name,
    seat_group_id: seat.seat_group_id?.trim() || null,
    is_active: true,
    is_deleted: false,
  };
}

function shapeBasicSeatClassResponse(entry: {
  class_id: number;
  class_name: string | null;
  class_color: string | null;
  price: Decimal;
  price_variants: { name: string; price: Decimal }[];
}) {
  return {
    class_id: entry.class_id,
    class_name: entry.class_name ?? '',
    class_color: entry.class_color,
    price: entry.price.toString(),
    price_variants: entry.price_variants.map(v => ({
      name: v.name,
      price: v.price.toString(),
    })),
  };
}

function shapeBasicBlockedSeatResponse(entry: BlockedSeatEntry) {
  return {
    seat_id: entry.seat_id,
    blocked_at: entry.blocked_at,
    blocked_by: entry.blocked_by,
    blocked_reason: entry.blocked_reason,
  };
}

const layoutSeatSelect = {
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
  seat_group_id: true,
  schedule_id: true,
  blocked_until: true,
  blocked_type_id: true,
  blocked_type: { select: { code: true, name: true } },
  sale_channel_id: true,
  sale_channel: { select: { code: true, name: true } },
} as const;

export class SeatLayoutService {
  async getSeatLayoutPublicNew(req: ExternalRequest, scheduleId: number): Promise<any> {
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatLayoutPublicNew',
      distributorId: req.distributor?.id,
      scheduleId,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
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

    const allowedDaysSet = new Set(
      (req.distributor.allowed_days_of_week ?? []).map(d => String(d).trim().toUpperCase()),
    );
    if (allowedDaysSet.size > 0) {
      if (!schedule.start_datetime) {
        throw new Error('Schedule is not available for this distributor today');
      }
      const day = moment(schedule.start_datetime).format('ddd').toUpperCase();
      if (!allowedDaysSet.has(day)) {
        throw new Error('Schedule is not available for this distributor today');
      }
    }

    const accessCtx = {
      saleChannelId: req.distributor.sale_channel.id,
      distributorId: req.distributor.id,
    };
    const { scheduleIdsUsingOverrides, allowedScheduleIds } = await resolveScheduleAccess(
      [scheduleId],
      accessCtx,
    );

    if (!allowedScheduleIds.has(scheduleId)) {
      throw new AppError('Schedule not available for this distributor', 404);
    }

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
    ctx.layoutChartId = layoutChartId || undefined;
    ctx.eventConfigId = eventConfigRecord.id;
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
          select: layoutSeatSelect,
        },
      },
    });

    if (!layoutRecord) {
      throw new AppError('Layout not found for this schedule', 404);
    }

    const geometryRows = await prisma.layout_geometry.findMany({
      where: {
        screen_layout_id: layoutRecord.id,
        is_deleted: false,
        is_active: true,
        OR: [{ schedule_id: scheduleId }, { schedule_id: null }],
      },
      select: {
        id: true,
        type: true,
        geometry: true,
        geometry_id: true,
        schedule_id: true,
      },
    });
    const geometry = mergeLayoutGeometryForSchedule(geometryRows, scheduleId);

    const eventPricingRecords = await prisma.event_pricing.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        product_id: eventConfigRecord.product_id,
        eventPricingVouchers: {
          none: {
            is_active: true,
            is_deleted: false,
          },
        },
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
              distributor_ids: { array_contains: [accessCtx.distributorId] },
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
    const seatsForResponse = finalizeLayoutSeats(layoutRecord.seats, scheduleId, geometry);

    const seatIdBySlotKey = new Map<string, string>();
    for (const seat of seatsForResponse) {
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

    const clientSaleChannelCode = req.distributor.sale_channel.code;
    for (const seat of seatsForResponse) {
      if (seat.status === seat_status.BLOCKED) {
        const isExpired = seat.blocked_until && new Date(seat.blocked_until) < new Date();
        const isEligible = isBlockedSeatEligibleForChannel(seat, accessCtx.saleChannelId, clientSaleChannelCode);

        if (isExpired || isEligible) {
          seat.status = seat_status.AVAILABLE;
        } else {
          const seatId = String(seat.seat_id ?? '').trim();
          if (seatId && !blockedSeatById.has(seatId)) {
            blockedSeatById.set(seatId, {
              seat_id: seatId,
              layout_seat_id: seatId,
              blocked_at: new Date(),
              blocked_by: 'system',
              blocked_reason: 'blocked',
              blocked_until: seat.blocked_until ? seat.blocked_until.toISOString() : null,
              blocked_type_code: seat.blocked_type?.code ?? null,
              sale_channel_id: seat.sale_channel_id ?? null,
              sale_channel_code: seat.sale_channel?.code ?? null,
              sale_channel_name: seat.sale_channel?.name ?? null,
            });
          }
        }
      }
    }

    const blocked_seats = Array.from(blockedSeatById.values());

    const dataToSend = {
      // layout_id: layoutRecord.id,
      // chart_id: layoutChartId,
      schedule_id: scheduleId,
      // event_config_id: eventConfigId,
      currency_code: schedule?.business_unit?.country?.currency?.code,
      seats: seatsForResponse,
      geometry: geometry.map(g => ({
        type: g.type,
        geometry: g.geometry,
      })),
      seat_classes: class_pricing,
      blocked_seats: blocked_seats,
    };

    logSeatLayoutFetched(ctx, seatsForResponse.length);
    return dataToSend;
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      throw error;
    }
  }

  async getSeatLayoutPublicNewByScheduleId(req: ExternalRequest, scheduleId: number): Promise<any> {
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatLayoutPublicNewByScheduleId',
      distributorId: req.distributor?.id,
      scheduleId,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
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

    const allowedDaysSet = new Set(
      (req.distributor.allowed_days_of_week ?? []).map(d => String(d).trim().toUpperCase()),
    );
    if (allowedDaysSet.size > 0) {
      if (!schedule.start_datetime) {
        throw new Error('Schedule is not available for this distributor today');
      }
      const day = moment(schedule.start_datetime).format('ddd').toUpperCase();
      if (!allowedDaysSet.has(day)) {
        throw new Error('Schedule is not available for this distributor today');
      }
    }

    const accessCtx = {
      saleChannelId: req.distributor.sale_channel.id,
      distributorId: req.distributor.id,
    };
    const { scheduleIdsUsingOverrides, allowedScheduleIds } = await resolveScheduleAccess(
      [scheduleId],
      accessCtx,
    );

    if (!allowedScheduleIds.has(scheduleId)) {
      throw new AppError('Schedule not available for this distributor', 404);
    }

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
    ctx.layoutChartId = layoutChartId || undefined;
    ctx.eventConfigId = eventConfigRecord.id;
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
          select: layoutSeatSelect,
        },
      },
    });

    if (!layoutRecord) {
      throw new AppError('Layout not found for this schedule', 404);
    }

    const geometryRows = await prisma.layout_geometry.findMany({
      where: {
        screen_layout_id: layoutRecord.id,
        is_deleted: false,
        is_active: true,
        OR: [{ schedule_id: scheduleId }, { schedule_id: null }],
      },
      select: {
        type: true,
        geometry: true,
        geometry_id: true,
        schedule_id: true,
      },
    });
    const geometry = mergeLayoutGeometryForSchedule(geometryRows, scheduleId);

    const eventPricingRecords = await prisma.event_pricing.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        product_id: eventConfigRecord.product_id,
        eventPricingVouchers: {
          none: {
            is_active: true,
            is_deleted: false,
          },
        },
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
              distributor_ids: { array_contains: [accessCtx.distributorId] },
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
    const seatsForResponse = finalizeLayoutSeats(layoutRecord.seats, scheduleId, geometry);

    const seatIdBySlotKey = new Map<string, string>();
    for (const seat of seatsForResponse) {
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

    const clientSaleChannelCode = req.distributor.sale_channel.code;
    for (const seat of seatsForResponse) {
      if (seat.status === seat_status.BLOCKED) {
        const isExpired = seat.blocked_until && new Date(seat.blocked_until) < new Date();
        const isEligible = isBlockedSeatEligibleForChannel(seat, accessCtx.saleChannelId, clientSaleChannelCode);

        if (isExpired || isEligible) {
          seat.status = seat_status.AVAILABLE;
        } else {
          const seatId = String(seat.seat_id ?? '').trim();
          if (seatId && !blockedSeatById.has(seatId)) {
            blockedSeatById.set(seatId, {
              seat_id: seatId,
              layout_seat_id: seatId,
              blocked_at: new Date(),
              blocked_by: 'system',
              blocked_reason: 'blocked',
              blocked_until: seat.blocked_until ? seat.blocked_until.toISOString() : null,
              blocked_type_code: seat.blocked_type?.code ?? null,
              sale_channel_id: seat.sale_channel_id ?? null,
              sale_channel_code: seat.sale_channel?.code ?? null,
              sale_channel_name: seat.sale_channel?.name ?? null,
            });
          }
        }
      }
    }

    const blocked_seats = Array.from(blockedSeatById.values());

    const dataToSend = {
      // layout_id: layoutRecord.id,
      // chart_id: layoutChartId,
      schedule_id: scheduleId,
      // event_config_id: eventConfigId,
      currency_code: schedule?.business_unit?.country?.currency?.code,
      seats: seatsForResponse,
      seat_classes: class_pricing,
      blocked_seats: blocked_seats,
    };

    logSeatLayoutFetched(ctx, seatsForResponse.length);
    return dataToSend;
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      throw error;
    }
  }

  async getSeatPrice(req: ExternalRequest) {
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatPrice',
      distributorId: req.distributor?.id,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const data = req.body;

    const payload = {
      price_card_id: data.price_card_id,
      ticket_class_id: data.ticket_class_id,
    };

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];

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

    logSeatLayoutFetched(ctx, Array.isArray(rows) ? rows.length : undefined);
    return rows;
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      throw error;
    }
  }

  async getSeatLayoutBasic(req: ExternalRequest, scheduleId: number) {
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatLayoutBasic',
      distributorId: req.distributor?.id,
      scheduleId,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const schedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        start_datetime: true,
      },
    });

    if (!schedule) {
      throw new AppError('Schedule not found', 404);
    }

    const allowedDaysSet = new Set(
      (req.distributor.allowed_days_of_week ?? []).map(d => String(d).trim().toUpperCase()),
    );
    if (allowedDaysSet.size > 0) {
      if (!schedule.start_datetime) {
        throw new Error('Schedule is not available for this distributor today');
      }
      const day = moment(schedule.start_datetime).format('ddd').toUpperCase();
      if (!allowedDaysSet.has(day)) {
        throw new Error('Schedule is not available for this distributor today');
      }
    }

    const accessCtx = {
      saleChannelId: req.distributor.sale_channel.id,
      distributorId: req.distributor.id,
    };
    const { scheduleIdsUsingOverrides, allowedScheduleIds } = await resolveScheduleAccess(
      [scheduleId],
      accessCtx,
    );

    if (!allowedScheduleIds.has(scheduleId)) {
      throw new AppError('Schedule not available for this distributor', 404);
    }

    const usesScheduleSaleChannelOverrides = scheduleIdsUsingOverrides.has(scheduleId);

    const eventConfig = await prisma.event_config.findFirst({
      where: {
        schedule_id: scheduleId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        is_seat_booking_enabled: true,
        product_id: true,
        layout: {
          select: {
            chart_id: true,
          },
        },
      },
    });

    if (!eventConfig) {
      throw new Error('Schedule no found');
    }

    if (!eventConfig.is_seat_booking_enabled) {
      throw new Error('No seat layout available for this schedule');
    }

    const layoutChartId = String(eventConfig.layout?.chart_id ?? '').trim();
    ctx.layoutChartId = layoutChartId || undefined;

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
            reserve_type_id: true,
            seat_id: true,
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
            seat_group_id: true,
            schedule_id: true,
          },
        },
      },
    });

    if (!layoutRecord) {
      throw new AppError('Layout not found for this schedule', 404);
    }

    type BasicSeatRow = (typeof layoutRecord.seats)[number];
    const masterSeats = layoutRecord.seats.filter(s => s.schedule_id == null);
    const scheduleSeats = layoutRecord.seats.filter(s => s.schedule_id === scheduleId);
    const seatByKey = new Map(masterSeats.map(s => [s.seat_id, s]));
    for (const s of scheduleSeats) {
      seatByKey.set(s.seat_id, s);
    }
    const mergedSeats = Array.from(seatByKey.values());

    const seats = mergedSeats.map((seat: BasicSeatRow) =>
      shapeBasicSeatResponse(seat, layoutRecord.id),
    );

    const eventPricingRecords = await prisma.event_pricing.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        product_id: eventConfig.product_id,
        eventPricingVouchers: {
          none: {
            is_active: true,
            is_deleted: false,
          },
        },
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
              distributor_ids: { array_contains: [accessCtx.distributorId] },
            },
          },
        }),
      },
      select: {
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
        price_variants: { name: string; price: Decimal }[];
      }
    >();

    for (const ep of eventPricingRecords) {
      const ticketClassId = ep.ticket_class?.id;
      if (!ticketClassId) continue;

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
    }

    const seat_classes = Array.from(classPricingMap.values()).map(shapeBasicSeatClassResponse);

    const seatIdBySlotKey = new Map<string, string>();
    for (const seat of mergedSeats) {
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

    for (const seat of seats) {
      if (seat.status !== 4) continue;
      const seatId = String(seat.seat_id ?? '').trim();
      if (!seatId || blockedSeatById.has(seatId)) continue;
      blockedSeatById.set(seatId, {
        seat_id: seatId,
        blocked_at: new Date(),
        blocked_by: 'system',
        blocked_reason: 'blocked',
      });
    }

    const result = {
      schedule_id: scheduleId,
      seats,
      seat_classes,
      blocked_seats: Array.from(blockedSeatById.values()).map(shapeBasicBlockedSeatResponse),
    };

    logSeatLayoutFetched(ctx, seats.length);
    return result;
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      throw error;
    }
  }
}
