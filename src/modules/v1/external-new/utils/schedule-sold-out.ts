import { prisma } from '@/config/prisma';
import { reservation_item_seat_status, seat_status } from '@prisma/client';

const UNAVAILABLE_LAYOUT_SEAT_STATUSES = new Set<seat_status>([
  seat_status.BLOCKED,
  seat_status.RESERVED,
  seat_status.HOLD,
  seat_status.BOOKED,
]);

const layoutSeatSelect = {
  schedule_id: true,
  seat_id: true,
  status: true,
  row: true,
  name: true,
  col: true,
  zone_id: true,
} as const;

type LayoutSeatRow = {
  seat_id: string;
  schedule_id: number | null;
  status: seat_status | null;
  row: number | null;
  name: string | null;
  col: number | null;
  zone_id: string | null;
};

type SeatBookingSchedule = {
  scheduleId: number;
  layoutId: number;
  chartId: string;
};

type ReservationSeatLine = {
  schedule_id: number;
  seat_slot_key: string;
  layout_seat_id: string | null;
};

export type ScheduleSeatAvailability = {
  is_sold_out: boolean;
  available_seats: number | null;
};

const DEFAULT_SEAT_AVAILABILITY: ScheduleSeatAvailability = {
  is_sold_out: false,
  available_seats: null,
};

function mergeLayoutSeatsForSchedule(seats: LayoutSeatRow[], scheduleId: number): LayoutSeatRow[] {
  const master = seats.filter(s => s.schedule_id == null);
  const overrides = seats.filter(s => s.schedule_id === scheduleId);
  const byKey = new Map(master.map(s => [s.seat_id, s]));
  for (const seat of overrides) {
    byKey.set(seat.seat_id, seat);
  }
  return Array.from(byKey.values());
}

