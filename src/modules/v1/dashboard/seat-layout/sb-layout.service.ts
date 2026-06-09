import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import { seat_status, seat_type, Prisma } from '@prisma/client';
import type {
  SaveSbLayoutBody,
  SbLayoutDataPayload,
  SbLayoutGeometryPayload,
  SbLayoutSeatClassPayload,
  SbLayoutSeatPayload,
} from './sb-layout.types';

function parseSeatType(value: string | undefined | null): seat_type {
  const upper = String(value ?? 'NORMAL')
    .trim()
    .toUpperCase();
  if (upper === 'CIRCLE') return seat_type.CIRCLE;
  if (upper === 'SQUARE') return seat_type.SQUARE;
  if (upper === 'WHEELCHAIR') return seat_type.WHEELCHAIR;
  return seat_type.NORMAL;
}

function seatTypeToApi(value: seat_type | null | undefined): string {
  return value ?? seat_type.NORMAL;
}

/** Legacy editor API uses numeric status (0 = available). */
const API_STATUS_TO_SEAT: Record<number, seat_status> = {
  0: seat_status.AVAILABLE,
  1: seat_status.HOLD,
  2: seat_status.BOOKED,
  3: seat_status.RESERVED,
  4: seat_status.BLOCKED,
  5: seat_status.HIDDEN,
};

const SEAT_TO_API_STATUS: Record<seat_status, number> = {
  [seat_status.AVAILABLE]: 0,
  [seat_status.HOLD]: 1,
  [seat_status.BOOKED]: 2,
  [seat_status.RESERVED]: 3,
  [seat_status.BLOCKED]: 4,
  [seat_status.HIDDEN]: 5,
};

function apiStatusToSeatStatus(value: number | string | null | undefined): seat_status {
  if (typeof value === 'string') {
    const upper = value.trim().toUpperCase();
    if (upper in seat_status) {
      return seat_status[upper as keyof typeof seat_status];
    }
    const asNum = Number(value);
    if (Number.isFinite(asNum)) {
      return API_STATUS_TO_SEAT[asNum] ?? seat_status.AVAILABLE;
    }
    return seat_status.AVAILABLE;
  }
  const n = Number(value);
  return API_STATUS_TO_SEAT[Number.isFinite(n) ? n : 0] ?? seat_status.AVAILABLE;
}

function seatStatusToApi(value: seat_status | null | undefined): number {
  if (value == null) return 0;
  return SEAT_TO_API_STATUS[value] ?? 0;
}

function seatRowToApi(row: {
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
  blocked_type_id: number | null;
  blocked_type: { name: string } | null;
  is_standing_section: boolean | null;
  standing_id: string | null;
  standing_name: string | null;
  seat_group_id: string | null;
}): SbLayoutSeatPayload {
  return {
    id: row.id,
    row: row.row ?? 0,
    name: row.name ?? '',
    col: row.col ?? 0,
    ticket_class_id: row.ticket_class_id ?? 0,
    status: seatStatusToApi(row.status),
    seat_id: row.seat_id,
    Xposition: row.Xposition ?? 0,
    Yposition: row.Yposition ?? 0,
    rotation: row.rotation ?? 0,
    is_table_seat: row.is_table_seat,
    is_round: row.is_round ?? false,
    zone_id: row.zone_id,
    zone_name: row.zone_name,
    gate_id: row.gate_id,
    gate_name: row.gate_name,
    seat_type: seatTypeToApi(row.seat_type),
    blocked_type_id: row.blocked_type_id,
    blocked_type_name: row.blocked_type?.name ?? null,
    is_standing_section: Boolean(row.is_standing_section),
    standing_id: row.standing_id,
    standing_name: row.standing_name,
    seat_group_id: row.seat_group_id,
  };
}

