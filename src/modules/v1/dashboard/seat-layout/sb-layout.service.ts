import crypto from 'crypto';
import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import {
  reservation_item_seat_status,
  seat_status,
  seat_type,
  Prisma,
} from '@prisma/client';
import type { SbLayoutSeatAvailabilityEntry } from './sb-layout.types';
import type {
  SaveSbLayoutBody,
  SbLayoutDataPayload,
  SbLayoutGeometryPayload,
  SbLayoutScheduleBlockedSeat,
  SbLayoutSeatClassPayload,
  SbLayoutSeatExportItem,
  SbLayoutSeatPayload,
} from './sb-layout.types';
import { resolveEventBookingDone } from '@/utils/event-booking-done.helper';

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

export type SeatRowDbResult = {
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
  sale_channel_id: number | null;
  sale_channel: { name: string; code: string } | null;
  is_standing_section: boolean | null;
  standing_id: string | null;
  standing_name: string | null;
  seat_group_id: string | null;
  blocked_until?: Date | string | null;
};

function seatRowToApi(row: SeatRowDbResult): SbLayoutSeatPayload {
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
    sale_channel_id: row.sale_channel_id,
    sale_channel_code: row.sale_channel?.code ?? null,
    sale_channel_name: row.sale_channel?.name ?? null,
    is_standing_section: Boolean(row.is_standing_section),
    standing_id: row.standing_id,
    standing_name: row.standing_name,
    seat_group_id: row.seat_group_id,
    blocked_until: row.blocked_until ? new Date(row.blocked_until).toISOString() : null,
  };
}

/** Each canvas `seat_id` may appear only once per layout save (screen_layout_id + seat_id). */
function assertUniqueLayoutSeatIds(seatsIn: SbLayoutSeatPayload[]): void {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const seat of seatsIn) {
    const seatId = String(seat.seat_id ?? '').trim();
    if (!seatId) continue;
    if (seen.has(seatId)) {
      duplicates.add(seatId);
    } else {
      seen.add(seatId);
    }
  }
  if (duplicates.size > 0) {
    throw new AppError(
      `Duplicate seat_id in payload: ${[...duplicates].join(', ')}. Each seat must have a unique seat_id per screen_layout.`,
      400,
    );
  }
}

/**
 * Checks that the DB has no duplicate active (seat_id, schedule_id) rows for this layout.
 * Both master rows (schedule_id = null) and schedule-override rows must be unique within
 * their own "lane". Runs before the save transaction so the error is surfaced before any
 * writes touch the DB.
 */
async function assertNoDuplicateDbSeatIds(
  layoutId: number,
  scheduleId: number | null,
): Promise<void> {
  const rows = await prisma.seats.findMany({
    where: {
      screen_layout_id: layoutId,
      schedule_id: scheduleId,
      is_deleted: false,
      is_active: true,
    },
    select: { seat_id: true },
  });

  const seen = new Map<string, number>();
  for (const row of rows) {
    const id = String(row.seat_id ?? '').trim();
    if (!id) continue;
    seen.set(id, (seen.get(id) ?? 0) + 1);
  }
  const duplicates = [...seen.entries()].filter(([, n]) => n > 1).map(([id]) => id);
  if (duplicates.length > 0) {
    const lane = scheduleId != null ? `schedule ${scheduleId}` : 'master';
    throw new AppError(
      `Data integrity error: layout ${layoutId} (${lane}) has duplicate active seat_id(s) in the database: ${duplicates.join(', ')}. Resolve these before saving.`,
      409,
    );
  }
}

/**
 * Event layouts store blocked status on schedule rows, not master rows.
 * Booking statuses (HOLD/BOOKED/RESERVED) are per-schedule overlays the editor
 * paints from `seat_availability` and must never persist on master rows either.
 */
function masterSeatPayloadForEventLayoutSave(
  seat: SbLayoutSeatPayload,
): SbLayoutSeatPayload {
  const status = apiStatusToSeatStatus(seat.status);
  if (
    status !== seat_status.BLOCKED &&
    status !== seat_status.HOLD &&
    status !== seat_status.BOOKED &&
    status !== seat_status.RESERVED
  ) {
    return seat;
  }
  return {
    ...seat,
    status: seatStatusToApi(seat_status.AVAILABLE),
    blocked_type_id: null,
    blocked_type_name: null,
    sale_channel_id: null,
    sale_channel_code: null,
    sale_channel_name: null,
    blocked_until: null,
  };
}

function resolveBlockedSeatSaleChannelId(
  seat: SbLayoutSeatPayload,
): number | null {
  if (apiStatusToSeatStatus(seat.status) !== seat_status.BLOCKED) {
    return null;
  }
  const id = seat.sale_channel_id;
  return id != null && Number(id) > 0 ? Number(id) : null;
}

/**
 * Returns true when the incoming schedule seat payload differs from the master row
 * on any field that can be overridden at schedule level (class, type, status, blocked
 * metadata). Positional fields (x/y, name, zone, …) are always owned by master and
 * are ignored in this comparison.
 *
 * The master row is compared in its *stripped* form (BLOCKED → AVAILABLE) because the
 * editor always shows blocked-at-master seats as AVAILABLE for schedule editing.
 * A schedule-specific block (status = BLOCKED in the incoming payload) therefore always
 * produces a difference and gets its own overlay row.
 */
