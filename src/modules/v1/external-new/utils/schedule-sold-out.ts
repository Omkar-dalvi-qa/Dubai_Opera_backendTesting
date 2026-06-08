import { prisma } from '@/config/prisma';
import { Prisma, reservation_item_seat_status } from '@prisma/client';

const UNAVAILABLE_LAYOUT_SEAT_STATUSES = new Set(['BLOCKED', 'RESERVED', 'HOLD', 'BOOKED']);

type SeatBookingSchedule = {
  scheduleId: number;
  layoutId: number;
  chartId: string;
};

type MergedSeatRow = {
  schedule_id: number;
  seat_id: string;
  status: string | null;
};

type LayoutSlotSeatRow = {
  layout_id: number;
  seat_id: string;
  row: number | null;
  name: string | null;
  col: number | null;
  zone_id: string | null;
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

function buildSeatSlotKeyFromSeat(
  seat: Pick<LayoutSlotSeatRow, 'seat_id' | 'row' | 'name' | 'col' | 'zone_id'>,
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

function buildSeatIdBySlotKeyMap(seats: LayoutSlotSeatRow[], chartId: string): Map<string, string> {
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

function isLayoutSeatUnavailable(status: string | null): boolean {
  if (!status || status === 'AVAILABLE' || status === 'HIDDEN') return false;
  return UNAVAILABLE_LAYOUT_SEAT_STATUSES.has(status);
}

function computeSeatAvailabilityFromMerged(
  mergedSeats: MergedSeatRow[],
  reservationLines: ReservationSeatLine[],
  seatIdBySlotKey: Map<string, string>,
): ScheduleSeatAvailability {
  if (mergedSeats.length === 0) {
    return { is_sold_out: false, available_seats: 0 };
  }

  const unavailableSeatIds = new Set<string>();

  for (const seat of mergedSeats) {
    if (isLayoutSeatUnavailable(seat.status)) {
      unavailableSeatIds.add(seat.seat_id);
    }
  }

  for (const line of reservationLines) {
    const seatId = resolveLayoutSeatId(line, seatIdBySlotKey);
    if (seatId) unavailableSeatIds.add(seatId);
  }

  const available_seats = Math.max(0, mergedSeats.length - unavailableSeatIds.size);

  return {
    is_sold_out: available_seats === 0,
    available_seats,
  };
}

/**
 * Merges master + per-schedule seat overrides in SQL (one row per schedule/seat).
 * Excludes HIDDEN seats so downstream logic only sees sellable seats.
 */
async function fetchMergedSellableSeats(pairs: SeatBookingSchedule[]): Promise<MergedSeatRow[]> {
  if (pairs.length === 0) return [];

  const scheduleIds = pairs.map(p => p.scheduleId);
  const layoutIds = pairs.map(p => p.layoutId);

  return prisma.$queryRaw<MergedSeatRow[]>`
    WITH schedule_layout AS (
      SELECT *
      FROM UNNEST(
        ${scheduleIds}::int[],
        ${layoutIds}::int[]
      ) AS t(schedule_id, layout_id)
    ),
    ranked_seats AS (
      SELECT
        sl.schedule_id,
        s.seat_id,
        s.status::text AS status,
        ROW_NUMBER() OVER (
          PARTITION BY sl.schedule_id, s.seat_id
          ORDER BY CASE
            WHEN s.schedule_id = sl.schedule_id THEN 0
            WHEN s.schedule_id IS NULL THEN 1
            ELSE 2
          END
        ) AS rn
      FROM schedule_layout sl
      INNER JOIN seats s
        ON s.screen_layout_id = sl.layout_id
        AND s.is_deleted = false
        AND s.is_active = true
        AND (s.schedule_id IS NULL OR s.schedule_id = sl.schedule_id)
    )
    SELECT schedule_id, seat_id, status
    FROM ranked_seats
    WHERE rn = 1
      AND (status IS NULL OR status <> 'HIDDEN')
  `;
}

/**
 * One geometry row per layout seat (schedule override wins over master) for slot-key resolution.
 */
async function fetchLayoutSlotSeats(
  layoutIds: number[],
  scheduleIds: number[],
): Promise<LayoutSlotSeatRow[]> {
  if (layoutIds.length === 0) return [];

  return prisma.$queryRaw<LayoutSlotSeatRow[]>`
    SELECT DISTINCT ON (s.screen_layout_id, s.seat_id)
      s.screen_layout_id AS layout_id,
      s.seat_id,
      s.row,
      s.name,
      s.col,
      s.zone_id
    FROM seats s
    WHERE s.screen_layout_id IN (${Prisma.join(layoutIds)})
      AND s.is_deleted = false
      AND s.is_active = true
      AND (
        s.schedule_id IS NULL
        OR s.schedule_id IN (${Prisma.join(scheduleIds)})
      )
    ORDER BY
      s.screen_layout_id,
      s.seat_id,
      CASE WHEN s.schedule_id IS NULL THEN 1 ELSE 0 END
  `;
}

async function fetchActiveReservationSeatLines(
  scheduleIds: number[],
): Promise<ReservationSeatLine[]> {
  if (scheduleIds.length === 0) return [];

  const now = new Date();

  return prisma.reservation_item.findMany({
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
}

function groupMergedSeatsBySchedule(rows: MergedSeatRow[]): Map<number, MergedSeatRow[]> {
  const bySchedule = new Map<number, MergedSeatRow[]>();
  for (const row of rows) {
    const list = bySchedule.get(row.schedule_id) ?? [];
    list.push(row);
    bySchedule.set(row.schedule_id, list);
  }
  return bySchedule;
}

function groupReservationsBySchedule(
  rows: ReservationSeatLine[],
): Map<number, ReservationSeatLine[]> {
  const bySchedule = new Map<number, ReservationSeatLine[]>();
  for (const row of rows) {
    if (row.schedule_id == null) continue;
    const list = bySchedule.get(row.schedule_id) ?? [];
    list.push(row);
    bySchedule.set(row.schedule_id, list);
  }
  return bySchedule;
}

function groupSlotSeatsByLayout(rows: LayoutSlotSeatRow[]): Map<number, LayoutSlotSeatRow[]> {
  const byLayout = new Map<number, LayoutSlotSeatRow[]>();
  for (const row of rows) {
    const list = byLayout.get(row.layout_id) ?? [];
    list.push(row);
    byLayout.set(row.layout_id, list);
  }
  return byLayout;
}

const DEFAULT_SEAT_AVAILABILITY: ScheduleSeatAvailability = {
  is_sold_out: false,
  available_seats: null,
};

/**
 * Returns seat availability per schedule id.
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

  const eventConfigs = await prisma.event_config.findMany({
    where: {
      schedule_id: { in: uniqueIds },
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

  if (seatBookingSchedules.length === 0) return result;

  const seatBookingScheduleIds = seatBookingSchedules.map(s => s.scheduleId);
  const uniqueLayoutIds = [...new Set(seatBookingSchedules.map(s => s.layoutId))];

  const [mergedSeats, slotSeats, reservationLines] = await Promise.all([
    fetchMergedSellableSeats(seatBookingSchedules),
    fetchLayoutSlotSeats(uniqueLayoutIds, seatBookingScheduleIds),
    fetchActiveReservationSeatLines(seatBookingScheduleIds),
  ]);

  const mergedBySchedule = groupMergedSeatsBySchedule(mergedSeats);
  const reservationsBySchedule = groupReservationsBySchedule(reservationLines);
  const slotSeatsByLayout = groupSlotSeatsByLayout(slotSeats);

  const chartIdByLayout = new Map<number, string>();
  for (const schedule of seatBookingSchedules) {
    if (!chartIdByLayout.has(schedule.layoutId)) {
      chartIdByLayout.set(schedule.layoutId, schedule.chartId);
    }
  }

  const seatIdBySlotKeyByLayout = new Map<number, Map<string, string>>();
  for (const [layoutId, seats] of slotSeatsByLayout) {
    const chartId = chartIdByLayout.get(layoutId);
    if (!chartId) continue;
    seatIdBySlotKeyByLayout.set(layoutId, buildSeatIdBySlotKeyMap(seats, chartId));
  }

  for (const { scheduleId, layoutId } of seatBookingSchedules) {
    result.set(
      scheduleId,
      computeSeatAvailabilityFromMerged(
        mergedBySchedule.get(scheduleId) ?? [],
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