function buildSeatSlotKeyFromSeat(
  seat: Pick<LayoutSeatRow, 'seat_id' | 'row' | 'name' | 'col' | 'zone_id'>,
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

function buildSeatIdBySlotKeyMap(seats: LayoutSeatRow[], chartId: string): Map<string, string> {
  const seatIdBySlotKey = new Map<string, string>();
  for (const seat of seats) {
    const seatId = String(seat.seat_id ?? '').trim();
    if (!seatId) continue;
    const slotKey = buildSeatSlotKeyFromSeat(seat, chartId);
    if (slotKey) seatIdBySlotKey.set(slotKey, seatId);
  }
  return seatIdBySlotKey;
}

function resolveLayoutSeatId(
  line: Pick<ReservationSeatLine, 'layout_seat_id' | 'seat_slot_key'>,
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

function isSellableLayoutSeat(seat: LayoutSeatRow): boolean {
  return seat.status !== seat_status.HIDDEN;
}

function isLayoutSeatUnavailable(seat: LayoutSeatRow): boolean {
  if (!isSellableLayoutSeat(seat)) return false;
  if (!seat.status || seat.status === seat_status.AVAILABLE) return false;
  return UNAVAILABLE_LAYOUT_SEAT_STATUSES.has(seat.status);
}

function computeSeatAvailabilityFromMerged(
  mergedSeats: LayoutSeatRow[],
  reservationLines: ReservationSeatLine[],
  seatIdBySlotKey: Map<string, string>,
): ScheduleSeatAvailability {
  const sellableSeats = mergedSeats.filter(isSellableLayoutSeat);
  if (sellableSeats.length === 0) {
    return { is_sold_out: false, available_seats: 0 };
  }

  const unavailableSeatIds = new Set<string>();

  for (const seat of sellableSeats) {
    if (isLayoutSeatUnavailable(seat)) {
      unavailableSeatIds.add(seat.seat_id);
    }
  }

  for (const line of reservationLines) {
    const seatId = resolveLayoutSeatId(line, seatIdBySlotKey);
    if (seatId) unavailableSeatIds.add(seatId);
  }

  const available_seats = Math.max(0, sellableSeats.length - unavailableSeatIds.size);

  return {
    is_sold_out: available_seats === 0,
    available_seats,
  };
}

async function loadSeatBookingSchedules(
  scheduleIds: number[],
): Promise<SeatBookingSchedule[]> {
  const eventConfigs = await prisma.event_config.findMany({
    where: {
      schedule_id: { in: scheduleIds },
      is_deleted: false,
      is_active: true,
      is_seat_booking_enabled: true,
      layout_id: { not: null },
    },
    select: {
      schedule_id: true,
      layout: {
        select: {
          id: true,
          chart_id: true,
        },
      },
    },
  });

  const seatBookingSchedules: SeatBookingSchedule[] = [];
  for (const ec of eventConfigs) {
    const scheduleId = ec.schedule_id;
    if (scheduleId == null) continue;
    const layoutId = ec.layout?.id;
    const chartId = String(ec.layout?.chart_id ?? '').trim();
    if (!layoutId || !chartId) continue;
    seatBookingSchedules.push({ scheduleId, layoutId, chartId });
  }
  return seatBookingSchedules;
}

async function loadLayoutsWithSeats(
  layoutIds: number[],
  scheduleIds: number[],
): Promise<Map<number, { chartId: string | null; seats: LayoutSeatRow[] }>> {
  if (layoutIds.length === 0) return new Map();

  const layouts = await prisma.screen_layout.findMany({
    where: {
      id: { in: layoutIds },
      is_deleted: false,
      is_active: true,
    },
    select: {
      id: true,
      chart_id: true,
      seats: {
        where: {
          is_deleted: false,
          is_active: true,
          OR: [{ schedule_id: null }, { schedule_id: { in: scheduleIds } }],
        },
        select: layoutSeatSelect,
      },
    },
  });

  const byLayout = new Map<number, { chartId: string | null; seats: LayoutSeatRow[] }>();
  for (const layout of layouts) {
    byLayout.set(layout.id, {
      chartId: layout.chart_id,
      seats: layout.seats,
    });
  }
  return byLayout;
}

async function loadActiveReservationSeatsBySchedule(
  scheduleIds: number[],
): Promise<Map<number, ReservationSeatLine[]>> {
  if (scheduleIds.length === 0) return new Map();

  const now = new Date();
  const rows = await prisma.reservation_item.findMany({
    where: {
      schedule_id: { in: scheduleIds },
      is_deleted: false,
      seat_slot_key: { not: '' },
      reservation: { is_deleted: false },
      OR: [
        { seat_status: reservation_item_seat_status.SOLD },
        { seat_status: reservation_item_seat_status.RESERVED },
        {
          seat_status: reservation_item_seat_status.HOLD,
          seat_release_time: { gt: now },
        },
      ],
    },
    select: {
      schedule_id: true,
      seat_slot_key: true,
      layout_seat_id: true,
    },
  });

  const bySchedule = new Map<number, ReservationSeatLine[]>();
  for (const row of rows) {
    if (row.schedule_id == null) continue;
    const list = bySchedule.get(row.schedule_id) ?? [];
    list.push(row);
    bySchedule.set(row.schedule_id, list);
  }
  return bySchedule;
}

/**
 * Returns seat availability per schedule id (Prisma-only; no raw SQL).
 * `available_seats` is null when seat booking is not enabled for that schedule.
 */
export async function getSchedulesSoldOutMap(
  scheduleIds: number[],
): Promise<Map<number, ScheduleSeatAvailability>> {
  const result = new Map<number, ScheduleSeatAvailability>();
  const uniqueIds = [...new Set(scheduleIds.filter(id => Number.isFinite(id) && id > 0))];
  for (const id of uniqueIds) {
    result.set(id, { ...DEFAULT_SEAT_AVAILABILITY });
  }

  if (uniqueIds.length === 0) return result;

  const seatBookingSchedules = await loadSeatBookingSchedules(uniqueIds);
  if (seatBookingSchedules.length === 0) return result;

  const seatBookingScheduleIds = seatBookingSchedules.map(s => s.scheduleId);
  const uniqueLayoutIds = [...new Set(seatBookingSchedules.map(s => s.layoutId))];

  const [layoutsById, reservationsBySchedule] = await Promise.all([
    loadLayoutsWithSeats(uniqueLayoutIds, seatBookingScheduleIds),
    loadActiveReservationSeatsBySchedule(seatBookingScheduleIds),
  ]);

  const seatIdBySlotKeyByLayout = new Map<number, Map<string, string>>();
  for (const layoutId of uniqueLayoutIds) {
    const layout = layoutsById.get(layoutId);
    if (!layout?.chartId || layout.seats.length === 0) continue;

    const uniqueBySeatId = new Map<string, LayoutSeatRow>();
    for (const seat of layout.seats) {
      const existing = uniqueBySeatId.get(seat.seat_id);
      if (!existing || seat.schedule_id != null) {
        uniqueBySeatId.set(seat.seat_id, seat);
      }
    }
    seatIdBySlotKeyByLayout.set(
      layoutId,
      buildSeatIdBySlotKeyMap(Array.from(uniqueBySeatId.values()), layout.chartId),
    );
  }

  for (const { scheduleId, layoutId } of seatBookingSchedules) {
    const layout = layoutsById.get(layoutId);
    const mergedSeats = mergeLayoutSeatsForSchedule(layout?.seats ?? [], scheduleId);
    result.set(
      scheduleId,
      computeSeatAvailabilityFromMerged(
        mergedSeats,
        reservationsBySchedule.get(scheduleId) ?? [],
        seatIdBySlotKeyByLayout.get(layoutId) ?? new Map(),
      ),
    );
  }

  return result;
}

export async function isScheduleSoldOut(scheduleId: number): Promise<boolean> {
  const map = await getSchedulesSoldOutMap([scheduleId]);
  return map.get(scheduleId)?.is_sold_out ?? false;
}