function seatOverlayDiffersFromMaster(
  incoming: SbLayoutSeatPayload,
  master: Pick<
    SeatRowDbResult,
    'ticket_class_id' | 'status' | 'seat_type' | 'blocked_type_id' | 'sale_channel_id' | 'blocked_until'
  >,
): boolean {
  const incomingStatus = apiStatusToSeatStatus(incoming.status);
  const incomingClassId =
    incoming.ticket_class_id != null && Number(incoming.ticket_class_id) > 0
      ? Number(incoming.ticket_class_id)
      : null;
  const incomingSeatType = parseSeatType(incoming.seat_type);
  const incomingBlockedTypeId =
    incomingStatus === seat_status.BLOCKED &&
    incoming.blocked_type_id != null &&
    Number(incoming.blocked_type_id) > 0
      ? Number(incoming.blocked_type_id)
      : null;
  const incomingSaleChannelId = resolveBlockedSeatSaleChannelId(incoming);
  const incomingBlockedUntilMs =
    incomingStatus === seat_status.BLOCKED && incoming.blocked_until
      ? new Date(incoming.blocked_until).getTime()
      : null;

  // Strip BLOCKED from master — the editor view never shows master-BLOCKED status.
  const masterStatus =
    master.status === seat_status.BLOCKED ? seat_status.AVAILABLE : (master.status ?? seat_status.AVAILABLE);
  const masterBlockedTypeId = master.status === seat_status.BLOCKED ? null : (master.blocked_type_id ?? null);
  const masterSaleChannelId = master.status === seat_status.BLOCKED ? null : (master.sale_channel_id ?? null);
  const masterBlockedUntilMs =
    master.status !== seat_status.BLOCKED && master.blocked_until
      ? new Date(master.blocked_until).getTime()
      : null;

  return (
    incomingClassId !== (master.ticket_class_id ?? null) ||
    incomingStatus !== masterStatus ||
    incomingSeatType !== (master.seat_type ?? seat_type.NORMAL) ||
    incomingBlockedTypeId !== masterBlockedTypeId ||
    incomingSaleChannelId !== masterSaleChannelId ||
    incomingBlockedUntilMs !== masterBlockedUntilMs
  );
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
  const seatStatus = apiStatusToSeatStatus(seat.status);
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
    status: seatStatus,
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
      seatStatus === seat_status.BLOCKED &&
      seat.blocked_type_id != null &&
      Number(seat.blocked_type_id) > 0
        ? Number(seat.blocked_type_id)
        : null,
    blocked_until:
      seatStatus === seat_status.BLOCKED && seat.blocked_until
        ? new Date(seat.blocked_until)
        : null,
    sale_channel_id: resolveBlockedSeatSaleChannelId(seat),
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
  assertUniqueLayoutSeatIds(seatsIn);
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

  /** Event products that use this layout (default layout, occurrence layout, or layout owner). */
  private async resolveProductIdsForLayout(layoutId: number): Promise<number[]> {
    const ids = new Set<number>();

    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      select: { product_id: true },
    });
    if (layout?.product_id != null && layout.product_id > 0) {
      ids.add(layout.product_id);
    }

    const fromConfigs = await prisma.event_config.findMany({
      where: { layout_id: layoutId, is_deleted: false },
      select: { product_id: true },
    });
    for (const row of fromConfigs) {
      if (row.product_id > 0) ids.add(row.product_id);
    }

    const fromDefault = await prisma.product.findMany({
      where: {
        default_layout_id: layoutId,
        is_deleted: false,
        product_type: 'EVENT',
      },
      select: { id: true },
    });
    for (const row of fromDefault) {
      ids.add(row.id);
    }

    return [...ids];
  }

  /** Schedules on event configs that use this layout (or its linked products). */
  private async resolveScheduleIdsForLayout(layoutId: number): Promise<number[]> {
    const productIds = await this.resolveProductIdsForLayout(layoutId);
    const configs = await prisma.event_config.findMany({
      where: {
        is_deleted: false,
        OR: [
          { layout_id: layoutId },
          ...(productIds.length > 0
            ? [{ product_id: { in: productIds } }]
            : []),
        ],
      },
      select: { schedule_id: true },
    });
    const ids = new Set<number>();
    for (const row of configs) {
      if (typeof row.schedule_id === 'number' && row.schedule_id > 0) {
        ids.add(row.schedule_id);
      }
    }
    return [...ids];
  }

  /**
   * Returns blocked seats to surface in the master-layout editor for an event layout.
   *
   * Two cases:
   *   • No schedules saved yet → `syncBlockedSeatsToScheduleOverlays` writes BLOCKED
   *     directly to the master row, so we query master rows.
   *   • Schedules exist → master blocks are propagated to ALL schedule overlays by
   *     `syncBlockedSeatsToScheduleOverlays`.  A seat that is BLOCKED in every saved
   *     schedule is a master-level block; one BLOCKED in only some schedules is a
   *     schedule-specific block that must NOT appear in the master view.
   */
  private async getMasterPropagatedBlockedSeatsForLayout(
    layoutId: number,
  ): Promise<SbLayoutScheduleBlockedSeat[]> {
    const blockedSelect = {
      seat_id: true,
      blocked_type_id: true,
      blocked_type: { select: { name: true } },
      sale_channel_id: true,
      sale_channel: { select: { name: true, code: true } },
      blocked_until: true,
    } as const;

    const toPayload = (row: {
      seat_id: string;
      blocked_type_id: number | null;
      blocked_type: { name: string } | null;
      sale_channel_id: number | null;
      sale_channel: { name: string; code: string } | null;
      blocked_until: Date | string | null | undefined;
    }): SbLayoutScheduleBlockedSeat => ({
      seat_id: row.seat_id,
      blocked_type_id: row.blocked_type_id,
      blocked_type_name: row.blocked_type?.name ?? null,
      sale_channel_id: row.sale_channel_id,
      sale_channel_code: row.sale_channel?.code ?? null,
      sale_channel_name: row.sale_channel?.name ?? null,
      blocked_until: row.blocked_until ? new Date(row.blocked_until).toISOString() : null,
    });

    // Find schedule IDs that have at least one active overlay row.
    const savedScheduleIdRows = await prisma.seats.findMany({
      where: {
        screen_layout_id: layoutId,
        schedule_id: { not: null },
        is_deleted: false,
        is_active: true,
      },
      select: { schedule_id: true },
      distinct: ['schedule_id'],
    });
    const savedScheduleIds = savedScheduleIdRows
      .map(r => r.schedule_id)
      .filter((id): id is number => id != null);

    if (savedScheduleIds.length === 0) {
      // No schedule rows: syncBlockedSeatsToScheduleOverlays stored BLOCKED on master rows.
      const masterBlocked = await prisma.seats.findMany({
        where: {
          screen_layout_id: layoutId,
          schedule_id: null,
          status: seat_status.BLOCKED,
          is_deleted: false,
          is_active: true,
        },
        select: blockedSelect,
      });
      return masterBlocked.map(toPayload);
    }

    // Schedules exist: a seat is master-blocked when BLOCKED in ALL saved schedules.
    const scheduleBlockedRows = await prisma.seats.findMany({
      where: {
        screen_layout_id: layoutId,
        schedule_id: { in: savedScheduleIds },
        status: seat_status.BLOCKED,
        is_deleted: false,
        is_active: true,
      },
      select: { schedule_id: true, ...blockedSelect },
      orderBy: [{ id: 'asc' }],
    });

    const totalSaved = savedScheduleIds.length;
    const countBySeatId = new Map<string, { count: number; payload: SbLayoutScheduleBlockedSeat }>();
    for (const row of scheduleBlockedRows) {
      const seatId = String(row.seat_id ?? '').trim();
      if (!seatId) continue;
      const entry = countBySeatId.get(seatId);
      if (entry) {
        entry.count += 1;
      } else {
        countBySeatId.set(seatId, { count: 1, payload: toPayload(row) });
      }
    }

    return [...countBySeatId.values()]
      .filter(e => e.count === totalSaved)
      .map(e => e.payload);
  }

  private async resolveLayoutBookingFlags(
    layoutId: number,
    _scheduleId: number | null,
  ): Promise<{
    booking_done: boolean;
    layout_edit_locked: boolean;
  }> {
    const productIds = await this.resolveProductIdsForLayout(layoutId);
    let booking_done = false;
    for (const productId of productIds) {
      const { eventBookingDone } = await resolveEventBookingDone(
        prisma,
        productId,
      );
      if (eventBookingDone) {
        booking_done = true;
        break;
      }
    }
    return {
      booking_done,
      // Bookings protect individual sold/reserved seats on save
      // (assertProtectedMasterSeatsPreserved) instead of locking the master layout.
      layout_edit_locked: false,
    };
  }

  /** Sold / held seats for a schedule (canvas `seat_id` keys). */
  private async buildScheduleSeatAvailability(
    scheduleId: number,
    seatCanvasIds: string[],
    productId?: number | null,
  ): Promise<Record<string, SbLayoutSeatAvailabilityEntry>> {
    const uniqueIds = [
      ...new Set(seatCanvasIds.filter((id) => typeof id === 'string' && id.trim())),
    ];
    if (uniqueIds.length === 0) return {};

    const result: Record<string, SbLayoutSeatAvailabilityEntry> = {};
    const merge = (
      seatId: string,
      entry: SbLayoutSeatAvailabilityEntry,
    ): void => {
      const prev = result[seatId];
      if (!prev) {
        result[seatId] = entry;
        return;
      }
      if (entry.is_booked || prev.is_booked) {
        result[seatId] = {
          seat_status: 'SOLD',
          is_booked: true,
          is_reserved: false,
        };
        return;
      }
      if (entry.is_reserved || prev.is_reserved) {
        result[seatId] = {
          seat_status: entry.seat_status ?? prev.seat_status,
          is_booked: false,
          is_reserved: true,
        };
      }
    };

    const layoutSeatRows = await prisma.seats.findMany({
      where: {
        schedule_id: scheduleId,
        is_deleted: false,
        seat_id: { in: uniqueIds },
        status: {
          in: [seat_status.BOOKED, seat_status.RESERVED, seat_status.HOLD],
        },
      },
      select: { seat_id: true, status: true },
    });
    for (const row of layoutSeatRows) {
      const seatId = String(row.seat_id ?? '').trim();
      if (!seatId) continue;
      const is_booked = row.status === seat_status.BOOKED;
      const is_reserved =
        row.status === seat_status.RESERVED || row.status === seat_status.HOLD;
      merge(seatId, {
        seat_status: is_booked
          ? 'SOLD'
          : row.status === seat_status.HOLD
            ? 'HOLD'
            : 'RESERVED',
        is_booked,
        is_reserved,
      });
    }

    const now = new Date();
    const reservationLines = await prisma.reservation_item.findMany({
      where: {
        schedule_id: scheduleId,
        is_deleted: false,
        ...(productId != null && productId > 0 ? { product_id: productId } : {}),
        layout_seat_id: { in: uniqueIds },
        OR: [
          { seat_status: reservation_item_seat_status.SOLD },
          { seat_status: reservation_item_seat_status.RESERVED },
          {
            seat_status: reservation_item_seat_status.HOLD,
            seat_release_time: { gt: now },
          },
        ],
      },
      select: { layout_seat_id: true, seat_status: true },
    });
    for (const line of reservationLines) {
      const seatId = String(line.layout_seat_id ?? '').trim();
      if (!seatId) continue;
      const st = line.seat_status;
      const is_booked = st === reservation_item_seat_status.SOLD;
      const is_reserved =
        st === reservation_item_seat_status.RESERVED ||
        st === reservation_item_seat_status.HOLD;
      merge(seatId, {
        seat_status: is_booked
          ? 'SOLD'
          : st === reservation_item_seat_status.HOLD
            ? 'HOLD'
            : 'RESERVED',
        is_booked,
        is_reserved,
      });
    }

    return result;
  }

  /** Booked / held seats for an event product (one schedule or all occurrences). */
  private async buildEventSeatAvailability(
    productId: number,
    seatCanvasIds: string[],
    scheduleId: number | null,
  ): Promise<Record<string, SbLayoutSeatAvailabilityEntry>> {
    if (scheduleId != null) {
      return this.buildScheduleSeatAvailability(
        scheduleId,
        seatCanvasIds,
        productId,
      );
    }

    const eventConfigs = await prisma.event_config.findMany({
      where: { product_id: productId, is_deleted: false },
      select: { schedule_id: true },
    });
    const scheduleIds = [
      ...new Set(
        eventConfigs
          .map(row => row.schedule_id)
          .filter((id): id is number => typeof id === 'number' && id > 0),
      ),
    ];

    const result: Record<string, SbLayoutSeatAvailabilityEntry> = {};
    const merge = (
      seatId: string,
      entry: SbLayoutSeatAvailabilityEntry,
    ): void => {
      const prev = result[seatId];
      if (!prev) {
        result[seatId] = entry;
        return;
      }
      if (entry.is_booked || prev.is_booked) {
        result[seatId] = {
          seat_status: 'SOLD',
          is_booked: true,
          is_reserved: false,
        };
        return;
      }
      if (entry.is_reserved || prev.is_reserved) {
        result[seatId] = {
          seat_status: entry.seat_status ?? prev.seat_status,
          is_booked: false,
          is_reserved: true,
        };
      }
    };

    for (const sid of scheduleIds) {
      const partial = await this.buildScheduleSeatAvailability(
        sid,
        seatCanvasIds,
        productId,
      );
      for (const [seatId, entry] of Object.entries(partial)) {
        merge(seatId, entry);
      }
    }

    return result;
  }

  /** Event product for booking overlay: query param, layout owner, or sole linked event. */
  private async resolveEventProductId(
    layoutId: number,
    productIdRaw?: number | null,
  ): Promise<number | null> {
    const linked = await this.resolveProductIdsForLayout(layoutId);
    const requested =
      productIdRaw != null && Number.isFinite(productIdRaw) && productIdRaw > 0
        ? Number(productIdRaw)
        : null;

    if (requested != null) {
      const usesLayout = await prisma.product.findFirst({
        where: {
          id: requested,
          is_deleted: false,
          product_type: 'EVENT',
          OR: [
            { default_layout_id: layoutId },
            {
              eventConfigs: {
                some: { layout_id: layoutId, is_deleted: false },
              },
            },
          ],
        },
        select: { id: true },
      });
      if (usesLayout) return requested;
    }

    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      select: { product_id: true },
    });
    if (layout?.product_id != null && layout.product_id > 0) {
      return layout.product_id;
    }

    const defaultOwners = await prisma.product.findMany({
      where: {
        default_layout_id: layoutId,
        is_deleted: false,
        product_type: 'EVENT',
      },
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    if (defaultOwners.length === 1) {
      return defaultOwners[0]?.id ?? null;
    }

    if (linked.length === 1) {
      return linked[0] ?? null;
    }

    for (const productId of linked) {
      const { eventBookingDone } = await resolveEventBookingDone(
        prisma,
        productId,
      );
      if (eventBookingDone) return productId;
    }

    return linked[0] ?? null;
  }

  /**
   * Clone an unassigned screen layout (`product_id` null) for an event product.
   * Returns the source id when the layout already has any `product_id`.
   */
  async duplicateLayoutForEventProduct(
    sourceLayoutId: number,
    productId: number,
    eventName: string,
  ): Promise<number> {
    const source = await prisma.screen_layout.findFirst({
      where: { id: sourceLayoutId, is_deleted: false },
      select: {
        id: true,
        product_id: true,
        screen_id: true,
        label: true,
        sl_row_num_tot: true,
        sl_col_num_tot: true,
      },
    });
    if (!source) {
      throw new AppError('Seat layout not found', 404);
    }
    // Already an event-owned (master) layout — never clone it.
    if (source.product_id != null) {
      return sourceLayoutId;
    }

    // Idempotency: if this super-master was already cloned for this product,
    // reuse that clone instead of creating a new one on every save.
    const existingClone = await prisma.screen_layout.findFirst({
      where: {
        product_id: productId,
        source_layout_id: sourceLayoutId,
        is_deleted: false,
      },
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    if (existingClone) {
      return existingClone.id;
    }

    const baseName = source.label?.trim() || `Layout #${sourceLayoutId}`;
    const eventLabel = eventName.trim() || `Event ${productId}`;
    const copyLabel = `${baseName} + ${eventLabel}`;

    const created = await prisma.screen_layout.create({
      data: {
        screen_id: source.screen_id,
        product_id: productId,
        source_layout_id: sourceLayoutId,
        chart_id: crypto.randomUUID(),
        label: copyLabel,
        is_draft: true,
        layout_seats: [],
        screen_meta_data: {},
        sl_row_num_tot: source.sl_row_num_tot,
        sl_col_num_tot: source.sl_col_num_tot,
      },
    });

    const sourceData = await this.getSbLayoutByLayoutId(
      sourceLayoutId,
      null,
      productId,
    );
    await this.saveSbLayoutByLayoutId(
      created.id,
      {
        label: copyLabel,
        seats: sourceData.seats,
        geometry: sourceData.geometry,
        seat_classes: sourceData.seat_classes,
        blocked_seats: [],
      },
      null,
      productId,
    );

    return created.id;
  }

  private async upsertScheduleOverlaySeatRow(
    tx: Prisma.TransactionClient,
    layoutId: number,
    scheduleId: number,
    master: {
      seat_id: string;
      row: number | null;
      name: string | null;
      col: number | null;
      Xposition: number | null;
      Yposition: number | null;
      rotation: number | null;
      is_table_seat: boolean | null;
      is_round: boolean | null;
      zone_id: string | null;
      zone_name: string | null;
      gate_id: string | null;
      gate_name: string | null;
      is_standing_section: boolean | null;
      standing_id: string | null;
      standing_name: string | null;
      seat_group_id: string | null;
    },
    overlay: {
      ticket_class_id: number | null;
      seat_type: seat_type;
      status: seat_status;
      blocked_type_id: number | null;
      sale_channel_id: number | null;
      blocked_until?: string | null;
    },
  ): Promise<void> {
    const existing = await tx.seats.findFirst({
      where: {
        screen_layout_id: layoutId,
        schedule_id: scheduleId,
        seat_id: master.seat_id,
        is_deleted: false,
      },
      select: { id: true },
    });

    if (existing) {
      await tx.seats.update({
        where: { id: existing.id },
        data: {
          ...overlay,
          blocked_until: overlay.blocked_until ? new Date(overlay.blocked_until) : null,
          is_active: true,
          is_deleted: false,
        },
      });
      return;
    }

    await tx.seats.create({
      data: {
        screen_layout_id: layoutId,
        schedule_id: scheduleId,
        seat_id: master.seat_id,
        row: master.row ?? 0,
        name: master.name ?? '',
        col: master.col ?? 0,
        Xposition: master.Xposition ?? 0,
        Yposition: master.Yposition ?? 0,
        rotation: master.rotation ?? 0,
        is_table_seat: master.is_table_seat,
        is_round: master.is_round ?? false,
        zone_id: master.zone_id,
        zone_name: master.zone_name,
        gate_id: master.gate_id,
        gate_name: master.gate_name,
        is_standing_section: Boolean(master.is_standing_section),
        standing_id: master.standing_id,
        standing_name: master.standing_name,
        seat_group_id: master.seat_group_id,
        ticket_class_id: overlay.ticket_class_id,
        seat_type: overlay.seat_type,
        status: overlay.status,
        blocked_type_id: overlay.blocked_type_id,
        sale_channel_id: overlay.sale_channel_id,
        blocked_until: overlay.blocked_until ? new Date(overlay.blocked_until) : null,
        is_deleted: false,
        is_active: true,
      },
    });
  }

  private async syncBlockedSeatsToScheduleOverlays(
    tx: Prisma.TransactionClient,
    layoutId: number,
    seatsIn: SbLayoutSeatPayload[],
    scheduleIds: number[],
  ): Promise<void> {
    if (seatsIn.length === 0) return;

    const masterSeats = await tx.seats.findMany({
      where: {
        screen_layout_id: layoutId,
        schedule_id: null,
        is_deleted: false,
        is_active: true,
      },
    });
    const masterBySeatId = new Map(masterSeats.map(row => [row.seat_id, row]));

    for (const seat of seatsIn) {
      const seatId = String(seat.seat_id ?? '').trim();
      if (!seatId) continue;
      const master = masterBySeatId.get(seatId);
      if (!master) continue;

      const seatStatus = apiStatusToSeatStatus(seat.status);
      const ticketClassId =
        seat.ticket_class_id != null && Number(seat.ticket_class_id) > 0
          ? Number(seat.ticket_class_id)
          : null;
      const seatType = parseSeatType(seat.seat_type);

      if (seatStatus === seat_status.BLOCKED) {
        const blockedTypeId =
          seat.blocked_type_id != null && Number(seat.blocked_type_id) > 0
            ? Number(seat.blocked_type_id)
            : null;
        const saleChannelId = resolveBlockedSeatSaleChannelId(seat);
        const blockedUntil = seat.blocked_until || null;
        if (scheduleIds.length === 0) {
          await tx.seats.updateMany({
            where: {
              screen_layout_id: layoutId,
              seat_id: seatId,
              schedule_id: null,
              is_deleted: false,
            },
            data: {
              ticket_class_id: ticketClassId,
              seat_type: seatType,
              status: seat_status.BLOCKED,
              blocked_type_id: blockedTypeId,
              sale_channel_id: saleChannelId,
              blocked_until: blockedUntil ? new Date(blockedUntil) : null,
            },
          });
        } else {
          for (const scheduleId of scheduleIds) {
            await this.upsertScheduleOverlaySeatRow(
              tx,
              layoutId,
              scheduleId,
              master,
              {
                ticket_class_id: ticketClassId,
                seat_type: seatType,
                status: seat_status.BLOCKED,
                blocked_type_id: blockedTypeId,
                sale_channel_id: saleChannelId,
                blocked_until: blockedUntil,
              },
            );
          }
        }
        continue;
      }

      if (seatStatus === seat_status.AVAILABLE) {
        if (scheduleIds.length === 0) {
          await tx.seats.updateMany({
            where: {
              screen_layout_id: layoutId,
              seat_id: seatId,
              schedule_id: null,
              is_deleted: false,
              status: seat_status.BLOCKED,
            },
            data: {
              status: seat_status.AVAILABLE,
              blocked_type_id: null,
              sale_channel_id: null,
              blocked_until: null,
            },
          });
          continue;
        }
        for (const scheduleId of scheduleIds) {
          await tx.seats.updateMany({
            where: {
              screen_layout_id: layoutId,
              schedule_id: scheduleId,
              seat_id: seatId,
              is_deleted: false,
              status: seat_status.BLOCKED,
            },
            data: {
              status: seat_status.AVAILABLE,
              blocked_type_id: null,
              sale_channel_id: null,
              blocked_until: null,
            },
          });
        }
      }
    }
  }

  /**
   * Master save guard when the event has bookings: every seat sold or reserved
   * on any schedule must still be present with the same `seat_id`, `name` and
   * `zone_id` (reservations resolve seats via `layout_seat_id` / `seat_slot_key`).
   * Moving seats (position) is allowed; deleting or renaming them is not.
   */
  private async assertProtectedMasterSeatsPreserved(
    layoutId: number,
    productIds: number[],
    seatsIn: SbLayoutSeatPayload[],
  ): Promise<void> {
    const masterSeats = await prisma.seats.findMany({
      where: {
        screen_layout_id: layoutId,
        schedule_id: null,
        is_deleted: false,
        is_active: true,
      },
      select: { seat_id: true, name: true, zone_id: true },
    });
    if (masterSeats.length === 0) return;

    const seatIds = masterSeats.map(s => s.seat_id);
    const protectedSeatIds = new Set<string>();
    for (const productId of productIds) {
      const availability = await this.buildEventSeatAvailability(
        productId,
        seatIds,
        null,
      );
      for (const [seatId, av] of Object.entries(availability)) {
        // SOLD + RESERVED are protected; expiring cart HOLDs are not.
        if (
          av.is_booked ||
          av.seat_status === 'SOLD' ||
          av.seat_status === 'RESERVED'
        ) {
          protectedSeatIds.add(seatId);
        }
      }
    }
    if (protectedSeatIds.size === 0) return;

    const incomingBySeatId = new Map(
      seatsIn
        .map(seat => [String(seat.seat_id ?? '').trim(), seat] as const)
        .filter(([seatId]) => seatId !== ''),
    );

    const removed: string[] = [];
    const renamed: string[] = [];
    for (const row of masterSeats) {
      if (!protectedSeatIds.has(row.seat_id)) continue;
      const label = row.name?.trim() || row.seat_id;
      const incoming = incomingBySeatId.get(row.seat_id);
      if (!incoming) {
        removed.push(label);
        continue;
      }
      const sameName =
        String(incoming.name ?? '').trim() === String(row.name ?? '').trim();
      const sameZone =
        String(incoming.zone_id ?? '').trim() ===
        String(row.zone_id ?? '').trim();
      if (!sameName || !sameZone) renamed.push(label);
    }

    if (removed.length === 0 && renamed.length === 0) return;

    const describe = (labels: string[]) => {
      const shown = labels.slice(0, 10).join(', ');
      return labels.length > 10
        ? `${shown} (+${labels.length - 10} more)`
        : shown;
    };
    const parts: string[] = [];
    if (removed.length > 0) {
      parts.push(
        `${removed.length} booked/reserved seat(s) removed: ${describe(removed)}`,
      );
    }
    if (renamed.length > 0) {
      parts.push(
        `${renamed.length} booked/reserved seat(s) renamed or moved to another zone: ${describe(renamed)}`,
      );
    }
    throw new AppError(
      `Cannot save master layout — seats with bookings must keep their identity. ${parts.join('; ')}. Booked seats can be repositioned but not deleted or renamed.`,
      400,
    );
  }

  /** Schedule overlay: class / type / status on schedule rows only (geometry unchanged). */
  private async saveScheduleSeatOverlayOnly(
    layoutId: number,
    scheduleId: number,
    productId: number,
    seatsIn: SbLayoutSeatPayload[],
  ): Promise<void> {
    assertUniqueLayoutSeatIds(seatsIn);
    await assertNoDuplicateDbSeatIds(layoutId, scheduleId);
    await assertNoDuplicateDbSeatIds(layoutId, null);
    const seatIds = seatsIn.map(s => String(s.seat_id ?? '').trim()).filter(Boolean);

    // Fetch availability, existing overlay row IDs, and master rows in parallel.
    const [availability, existingOverlayRows, masterRows] = await Promise.all([
      this.buildScheduleSeatAvailability(scheduleId, seatIds, productId),
      prisma.seats.findMany({
        where: {
          screen_layout_id: layoutId,
          schedule_id: scheduleId,
          is_deleted: false,
        },
        select: { id: true, seat_id: true },
      }),
      prisma.seats.findMany({
        where: {
          screen_layout_id: layoutId,
          schedule_id: null,
          is_deleted: false,
          is_active: true,
        },
        select: {
          id: true, row: true, name: true, col: true,
          ticket_class_id: true, status: true, seat_id: true,
          Xposition: true, Yposition: true, rotation: true,
          is_table_seat: true, is_round: true, zone_id: true, zone_name: true,
          gate_id: true, gate_name: true, seat_type: true,
          blocked_type_id: true, blocked_type: { select: { name: true } },
          sale_channel_id: true, sale_channel: { select: { name: true, code: true } },
          is_standing_section: true, standing_id: true, standing_name: true,
          seat_group_id: true, blocked_until: true,
        },
      }),
    ]);

    const overlayIdBySeatId = new Map(existingOverlayRows.map(r => [r.seat_id, r.id]));
    const masterBySeatId = new Map(masterRows.map(r => [r.seat_id, r]));

    await prisma.$transaction(async tx => {
      for (const seat of seatsIn) {
        const seatId = String(seat.seat_id ?? '').trim();
        if (!seatId || availability[seatId]?.is_booked) continue;

        const seatStatus = apiStatusToSeatStatus(seat.status);
        const overlayData = {
          ticket_class_id:
            seat.ticket_class_id != null && Number(seat.ticket_class_id) > 0
              ? Number(seat.ticket_class_id)
              : null,
          seat_type: parseSeatType(seat.seat_type),
          status: seatStatus,
          blocked_type_id:
            seatStatus === seat_status.BLOCKED &&
            seat.blocked_type_id != null &&
            Number(seat.blocked_type_id) > 0
              ? Number(seat.blocked_type_id)
              : null,
          sale_channel_id: resolveBlockedSeatSaleChannelId(seat),
          blocked_until:
            seatStatus === seat_status.BLOCKED && seat.blocked_until
              ? new Date(seat.blocked_until)
              : null,
        };

        const existingId = overlayIdBySeatId.get(seatId);
        if (existingId != null) {
          await tx.seats.update({
            where: { id: existingId },
            data: overlayData,
          });
        } else {
          // No existing overlay row — only create one if this seat now differs from master.
          // This handles the case where the seat previously inherited from master (no overlay
          // row) but the user now wants a schedule-specific class/type/status change.
          const master = masterBySeatId.get(seatId);
          if (master && seatOverlayDiffersFromMaster(seat, master)) {
            await tx.seats.create({
              data: apiSeatToCreateData(
                { ...seatRowToApi(master), ...seat },
                layoutId,
                scheduleId,
              ),
            });
          }
        }
      }
    });
  }

  private stripBlockedFromSeatRow(
    row: SeatRowDbResult,
  ): SeatRowDbResult {
    if (row.status !== seat_status.BLOCKED) return row;
    return {
      ...row,
      status: seat_status.AVAILABLE,
      blocked_type_id: null,
      blocked_type: null,
      sale_channel_id: null,
      sale_channel: null,
      blocked_until: null,
    };
  }

  /** Schedule overlay: class/type changes only — blocked seats are schedule-specific. */
  private mergeScheduleOverlaySeat(
    master: SeatRowDbResult,
    schedule: SeatRowDbResult,
  ): SeatRowDbResult {
    const scheduleStatus = schedule.status ?? seat_status.AVAILABLE;
    if (scheduleStatus === seat_status.BLOCKED) {
      return { ...master, ...schedule };
    }
    return {
      ...master,
      ...schedule,
      status:
        master.status === seat_status.HIDDEN ? master.status : scheduleStatus,
      blocked_type_id: null,
      blocked_type: null,
      sale_channel_id: null,
      sale_channel: null,
      blocked_until: null,
    };
  }

  async getScheduleBlockedSeatsByLayoutId(
    layoutId: number,
    scheduleIdRaw: number,
  ): Promise<SbLayoutScheduleBlockedSeat[]> {
    await this.assertLayout(layoutId);
    const scheduleId = await this.resolveScheduleId(layoutId, scheduleIdRaw);
    if (scheduleId == null) return [];

    const rows = await prisma.seats.findMany({
      where: {
        screen_layout_id: layoutId,
        schedule_id: scheduleId,
        status: seat_status.BLOCKED,
        is_deleted: false,
        is_active: true,
      },
      select: {
        seat_id: true,
        blocked_type_id: true,
        blocked_type: { select: { name: true } },
        sale_channel_id: true,
        sale_channel: { select: { name: true, code: true } },
        blocked_until: true,
      },
      orderBy: [{ seat_id: 'asc' }],
    });

    const seatIds = rows.map(row => row.seat_id);
    const availability = await this.buildScheduleSeatAvailability(scheduleId, seatIds);

    return rows
      .filter(row => {
        const av = availability[row.seat_id];
        return !(av?.is_booked || av?.is_reserved);
      })
      .map(row => ({
        seat_id: row.seat_id,
        blocked_type_id: row.blocked_type_id,
        blocked_type_name: row.blocked_type?.name ?? null,
        sale_channel_id: row.sale_channel_id,
        sale_channel_code: row.sale_channel?.code ?? null,
        sale_channel_name: row.sale_channel?.name ?? null,
        blocked_until: row.blocked_until ? row.blocked_until.toISOString() : null,
      }));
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
    productIdRaw?: number | null,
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
      sale_channel_id: true,
      sale_channel: { select: { name: true, code: true } },
      is_standing_section: true,
      standing_id: true,
      standing_name: true,
      seat_group_id: true,
      blocked_until: true,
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

    const linkedProductIds = await this.resolveProductIdsForLayout(layoutId);
    const isEventLayout = linkedProductIds.length > 0;

    let seatRows = isEventLayout
      ? masterSeats.map(row => this.stripBlockedFromSeatRow(row))
      : masterSeats;
    let geometryRows = masterGeometry;
    let scheduleBlockedSeats: SbLayoutScheduleBlockedSeat[] = [];

    if (scheduleId == null && isEventLayout) {
      // Show only master-propagated blocks: seats BLOCKED in every saved schedule.
      // Schedule-specific blocks (BLOCKED in some but not all schedules) are excluded
      // so they don't bleed into the master canvas.
      scheduleBlockedSeats =
        await this.getMasterPropagatedBlockedSeatsForLayout(layoutId);
    }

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

      const seatByKey = new Map(
        masterSeats.map(s => [s.seat_id, this.stripBlockedFromSeatRow(s)]),
      );
      for (const s of scheduleSeats) {
        const master = seatByKey.get(s.seat_id);
        if (!master) continue;
        seatByKey.set(s.seat_id, this.mergeScheduleOverlaySeat(master, s));
      }
      seatRows = Array.from(seatByKey.values());

      scheduleBlockedSeats = await this.getScheduleBlockedSeatsByLayoutId(
        layoutId,
        scheduleId,
      );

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

    const bookingFlags = await this.resolveLayoutBookingFlags(
      layoutId,
      scheduleId,
    );

    const eventProductId = await this.resolveEventProductId(
      layoutId,
      productIdRaw,
    );

    // Master view (scheduleId null) gets the union across all schedules so the
    // editor can paint and protect seats with bookings.
    const seat_availability =
      eventProductId != null && bookingFlags.booking_done
        ? await this.buildEventSeatAvailability(
            eventProductId,
            seats.map(s => s.seat_id),
            scheduleId,
          )
        : undefined;

    // Master layouts stay fully editable with bookings (per-seat protection on
    // save) — the metadata-only overlay mode is retired.
    const event_seat_overlay_enabled = false;

    if (seat_availability) {
      for (const seat of seats) {
        const av = seat_availability[seat.seat_id];
        if (av && (av.is_booked || av.is_reserved)) {
          if (seat.status === 4) { // BLOCKED
            if (av.seat_status === 'SOLD') {
              seat.status = 2; // BOOKED
            } else if (av.seat_status === 'RESERVED') {
              seat.status = 3; // RESERVED
            } else if (av.seat_status === 'HOLD') {
              seat.status = 1; // HOLD
            }
          }
        }
      }
    }

    return {
      schedule_id: scheduleId,
      label: layout.label ?? undefined,
      currency_code,
      seats,
      geometry,
      seat_classes,
      blocked_seats: [],
      schedule_blocked_seats:
        scheduleBlockedSeats.length > 0 ? scheduleBlockedSeats : undefined,
      seat_availability,
      event_product_id: eventProductId,
      event_seat_overlay_enabled,
      booking_done: bookingFlags.booking_done,
      bookingDone: bookingFlags.booking_done,
      layout_edit_locked: bookingFlags.layout_edit_locked,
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
    productIdRaw?: number | null,
  ) {
    await this.assertLayout(layoutId);
    const scheduleId = await this.resolveScheduleId(layoutId, scheduleIdRaw);

    const bookingFlags = await this.resolveLayoutBookingFlags(
      layoutId,
      scheduleId,
    );
    const eventProductId = await this.resolveEventProductId(
      layoutId,
      productIdRaw,
    );

    const seatsIn = Array.isArray(body.seats) ? body.seats : [];

    const linkedProductIds = await this.resolveProductIdsForLayout(layoutId);
    const isEventMasterSave =
      scheduleId == null && linkedProductIds.length > 0;
    const overlayProductId =
      eventProductId ?? linkedProductIds[0] ?? null;

    // Master saves stay allowed with bookings, but seats sold/reserved on any
    // schedule must survive the save with the same identity (seat_id/name/zone).
    if (scheduleId == null && bookingFlags.booking_done) {
      await this.assertProtectedMasterSeatsPreserved(
        layoutId,
        linkedProductIds,
        seatsIn,
      );
    }

    if (
      scheduleId != null &&
      bookingFlags.booking_done &&
      overlayProductId != null
    ) {
      const scheduleRowCount = await prisma.seats.count({
        where: {
          screen_layout_id: layoutId,
          schedule_id: scheduleId,
          is_deleted: false,
        },
      });
      if (scheduleRowCount > 0) {
        await this.saveScheduleSeatOverlayOnly(
          layoutId,
          scheduleId,
          overlayProductId,
          seatsIn,
        );
        return this.getSbLayoutByLayoutId(
          layoutId,
          scheduleId,
          overlayProductId,
        );
      }
    }

    const geometryIn = Array.isArray(body.geometry) ? body.geometry : [];
    const seatsForMaster = isEventMasterSave
      ? seatsIn.map(seat => masterSeatPayloadForEventLayoutSave(seat))
      : seatsIn;
    const eventScheduleIds = isEventMasterSave
      ? await this.resolveScheduleIdsForLayout(layoutId)
      : [];

    // Validate before opening a transaction (avoids P2028 after partial work).
    assertUniqueLayoutSeatIds(seatsIn);
    await assertNoDuplicateDbSeatIds(layoutId, scheduleId);
    if (scheduleId != null) {
      await assertNoDuplicateDbSeatIds(layoutId, null); // master lane must also be clean
    }
    for (const seat of seatsForMaster) {
      apiSeatToCreateData(seat, layoutId, scheduleId);
    }

    // For schedule saves: only persist overlay rows for seats that actually differ from
    // master. Seats identical to master inherit through the GET merge without a row.
    // This lets master changes cascade to unchanged seats across all schedules.
    let seatsToSaveAsOverlay = seatsForMaster;
    if (scheduleId != null) {
      const masterRows = await prisma.seats.findMany({
        where: {
          screen_layout_id: layoutId,
          schedule_id: null,
          is_deleted: false,
          is_active: true,
        },
        select: {
          seat_id: true, ticket_class_id: true, status: true,
          seat_type: true, blocked_type_id: true, sale_channel_id: true, blocked_until: true,
        },
      });
      const masterDeltaByKey = new Map(masterRows.map(r => [r.seat_id, r]));
      seatsToSaveAsOverlay = seatsForMaster.filter(seat => {
        const seatId = String(seat.seat_id ?? '').trim();
        const master = masterDeltaByKey.get(seatId);
        return master != null && seatOverlayDiffersFromMaster(seat, master);
      });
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

        await bulkCreateSeatsInTx(tx, seatsToSaveAsOverlay, layoutId, scheduleId);
        await bulkCreateGeometryInTx(tx, geometryIn, layoutId, scheduleId);

        if (isEventMasterSave && eventScheduleIds.length > 0) {
          await this.syncBlockedSeatsToScheduleOverlays(
            tx,
            layoutId,
            seatsIn,
            eventScheduleIds,
          );
        }

        await this.syncScreenLayoutCapacities(
          tx,
          layoutId,
          scheduleId,
          seatsForMaster,
        );
      },
      SB_LAYOUT_SAVE_TX_OPTIONS,
    );

    return this.getSbLayoutByLayoutId(layoutId, scheduleId, eventProductId);
  }

  /** Dev export: master seats for a layout (seat name, seat id, zone name). */
  async exportSeatsByLayoutId(layoutId: number): Promise<SbLayoutSeatExportItem[]> {
    await this.assertLayout(layoutId);

    const seatRows = await prisma.seats.findMany({
      where: {
        screen_layout_id: layoutId,
        schedule_id: null,
        is_deleted: false,
        is_active: true,
      },
      select: {
        name: true,
        seat_id: true,
        zone_name: true,
      },
      orderBy: [{ zone_name: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });

    return seatRows.map(row => ({
      seat_name: row.name ?? '',
      seat_id: row.seat_id,
      zone_name: row.zone_name,
    }));
  }
}