function apiSeatToCreateData(
  seat: SbLayoutSeatPayload,
  layoutId: number,
  scheduleId: number | null,
) {
  const seatId = String(seat.seat_id ?? '').trim();
  if (!seatId) {
    throw new AppError('Each seat must have a seat_id', 400);
  }
  return {
    screen_layout_id: layoutId,
    schedule_id: scheduleId,
    row: Number(seat.row) || 0,
    name: seat.name ?? '',
    col: Number(seat.col) || 0,
    ticket_class_id:
      seat.ticket_class_id != null && Number(seat.ticket_class_id) > 0
        ? Number(seat.ticket_class_id)
        : null,
    status: apiStatusToSeatStatus(seat.status),
    seat_id: seatId,
    Xposition: Number(seat.Xposition) || 0,
    Yposition: Number(seat.Yposition) || 0,
    rotation: Number(seat.rotation) || 0,
    is_table_seat: seat.is_table_seat ?? null,
    is_round: Boolean(seat.is_round),
    zone_id: seat.zone_id ?? null,
    zone_name: seat.zone_name ?? null,
    gate_id: seat.gate_id ?? null,
    gate_name: seat.gate_name ?? null,
    seat_type: parseSeatType(seat.seat_type),
    blocked_type_id:
      seat.blocked_type_id != null && Number(seat.blocked_type_id) > 0
        ? Number(seat.blocked_type_id)
        : null,
    is_standing_section: Boolean(seat.is_standing_section),
    standing_id: seat.standing_id ?? null,
    standing_name: seat.standing_name ?? null,
    seat_group_id: seat.seat_group_id?.trim() || null,
    is_deleted: false,
    is_active: true,
  };
}

/** Large layouts exceed Prisma's default 5s interactive transaction timeout. */
const SB_LAYOUT_SAVE_TX_OPTIONS = {
  maxWait: 15_000,
  timeout: 120_000,
} as const;

const SB_LAYOUT_CREATE_BATCH_SIZE = 500;

function bulkCreateSeatsInTx(
  tx: Prisma.TransactionClient,
  seatsIn: SbLayoutSeatPayload[],
  layoutId: number,
  scheduleId: number | null,
): Promise<void> {
  if (seatsIn.length === 0) return Promise.resolve();
  const rows = seatsIn.map(seat => apiSeatToCreateData(seat, layoutId, scheduleId));
  return (async () => {
    for (let i = 0; i < rows.length; i += SB_LAYOUT_CREATE_BATCH_SIZE) {
      await tx.seats.createMany({
        data: rows.slice(i, i + SB_LAYOUT_CREATE_BATCH_SIZE),
      });
    }
  })();
}

function bulkCreateGeometryInTx(
  tx: Prisma.TransactionClient,
  geometryIn: SbLayoutGeometryPayload[],
  layoutId: number,
  scheduleId: number | null,
): Promise<void> {
  const rows: Prisma.layout_geometryCreateManyInput[] = [];
  for (const item of geometryIn) {
    const geo = item?.geometry;
    const geometryId = geo?.id != null ? String(geo.id).trim() : '';
    if (!geometryId || !item?.type) continue;
    rows.push({
      screen_layout_id: layoutId,
      schedule_id: scheduleId,
      geometry_id: geometryId,
      type: String(item.type),
      geometry: geo as object,
      is_deleted: false,
      is_active: true,
    });
  }
  if (rows.length === 0) return Promise.resolve();
  return (async () => {
    for (let i = 0; i < rows.length; i += SB_LAYOUT_CREATE_BATCH_SIZE) {
      await tx.layout_geometry.createMany({
        data: rows.slice(i, i + SB_LAYOUT_CREATE_BATCH_SIZE),
      });
    }
  })();
}

function geometryRowToApi(row: {
  type: string;
  geometry: unknown;
}): SbLayoutGeometryPayload | null {
  const geo =
    row.geometry && typeof row.geometry === 'object'
      ? (row.geometry as Record<string, unknown>)
      : null;
  const id = geo?.['id'] != null ? String(geo['id']).trim() : '';
  if (!id) return null;
  return {
    type: row.type,
    geometry: geo as SbLayoutGeometryPayload['geometry'],
  };
}

