import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { AppError } from '@/middleware/errorHandler';
import { resolveScheduleAccess } from '@/modules/v1/external-new/utils/schedule-sale-channel-access';
import { reservation_item_seat_status, seat_status, seat_type } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/client';

/** Numeric status codes — must match sbseat-layout editor / POS viewer. */
const SEAT_TO_API_STATUS: Record<seat_status, number> = {
  [seat_status.AVAILABLE]: 0,
  [seat_status.HOLD]: 1,
  [seat_status.BOOKED]: 2,
  [seat_status.RESERVED]: 3,
  [seat_status.BLOCKED]: 4,
  [seat_status.HIDDEN]: 5,
};

function seatStatusToApi(value: seat_status | null | undefined): number {
  if (value == null) return 0;
  return SEAT_TO_API_STATUS[value] ?? 0;
}

function seatTypeToApi(value: seat_type | null | undefined): string {
  return value ?? seat_type.NORMAL;
}

type LayoutSeatRow = {
  id: number;
  row: number | null;
  name: string | null;
  col: number | null;
  ticket_class_id: number | null;
  status: seat_status | null;
  seat_id: string;
  Xposition: number | null;
  Yposition: number | null;
  rotation: number | null;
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
  sale_channel_id: number | null;
  sale_channel: { code: string; name: string } | null;
  blocked_until: Date | null;
  blocked_type_id?: number | null;
  blocked_type?: { code: string | null; name: string | null } | null;
};

function formatSeatForApi(row: LayoutSeatRow) {
  let status = row.status;
  if (
    status === seat_status.BLOCKED &&
    row.blocked_until &&
    new Date(row.blocked_until) < new Date()
  ) {
    status = seat_status.AVAILABLE;
  }
  return {
    id: row.id,
    row: row.row ?? 0,
    name: row.name ?? '',
    col: row.col ?? 0,
    ticket_class_id: row.ticket_class_id ?? 0,
    status: seatStatusToApi(status),
    seat_id: row.seat_id,
    Xposition: Number(row.Xposition) || 0,
    Yposition: Number(row.Yposition) || 0,
    rotation: Number(row.rotation) || 0,
    is_table_seat: row.is_table_seat,
    is_round: row.is_round ?? false,
    zone_id: row.zone_id,
    zone_name: row.zone_name,
    gate_id: row.gate_id,
    gate_name: row.gate_name,
    seat_type: seatTypeToApi(row.seat_type),
    is_standing_section: Boolean(row.is_standing_section),
    standing_id: row.standing_id,
    standing_name: row.standing_name,
    seat_group_id: row.seat_group_id?.trim() || null,
    sale_channel_id: row.sale_channel_id ?? null,
    sale_channel_code: row.sale_channel?.code ?? null,
    sale_channel_name: row.sale_channel?.name ?? null,
    blocked_until: row.blocked_until ? row.blocked_until.toISOString() : null,
    blocked_type_id: row.blocked_type_id ?? null,
    blocked_type_code: row.blocked_type?.code ?? null,
    blocked_type_name: row.blocked_type?.name ?? null,
    is_active: true,
    is_deleted: false,
  };
}

type BlockedSeatEntry = {
  seat_id: string;
  blocked_at: Date;
  blocked_by: 'system' | 'user';
  blocked_reason: string;
  blocked_type_code: string | null;
  blocked_type_name: string | null;
  sale_channel_id?: number | null;
  sale_channel_code?: string | null;
  sale_channel_name?: string | null;
  blocked_until?: string | null;
};

function isPointOfSaleSaleChannel(
  code?: string | null,
  name?: string | null,
): boolean {
  const normalizedCode = String(code ?? '').trim().toUpperCase();
  if (normalizedCode === 'POS') return true;
  const normalizedName = String(name ?? '').trim().toLowerCase();
  return normalizedName === 'point of sale' || normalizedName === 'pos';
}

function layoutBlockedEligibleForPos(seat: {
  sale_channel_id?: number | null;
  sale_channel?: { code?: string | null; name?: string | null } | null;
}): boolean {
  return isPointOfSaleSaleChannel(
    seat.sale_channel?.code ?? null,
    seat.sale_channel?.name ?? null,
  );
}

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

// function dedupeSeatsForSchedule<T extends { seat_id: string; schedule_id: number | null }>(
//   seats: T[],
//   scheduleId: number,
// ): T[] {
//   const bySeatId = new Map<string, T[]>();
//   const withoutSeatId: T[] = [];

//   for (const seat of seats) {
//     const seatId = String(seat.seat_id ?? '').trim();
//     if (!seatId) {
//       withoutSeatId.push(seat);
//       continue;
//     }
//     const group = bySeatId.get(seatId) ?? [];
//     group.push(seat);
//     bySeatId.set(seatId, group);
//   }

//   const deduped = Array.from(bySeatId.values()).map(group =>
//     pickScheduleScopedEntry(group, scheduleId),
//   );
//   return [...withoutSeatId, ...(deduped.filter(Boolean) as T[])];
// }

// function dedupeGeometryForSchedule<T extends { geometry_id: string; schedule_id: number | null }>(
//   geometry: T[],
//   scheduleId: number,
// ): T[] {
//   const byGeometryId = new Map<string, T[]>();

//   for (const entry of geometry) {
//     const geometryId = String(entry.geometry_id ?? '').trim();
//     if (!geometryId) continue;
//     const group = byGeometryId.get(geometryId) ?? [];
//     group.push(entry);
//     byGeometryId.set(geometryId, group);
//   }

//   return Array.from(byGeometryId.values())
//     .map(group => pickScheduleScopedEntry(group, scheduleId))
//     .filter(Boolean) as T[];
// }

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
            seat_group_id: true,
            schedule_id: true,
            blocked_type_id: true,
            blocked_type: {
              select: {
                code: true,
                name: true,
              },
            },
            sale_channel_id: true,
            sale_channel: {
              select: {
                code: true,
                name: true,
              },
            },
            blocked_until: true,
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
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        geometry_id: true,
        type: true,
        geometry: true,
        schedule_id: true,
      },
    });

    const masterSeats = layoutRecord.seats.filter(s => s.schedule_id == null);
    const scheduleSeats = layoutRecord.seats.filter(
      s => s.schedule_id === scheduleId,
    );
    const seatByKey = new Map(masterSeats.map(s => [s.seat_id, s]));
    for (const s of scheduleSeats) {
      seatByKey.set(s.seat_id, s);
    }
    const seatsForSchedule = Array.from(seatByKey.values()).map(formatSeatForApi);

    const masterGeometry = geometry.filter(g => g.schedule_id == null);
    const scheduleGeometry = geometry.filter(g => g.schedule_id === scheduleId);
    const geoByKey = new Map(
      masterGeometry.map(g => [String(g.geometry_id), g]),
    );
    for (const g of scheduleGeometry) {
      geoByKey.set(String(g.geometry_id), g);
    }
    const geometryForSchedule = Array.from(geoByKey.values());

    console.log('geometryForSchedule===>', JSON.stringify({
      is_active: true,
      is_deleted: false,
      product_id: eventConfigRecord.product_id,
      eventPricingVouchers: { none: {
        is_active: true,
        is_deleted: false,
      } },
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
    }, null, 2));

    const eventPricingRecords = await prisma.event_pricing.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        product_id: eventConfigRecord.product_id,
        eventPricingVouchers: { none: {
          is_active: true,
          is_deleted: false,
        } },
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
        det_section_code: true,
        display_det_section_code: true,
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
          id: number;
          name: string;
          price: Decimal;
          det_section_code: string | null;
          display_det_section_code: string | null;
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
        id: ep.id,
        name: ep.det_section ?? '',
        det_section_code: ep.det_section_code ?? null,
        display_det_section_code: ep.display_det_section_code?.trim() || null,
        price: ep.price,
      });
    });

    const class_pricing = Array.from(classPricingMap.values()).map(entry => ({
      class_id: entry.class_id,
      class_name: entry.class_name ?? '',
      class_color: entry.class_color,
      price: entry.price.toString(),
      price_variants: entry.price_variants.map(v => ({
        id: v.id,
        name: v.name,
        price: v.price.toString(),
        det_section_code: v.det_section_code,
        display_det_section_code: v.display_det_section_code,
      })),
    }));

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

    const blockedTypeInfoBySeatId = new Map<string, { code: string | null; name: string | null }>();
    for (const seat of seatByKey.values()) {
      const seatId = String(seat.seat_id ?? '').trim();
      if (!seatId) continue;
      const code = seat.blocked_type?.code?.trim() ?? null;
      const name = (seat.blocked_type as any)?.name?.trim() ?? null;
      blockedTypeInfoBySeatId.set(seatId, { code, name });
    }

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
        blocked_type_code: blockedTypeInfoBySeatId.get(seatId)?.code ?? null,
        blocked_type_name: blockedTypeInfoBySeatId.get(seatId)?.name ?? null,
      });
    }

    for (const seat of seatByKey.values()) {
      if (seat.status !== seat_status.BLOCKED) continue;
      if (layoutBlockedEligibleForPos(seat)) continue;
      if (seat.blocked_until && new Date(seat.blocked_until) < new Date()) {
        continue;
      }
      const seatId = String(seat.seat_id ?? '').trim();
      if (!seatId || blockedSeatById.has(seatId)) continue;
      blockedSeatById.set(seatId, {
        seat_id: seatId,
        blocked_at: new Date(),
        blocked_by: 'system',
        blocked_reason: 'blocked',
        blocked_type_code: blockedTypeInfoBySeatId.get(seatId)?.code ?? null,
        blocked_type_name: blockedTypeInfoBySeatId.get(seatId)?.name ?? null,
        sale_channel_id: seat.sale_channel_id ?? null,
        sale_channel_code: seat.sale_channel?.code ?? null,
        sale_channel_name: seat.sale_channel?.name ?? null,
        blocked_until: seat.blocked_until ? seat.blocked_until.toISOString() : null,
      });
    }

    for (const seat of seatsForSchedule) {
      const seatId = String(seat.seat_id ?? '').trim();
      const resStatus = statusBySeatId.get(seatId);
      if (resStatus) {
        let mappedStatus: seat_status = seat_status.AVAILABLE;
        if (resStatus === reservation_item_seat_status.SOLD) {
          mappedStatus = seat_status.BOOKED;
        } else if (resStatus === reservation_item_seat_status.RESERVED) {
          mappedStatus = seat_status.RESERVED;
        } else if (resStatus === reservation_item_seat_status.HOLD) {
          mappedStatus = seat_status.HOLD;
        }
        seat.status = seatStatusToApi(mappedStatus);
      }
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