export class SbLayoutService {
  private async assertLayout(layoutId: number) {
    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      select: {
        id: true,
        screen_id: true,
        label: true,
        screen: {
          select: {
            business_unit: {
              select: {
                country: { select: { currency: { select: { code: true } } } },
              },
            },
          },
        },
      },
    });
    if (!layout) {
      throw new AppError('Seat layout not found', 404);
    }
    return layout;
  }

  private async resolveScheduleId(
    layoutId: number,
    scheduleId: number | null | undefined,
  ): Promise<number | null> {
    if (scheduleId == null || !Number.isFinite(scheduleId) || scheduleId <= 0) {
      return null;
    }
    const sid = Number(scheduleId);
    const linked = await prisma.event_config.findFirst({
      where: {
        layout_id: layoutId,
        schedule_id: sid,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!linked) {
      throw new AppError('Schedule is not linked to this layout', 400);
    }
    return sid;
  }

  /** All active ticket classes for the layout screen's organization (for editor seat creation). */
  private async buildSeatClasses(
    _layoutId: number,
    screenId: number,
    _seats: SbLayoutSeatPayload[],
  ): Promise<SbLayoutSeatClassPayload[]> {
    const screen = await prisma.screen.findFirst({
      where: { id: screenId, is_deleted: false },
      include: {
        business_unit: { select: { organization_id: true } },
      },
    });
    const orgId = screen?.business_unit?.organization_id;
    if (!orgId) return [];

    const all = await prisma.ticket_class.findMany({
      where: { organization_id: orgId, is_deleted: false, is_active: true },
      select: { id: true, name: true, color: true },
      orderBy: [{ name: 'asc' }],
    });
    return all.map(tc => ({
      class_id: tc.id,
      class_name: tc.name,
      class_color: tc.color,
    }));
  }

  async getSbLayoutByLayoutId(
    layoutId: number,
    scheduleIdRaw?: number | null,
  ): Promise<SbLayoutDataPayload> {
    const layout = await this.assertLayout(layoutId);
    const scheduleId = await this.resolveScheduleId(layoutId, scheduleIdRaw);

    const seatSelect = {
      id: true,
      row: true,
      name: true,
      col: true,
      ticket_class_id: true,
      status: true,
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
      blocked_type_id: true,
      blocked_type: { select: { name: true } },
      is_standing_section: true,
      standing_id: true,
      standing_name: true,
      seat_group_id: true,
    } as const;

    const masterSeats = await prisma.seats.findMany({
      where: {
        screen_layout_id: layoutId,
        schedule_id: null,
        is_deleted: false,
        is_active: true,
      },
      select: seatSelect,
      orderBy: [{ id: 'asc' }],
    });

    const masterGeometry = await prisma.layout_geometry.findMany({
      where: {
        screen_layout_id: layoutId,
        schedule_id: null,
        is_deleted: false,
        is_active: true,
      },
      select: { type: true, geometry: true, geometry_id: true },
      orderBy: [{ id: 'asc' }],
    });

    let seatRows = masterSeats;
    let geometryRows = masterGeometry;

    if (scheduleId != null) {
      const scheduleSeats = await prisma.seats.findMany({
        where: {
          screen_layout_id: layoutId,
          schedule_id: scheduleId,
          is_deleted: false,
          is_active: true,
        },
        select: seatSelect,
      });
      const scheduleGeometry = await prisma.layout_geometry.findMany({
        where: {
          screen_layout_id: layoutId,
          schedule_id: scheduleId,
          is_deleted: false,
          is_active: true,
        },
        select: { type: true, geometry: true, geometry_id: true },
      });

      const seatByKey = new Map(masterSeats.map(s => [s.seat_id, s]));
      for (const s of scheduleSeats) {
        seatByKey.set(s.seat_id, s);
      }
      seatRows = Array.from(seatByKey.values());

      const geoByKey = new Map(
        masterGeometry.map(g => [String(g.geometry_id), g]),
      );
      for (const g of scheduleGeometry) {
        geoByKey.set(String(g.geometry_id), g);
      }
      geometryRows = Array.from(geoByKey.values());
    }

    const seats = seatRows.map(seatRowToApi);
    const geometry = geometryRows
      .map(geometryRowToApi)
      .filter((g): g is SbLayoutGeometryPayload => g != null);

    const currency_code =
      layout.screen?.business_unit?.country?.currency?.code ?? null;

    const seat_classes = await this.buildSeatClasses(
      layoutId,
      layout.screen_id,
      seats,
    );

    return {
      schedule_id: scheduleId,
      label: layout.label ?? undefined,
      currency_code,
      seats,
      geometry,
      seat_classes,
      blocked_seats: [],
    };
  }

  private async syncScreenLayoutCapacities(
    tx: Prisma.TransactionClient,
    layoutId: number,
    scheduleId: number | null,
    seatsIn: any[],
  ): Promise<void> {
    const classCapacityMap = new Map<number, number>();

    for (const seat of seatsIn) {
      const ticketClassId = Number(seat?.ticket_class_id ?? seat?.ticketClassId);
      if (!ticketClassId || Number.isNaN(ticketClassId)) continue;

      classCapacityMap.set(
        ticketClassId,
        (classCapacityMap.get(ticketClassId) ?? 0) + 1,
      );
    }

    const incomingClassIds = new Set(classCapacityMap.keys());

    // BASE LAYOUT CAPACITY (only when saving base layout)
    if (scheduleId == null) {
      const existingBaseCapacities = await tx.screen_layout_capacity.findMany({
        where: {
          screen_layout_id: layoutId,
          schedule_id: null,
          is_deleted: false,
        },
        select: {
          id: true,
          ticket_class_id: true,
        },
      });

      for (const existing of existingBaseCapacities) {
        if (!incomingClassIds.has(existing.ticket_class_id)) {
          await tx.screen_layout_capacity.update({
            where: { id: existing.id },
            data: {
              capacity: 0,
              is_active: false,
              is_deleted: false,
            },
          });
        }
      }

      for (const [ticketClassId, capacity] of classCapacityMap.entries()) {
        const existingBase = await tx.screen_layout_capacity.findFirst({
          where: {
            screen_layout_id: layoutId,
            ticket_class_id: ticketClassId,
            schedule_id: null,
          },
          select: { id: true },
        });

        if (existingBase) {
          await tx.screen_layout_capacity.update({
            where: { id: existingBase.id },
            data: {
              capacity,
              is_active: true,
              is_deleted: false,
            },
          });
        } else {
          await tx.screen_layout_capacity.create({
            data: {
              screen_layout_id: layoutId,
              ticket_class_id: ticketClassId,
              schedule_id: null,
              capacity,
              is_active: true,
              is_deleted: false,
            },
          });
        }
      }
    }

    // SCHEDULE-SPECIFIC CAPACITY (only when scheduleId exists)
    if (scheduleId != null) {
      const existingScheduleCapacities =
        await tx.screen_layout_capacity.findMany({
          where: {
            screen_layout_id: layoutId,
            schedule_id: scheduleId,
            is_deleted: false,
          },
          select: {
            id: true,
            ticket_class_id: true,
          },
        });

      for (const existing of existingScheduleCapacities) {
        if (!incomingClassIds.has(existing.ticket_class_id)) {
          await tx.screen_layout_capacity.update({
            where: { id: existing.id },
            data: {
              capacity: 0,
              is_active: false,
              is_deleted: false,
            },
          });
        }
      }

      for (const [ticketClassId, capacity] of classCapacityMap.entries()) {
        await tx.screen_layout_capacity.upsert({
          where: {
            screen_layout_id_ticket_class_id_schedule_id: {
              screen_layout_id: layoutId,
              ticket_class_id: ticketClassId,
              schedule_id: scheduleId,
            },
          },
          update: {
            capacity,
            is_active: true,
            is_deleted: false,
          },
          create: {
            screen_layout_id: layoutId,
            ticket_class_id: ticketClassId,
            schedule_id: scheduleId,
            capacity,
            is_active: true,
            is_deleted: false,
          },
        });
      }
    }
  }

  async saveSbLayoutByLayoutId(
    layoutId: number,
    body: SaveSbLayoutBody,
    scheduleIdRaw?: number | null,
  ) {
    await this.assertLayout(layoutId);
    const scheduleId = await this.resolveScheduleId(layoutId, scheduleIdRaw);

    const seatsIn = Array.isArray(body.seats) ? body.seats : [];
    const geometryIn = Array.isArray(body.geometry) ? body.geometry : [];

    // Validate before opening a transaction (avoids P2028 after partial work).
    for (const seat of seatsIn) {
      apiSeatToCreateData(seat, layoutId, scheduleId);
    }

    await prisma.$transaction(
      async tx => {
        await tx.seats.updateMany({
          where: {
            screen_layout_id: layoutId,
            schedule_id: scheduleId,
          },
          data: { is_deleted: true, is_active: false },
        });

        await tx.layout_geometry.updateMany({
          where: {
            screen_layout_id: layoutId,
            schedule_id: scheduleId,
          },
          data: { is_deleted: true, is_active: false },
        });

        await bulkCreateSeatsInTx(tx, seatsIn, layoutId, scheduleId);
        await bulkCreateGeometryInTx(tx, geometryIn, layoutId, scheduleId);

        await this.syncScreenLayoutCapacities(
          tx,
          layoutId,
          scheduleId,
          seatsIn,
        );
      },
      SB_LAYOUT_SAVE_TX_OPTIONS,
    );

    return this.getSbLayoutByLayoutId(layoutId, scheduleId);
  }
}
