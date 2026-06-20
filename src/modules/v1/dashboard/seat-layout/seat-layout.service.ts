import {
  Prisma,
  type Prisma as PrismaTypes,
  reservation_item_seat_status,
  seat_status,
  seat_type,
} from '@prisma/client';
import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import type { SaveSeatLayoutBody } from './seat-layout.types';
import { computeWorldBoundsFromScreenMeta } from './layout-geometry-bounds';
import {
  resolveScheduleAccess,
  scheduleUsesSaleChannelOverrides,
} from '@/modules/v1/external-new/utils/schedule-sale-channel-access';
import crypto from 'crypto';

import _ from 'lodash';
import { assertEventLayoutChangeAllowed } from '@/utils/event-booking-done.helper';

/** Mirrors booking `buildEventSeatSlotKey` so overlay matches stored `reservation_item.seat_slot_key`. */
function strSeat(val: unknown): string {
  if (val == null) return '';
  return String(val).trim();
}

function buildLayoutSeatSlotKeyForOverlay(seat: any, chartFallback: string): string {
  const rowNumRaw = seat?.sl_row_num ?? seat?.row ?? seat?.seat_row;
  const colNumRaw = seat?.sl_col_num ?? seat?.col;
  const rowNum = Number(rowNumRaw);
  const colNum = Number(colNumRaw);
  const rawLabel = strSeat(seat?.sl_seat_name ?? seat?.seat_number ?? seat?.label);
  const normalizedLabel = rawLabel.replace(/^([A-Za-z]+)[\s_-]+(\d+)$/, '$1$2').trim();
  const m = normalizedLabel.match(/^([A-Za-z]+)(\d+)$/);
  const seat_row = m?.[1]
    ? String(m[1]).toUpperCase()
    : strSeat(rowNumRaw) || (Number.isFinite(rowNum) ? String(rowNum) : '');
  const seat_number = m?.[2]
    ? String(m[2])
    : rawLabel || (Number.isFinite(colNum) ? String(colNum) : '');
  const seat_chart_id = strSeat(seat?.seat_chart_id ?? seat?.chart_id) || chartFallback || '';
  const zone_id = strSeat(seat?.zone_id ?? seat?.zoneId);
  const meta = seat?.sl_meta_data;
  const layout_seat_id = strSeat(
    meta?.id ??
      meta?.seatId ??
      meta?.seat_id ??
      seat?.meta?.id ??
      seat?.id ??
      seat?.seat_uid ??
      seat?.seatUid,
  );
  return layout_seat_id
    ? `${seat_chart_id}|${zone_id}|${seat_row}|${seat_number}|${layout_seat_id}`
    : `${seat_chart_id}|${zone_id}|${seat_row}|${seat_number}`;
}

function stringifyMeta(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function getCleanedSeatId(seatId: string): string {
  return seatId.replace('_seat_', '');
}

const SEAT_ROW_COMPARE_KEYS = [
  'row',
  'name',
  'col',
  'ticket_class_id',
  'status',
  'group_id',
  'reserve_type_id',
  'seat_id',
  'Xposition',
  'Yposition',
  'rotation',
  'is_table_seat',
  'is_round',
  'zone_id',
  'zone_name',
  'gate_id',
  'gate_name',
  'seat_type',
  'is_standing_section',
  'standing_id',
  'standing_name',
] as const;

function pickSeatRowCompareFields(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of SEAT_ROW_COMPARE_KEYS) {
    out[key] = row[key] ?? null;
  }
  return out;
}

type LayoutSeatRowData = {
  row: number | null;
  name: string | null;
  col: number | null;
  ticket_class_id: number | null;
  status: number;
  group_id: number | null;
  reserve_type_id: number | null;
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
  seat_type: seat_type;
  is_standing_section: boolean;
  standing_id: string | null;
  standing_name: string | null;
};

/** Legacy layout meta uses numeric status (0 = available). */
const API_STATUS_TO_SEAT: Record<number, seat_status> = {
  0: seat_status.AVAILABLE,
  1: seat_status.HOLD,
  2: seat_status.BOOKED,
  3: seat_status.RESERVED,
  4: seat_status.BLOCKED,
  5: seat_status.HIDDEN,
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

function layoutSeatRowToPrismaData(
  seatRow: LayoutSeatRowData,
): Omit<LayoutSeatRowData, 'status'> & { status: seat_status } {
  const { status, ...rest } = seatRow;
  return { ...rest, status: apiStatusToSeatStatus(status) };
}

function buildSeatRowFromLayoutSeat(
  seat: any,
  zoneMap: Map<string, string>,
  incomingMeta: Record<string, unknown>,
): LayoutSeatRowData {
  const zoneId = seat?.sl_meta_data?.zone_id ?? null;
  const zoneName = zoneMap.get(String(zoneId));
  const isStanding = seat.is_open_seating_area === 'Y';
  const lookupKey = isStanding ? seat.sl_meta_data.standingSectionId : seat.sl_meta_data.id;
  const cleanedSeatId = getCleanedSeatId(String(lookupKey ?? ''));
  const elementsBySeatId = incomingMeta['elements'] as Record<string, any> | undefined;
  const seatsBySeatId = incomingMeta['seats'] as Record<string, any> | undefined;
  const meta = isStanding ? elementsBySeatId?.[cleanedSeatId] : seatsBySeatId?.[cleanedSeatId];
  const gateId = meta?.entry_gate_id ?? null;
  const gateName = meta?.entry_gate_name ?? null;
  const standingId = isStanding ? lookupKey : null;
  const standingName = isStanding ? (meta?.label ?? null) : null;
  const ticketClassId =
    seat?.screen_seat_type_id &&
    seat.screen_seat_type_id !== '' &&
    seat.screen_seat_type_id !== 'default'
      ? (Number(seat?.screen_seat_type_id) ?? null)
      : null;

  return {
    row: seat.sl_row_num,
    name: seat.sl_seat_name,
    col: seat.sl_col_num,
    ticket_class_id: ticketClassId,
    status: Number(seat.sl_seat_status),
    group_id: seat.sl_group_id,
    reserve_type_id: seat.seat_reserve_type_id,
    seat_id: getCleanedSeatId(seat.sl_meta_data.id),
    Xposition: seat.sl_meta_data.Xposition,
    Yposition: seat.sl_meta_data.Yposition,
    rotation: seat.sl_meta_data.rotation,
    is_table_seat: seat.sl_meta_data.isTableSeat ?? null,
    is_round: seat.sl_meta_data.is_round,
    zone_id: zoneId,
    zone_name: zoneName ?? meta?.zoneName ?? null,
    gate_id: gateId,
    gate_name: gateName,
    seat_type: seat.sl_meta_data.is_wheelchair ? seat_type.WHEELCHAIR : seat_type.NORMAL,
    is_standing_section: isStanding,
    standing_id: standingId,
    standing_name: standingName,
  };
}

function parseScreenMetaValue(meta: unknown): Record<string, unknown> {
  if (meta == null) return {};
  if (typeof meta === 'string') {
    const t = meta.trim();
    if (!t) return {};
    try {
      const parsed: unknown = JSON.parse(t);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof meta === 'object') return meta as Record<string, unknown>;
  return {};
}

function getEventSeatStatusOverrides(
  meta: unknown,
): Record<string, Record<string, reservation_item_seat_status>> {
  const obj = parseScreenMetaValue(meta);
  const raw = obj['eventSeatStatusOverrides'];
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, Record<string, reservation_item_seat_status>> = {};
  for (const [eventConfigId, seatsRaw] of Object.entries(raw as Record<string, unknown>)) {
    if (!seatsRaw || typeof seatsRaw !== 'object') continue;
    const seatMap: Record<string, reservation_item_seat_status> = {};
    for (const [seatId, statusRaw] of Object.entries(seatsRaw as Record<string, unknown>)) {
      const s = String(statusRaw ?? '')
        .trim()
        .toUpperCase();
      if (
        s === reservation_item_seat_status.SOLD ||
        s === reservation_item_seat_status.HOLD ||
        s === reservation_item_seat_status.RESERVED
      ) {
        seatMap[String(seatId).trim()] = s as reservation_item_seat_status;
      }
    }
    out[String(eventConfigId).trim()] = seatMap;
  }
  return out;
}

function normalizeRowNumberFromSeatLabel(rawLabel: string) {
  const normalizedLabel = String(rawLabel ?? '')
    .trim()
    .replace(/^([A-Za-z]+)[\s_-]+(\d+)$/, '$1$2');
  const m = normalizedLabel.match(/^([A-Za-z]+)(\d+)$/);
  if (!m) return null;
  return { seat_row: String(m[1]).toUpperCase(), seat_number: String(m[2]) };
}

function normalizeLayoutSeatMeta(meta: unknown): Record<string, unknown> {
  if (meta == null) return {};
  if (typeof meta === 'string') {
    try {
      const parsed: unknown = JSON.parse(meta);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof meta === 'object') return meta as Record<string, unknown>;
  return {};
}

function mergeReservationSeatStatus(
  a: reservation_item_seat_status | null | undefined,
  b: reservation_item_seat_status | null | undefined,
): reservation_item_seat_status | null {
  if (!a) return b ?? null;
  if (!b) return a;
  const rank = (s: reservation_item_seat_status) =>
    s === reservation_item_seat_status.SOLD
      ? 3
      : s === reservation_item_seat_status.RESERVED
        ? 2
        : 1;
  return rank(b) >= rank(a) ? b : a;
}

function getEventSeatTicketClassOverrides(meta: unknown): Record<string, Record<string, number>> {
  const obj = parseScreenMetaValue(meta);
  const raw = obj['eventSeatTicketClassOverrides'];
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, Record<string, number>> = {};
  for (const [eventConfigId, seatsRaw] of Object.entries(raw as Record<string, unknown>)) {
    if (!seatsRaw || typeof seatsRaw !== 'object') continue;
    const seatMap: Record<string, number> = {};
    for (const [seatId, classRaw] of Object.entries(seatsRaw as Record<string, unknown>)) {
      const n = Number(classRaw);
      if (Number.isFinite(n) && n > 0) {
        seatMap[String(seatId).trim()] = n;
      }
    }
    out[String(eventConfigId).trim()] = seatMap;
  }
  return out;
}

/**
 * Editor once set gateName to default "Gate" while label held the real name (e.g. "gate 1").
 * Sync both fields for API consumers that read gateName first.
 */
function reconcileEntryGateNamesInScreenMeta(meta: Record<string, unknown>): void {
  const elements = meta['elements'];
  if (!elements || typeof elements !== 'object') return;
  for (const el of Object.values(elements as Record<string, unknown>)) {
    if (!el || typeof el !== 'object') continue;
    const o = el as Record<string, unknown>;
    if (o['type'] !== 'entry-gate') continue;
    const g = typeof o['gateName'] === 'string' ? o['gateName'].trim() : '';
    const l = typeof o['label'] === 'string' ? o['label'].trim() : '';
    const display = l && g === 'Gate' && l !== 'Gate' ? l : g || l || 'Gate';
    o['gateName'] = display;
    o['label'] = display;
  }
}

/**
 * Build a lookup map of gate display name keyed by element id AND zoneId.
 * Used to correct per-seat `entry_gate_name` that may still hold the legacy default "Gate".
 */
function buildGateLookupFromScreenMeta(meta: Record<string, unknown>): Map<string, string> {
  const map = new Map<string, string>();
  const elements = meta['elements'];
  if (!elements || typeof elements !== 'object') return map;
  for (const el of Object.values(elements as Record<string, unknown>)) {
    if (!el || typeof el !== 'object') continue;
    const o = el as Record<string, unknown>;
    if (o['type'] !== 'entry-gate') continue;
    // After reconcile, gateName and label are already the correct display name.
    const display =
      (typeof o['gateName'] === 'string' ? o['gateName'].trim() : '') ||
      (typeof o['label'] === 'string' ? o['label'].trim() : '');
    if (!display || display === 'Gate') continue;
    // Index by element id
    if (typeof o['id'] === 'string' && o['id'].trim()) map.set(o['id'].trim(), display);
    // Index by zoneId
    if (typeof o['zoneId'] === 'string' && o['zoneId'].trim()) map.set(o['zoneId'].trim(), display);
  }
  return map;
}

/**
 * Apply the resolved gate display name to a seat's sl_meta_data.
 * Corrects stale "Gate" default stored when seats were last saved by the editor.
 */
function resolveGateNameForSeat(
  metaObj: Record<string, unknown>,
  gateLookup: Map<string, string>,
): string | null {
  // Prefer already-correct non-default name stored on the seat
  const stored =
    typeof metaObj['entry_gate_name'] === 'string' ? metaObj['entry_gate_name'].trim() : null;
  if (stored && stored !== 'Gate') return stored;

  // Fall back to lookup via entry_gate_zone_id or entry_gate_id
  const zoneId =
    typeof metaObj['entry_gate_zone_id'] === 'string' ? metaObj['entry_gate_zone_id'].trim() : null;
  const gateId =
    typeof metaObj['entry_gate_id'] === 'string' ? metaObj['entry_gate_id'].trim() : null;

  return (zoneId && gateLookup.get(zoneId)) || (gateId && gateLookup.get(gateId)) || stored || null;
}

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

/**
 * View hook expects each seat's `sl_meta_data` as a JSON string (legacy POS shape).
 */
function normalizeSeatsForPreview(layoutSeats: unknown): Record<string, unknown>[] {
  if (!Array.isArray(layoutSeats)) return [];
  return layoutSeats.map((seat: Record<string, unknown>) => {
    const meta = seat['sl_meta_data'];
    return {
      ...seat,
      sl_meta_data:
        typeof meta === 'string'
          ? meta
          : stringifyMeta(meta && Object.keys(meta as object).length ? meta : {}),
    };
  });
}

async function resolveLayoutForScreen(screenId: number) {
  const screen = await prisma.screen.findFirst({
    where: { id: screenId, is_deleted: false },
    include: {
      active_screen_layout: true,
    },
  });

  if (!screen) {
    throw new AppError('Screen not found', 404);
  }

  let layout = screen.active_screen_layout;
  if (!layout || layout.is_deleted) {
    layout =
      (await prisma.screen_layout.findFirst({
        where: { screen_id: screenId, is_deleted: false },
        orderBy: [{ updated_at: 'desc' }],
      })) ?? null;
  }

  return { screen, layout };
}

function editorPayloadFromLayout(
  screenId: number,
  layout: {
    id: number;
    label?: string | null;
    screen_meta_data: Prisma.JsonValue | null;
    sl_row_num_tot: number;
    sl_col_num_tot: number;
  } | null,
) {
  const metaRaw = layout?.screen_meta_data;
  const screen_meta_data =
    metaRaw == null ? null : typeof metaRaw === 'string' ? metaRaw : JSON.stringify(metaRaw);

  return {
    Records: {
      screenDetails: [
        {
          screen_id: screenId,
          screen_meta_data,
          sl_row_num_tot: layout?.sl_row_num_tot ?? 0,
          sl_col_num_tot: layout?.sl_col_num_tot ?? 0,
          screen_layout_id: layout?.id ?? null,
          label: layout?.label ?? null,
        },
      ],
    },
  };
}

type EditorSeatAvailabilityEntry = {
  seat_status: reservation_item_seat_status | null;
  is_booked: boolean;
  is_reserved: boolean;
  seat_status_locked?: boolean;
};

export class SeatLayoutService {
  private fallbackSeatTypeColor(seatTypeId: number): string {
    // Keep in sync with editor fallback palette (see seat-layout editor).
    const colors = [
      '#4A90E2', // Blue
      '#7ED321', // Green
      '#F5A623', // Orange
      '#E94B3C', // Red
      '#9013FE', // Purple
      '#50E3C2', // Teal
      '#B8E986', // Light green
      '#F8E71C', // Yellow
      '#F0932B', // Orange
      '#EB4D4B', // Red
      '#6C5CE7', // Purple
      '#A29BFE', // Light purple
      '#FD79A8', // Pink
      '#00B894', // Dark teal
      '#00CEC9', // Cyan
    ];
    const n = Number(seatTypeId);
    const idx = Number.isFinite(n) ? Math.abs(n) % colors.length : 0;
    return colors[idx] ?? '#CCCCCC';
  }

  /**
   * Public (no auth): Return a seat-layout payload for a given layout chart id and event occurrence (event_config).
   * Response is shaped like the legacy POS layout payload (see editor sample JSON).
   *
   * - `layout_chart_id` resolves to a `screen_layout` row via `chart_id`
   * - `event_config_id` is used to pick the `price_card_id` for seat pricing
   * - Pricing source: `event_pricing` rows joined to the schedule via
   *   `event_pricing_schedule`. If the schedule has active `schedule_sale_channel_override`
   *   rows, sale-channel access uses overrides only; otherwise `event_pricing_sale_channel`
   *   (and `distributor_ids` when `distributorId` is set).
   * - `screen_layout[].seat_price`: single max price (number) across that class's tiers.
   * - `screen_seat_type[].seat_price`: array of `{ name, price }` tiers
   *   (`name` = `event_pricing.det_section`, falling back to `det_section_code`).
   */

  async getSeatLayoutPublic(
    layoutChartId: string,
    eventConfigId: number,
    saleChannelId: number | null,
    distributorId: number | null,
    currencyCodeOverride?: string | null,
  ): Promise<{
    screen_layout: any[];
    screenDetails: any[];
    screen_seat_type: any[];
    screen_id: string;
    blocked_seats?: any[];
    currency_code?: string | null;
  }> {
    const chartId = String(layoutChartId ?? '').trim();
    if (!chartId) {
      throw new AppError('layout_chart_id is required', 400);
    }
    if (!Number.isFinite(eventConfigId) || eventConfigId <= 0) {
      throw new AppError('event_config_id is required', 400);
    }

    // console.log('distributorId', distributorId);
    // console.log('saleChannelId', saleChannelId);
    // console.log('currencyCodeOverride', currencyCodeOverride);
    // console.log('eventConfigId', eventConfigId);
    // console.log('layoutChartId', layoutChartId);

    // Resolve chart -> layout_id (raw SQL to avoid Prisma client drift)
    const rows = await prisma.$queryRaw<{ id: number; screen_id: number }[]>(Prisma.sql`
      SELECT sl.id, sl.screen_id
      FROM screen_layout sl
      WHERE sl.is_deleted = false
        AND sl.chart_id = ${chartId}
      LIMIT 1
    `);
    const layoutId = rows?.[0]?.id ?? null;
    if (!layoutId) {
      throw new AppError('Layout not found for layout_chart_id', 404);
    }

    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      select: { id: true, screen_id: true, layout_seats: true, screen_meta_data: true },
    });

    const eventConfig = await prisma.event_config.findFirst({
      where: { id: eventConfigId, is_deleted: false },
      select: {
        id: true,
        schedule: {
          select: {
            // price_card_id: true,
            id: true,
          },
        },
      },
    });

    if (!layout) {
      throw new AppError('Seat layout not found', 404);
    }

    if (!eventConfig) {
      throw new AppError('Event config not found', 404);
    }

    // const priceCardId = Number(eventConfig.schedule?.price_card_id);
    // if (!Number.isFinite(priceCardId) || priceCardId <= 0) {
    //   throw new AppError('Price card not found for event config', 404);
    // }

    const screenId = Number((layout as any).screen_id);
    const screen = await prisma.screen.findFirst({
      where: { id: screenId, is_deleted: false },
      select: {
        id: true,
        name: true,
        business_unit: {
          select: {
            country: { select: { currency: { select: { code: true } } } },
          },
        },
      },
    });
    const derivedCurrencyCode =
      currencyCodeOverride != null && String(currencyCodeOverride).trim() !== ''
        ? String(currencyCodeOverride).trim()
        : ((screen as any)?.business_unit?.country?.currency?.code ?? null);

    const rawSeats = Array.isArray(layout.layout_seats) ? layout.layout_seats : [];
    const manualStatusBySeatId =
      getEventSeatStatusOverrides((layout as any).screen_meta_data)[String(eventConfigId)] ?? {};
    const manualTicketClassBySeatId =
      getEventSeatTicketClassOverrides((layout as any).screen_meta_data)[String(eventConfigId)] ??
      {};

    // console.log('manualTicketClassBySeatId', manualTicketClassBySeatId);
    // console.log('manualStatusBySeatId', manualStatusBySeatId);

    // Overlay seats tied to active reservations for this event (schedule/occurrence).
    // Cart/checkout holds are `reservation_item` rows with `seat_slot_key` set.
    // IMPORTANT: `eventConfigId` is `event_config.id` (not `schedule.id`).
    // Resolve `schedule_id` from `event_config` to match reservation lines.
    const scheduleIdForEventConfig =
      (
        await prisma.event_config.findFirst({
          where: { id: eventConfigId, is_deleted: false },
          select: { schedule_id: true },
        })
      )?.schedule_id ?? null;

    const heldReservationSeatLines =
      scheduleIdForEventConfig && Number.isFinite(Number(scheduleIdForEventConfig))
        ? await prisma.reservation_item.findMany({
            where: {
              schedule_id: Number(scheduleIdForEventConfig), // block per-schedule
              is_deleted: false,
              seat_slot_key: { not: '' },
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
              seat_chart_id: true,
              zone_id: true,
              seat_row_name: true,
              seat_number: true,
              layout_seat_id: true,
              seat_status: true,
              seat_release_time: true,
            },
          })
        : [];

    let clientSaleChannelCode: string | null = null;
    if (saleChannelId != null) {
      const channel = await prisma.sale_channel.findFirst({
        where: { id: saleChannelId, is_deleted: false },
        select: { code: true },
      });
      clientSaleChannelCode = channel?.code ?? null;
    }

    const dbBlockedSeats = await prisma.seats.findMany({
      where: {
        screen_layout_id: layoutId,
        status: seat_status.BLOCKED,
        is_deleted: false,
        is_active: true,
        OR: [
          { schedule_id: scheduleIdForEventConfig ? Number(scheduleIdForEventConfig) : null },
          { schedule_id: null },
        ],
      },
      include: {
        blocked_type: { select: { name: true, code: true } },
        sale_channel: { select: { name: true, code: true } },
      },
    });

    const blockedSeatBySeatId = new Map<string, typeof dbBlockedSeats[0]>();
    for (const seat of dbBlockedSeats.filter(s => s.schedule_id == null)) {
      blockedSeatBySeatId.set(seat.seat_id, seat);
    }
    for (const seat of dbBlockedSeats.filter(s => s.schedule_id != null)) {
      blockedSeatBySeatId.set(seat.seat_id, seat);
    }

    const activeBlockedSeatBySeatId = new Map<string, typeof dbBlockedSeats[0]>();
    for (const [seatId, seat] of blockedSeatBySeatId) {
      if (seat.blocked_until && new Date(seat.blocked_until) < new Date()) {
        continue;
      }
      activeBlockedSeatBySeatId.set(seatId, seat);
    }

    const hasSeatsInDb = await prisma.seats.count({
      where: { screen_layout_id: layoutId, is_deleted: false },
    });

    const mergeReservationSeatStatus = (
      a: reservation_item_seat_status | null | undefined,
      b: reservation_item_seat_status | null | undefined,
    ): reservation_item_seat_status | null => {
      if (!a) return b ?? null;
      if (!b) return a;
      const rank = (s: reservation_item_seat_status) =>
        s === reservation_item_seat_status.SOLD
          ? 3
          : s === reservation_item_seat_status.RESERVED
            ? 2
            : 1;
      return rank(b) >= rank(a) ? b : a;
    };

    const slotKeyToStatus = new Map<string, reservation_item_seat_status>();
    const compositeToStatus = new Map<string, reservation_item_seat_status>();

    for (const b of heldReservationSeatLines) {
      const st = (b as { seat_status: reservation_item_seat_status }).seat_status;
      if (!st) continue;
      const sk = String((b as any).seat_slot_key ?? '').trim();
      if (sk) {
        const next = mergeReservationSeatStatus(slotKeyToStatus.get(sk), st);
        if (next) slotKeyToStatus.set(sk, next);
      }
      const c = String(b.seat_chart_id ?? '').trim() || chartId;
      const z = String(b.zone_id ?? '').trim();
      const r = String(b.seat_row_name ?? '')
        .trim()
        .toUpperCase();
      const n = String(b.seat_number ?? '').trim();
      const lid = String((b as any)?.layout_seat_id ?? '').trim();
      if (!c || !r || !n) continue;
      const comp = lid ? `${c}|${z}|${r}|${n}|${lid}` : `${c}|${z}|${r}|${n}`;
      const nextC = mergeReservationSeatStatus(compositeToStatus.get(comp), st);
      if (nextC) compositeToStatus.set(comp, nextC);
    }

    const reservedSlotKeys = new Set(slotKeyToStatus.keys());

    const bookedSlotKeys = new Set(
      [...slotKeyToStatus.entries()]
        .filter(([, s]) => s === reservation_item_seat_status.SOLD)
        .map(([k]) => k),
    );

    const bookedComposite = new Set<string>(
      [...compositeToStatus.entries()]
        .filter(([, s]) => s === reservation_item_seat_status.SOLD)
        .map(([k]) => k),
    );

    const blocked_seats = heldReservationSeatLines.map(b => {
      const st = (b as { seat_status: reservation_item_seat_status }).seat_status;
      return {
        seat_chart_id: String(b.seat_chart_id ?? '').trim() || chartId,
        zone_id: String(b.zone_id ?? '').trim() || null,
        seat_row_name:
          String(b.seat_row_name ?? '')
            .trim()
            .toUpperCase() || null,
        seat_number: String(b.seat_number ?? '').trim() || null,
        layout_seat_id: String((b as any)?.layout_seat_id ?? '').trim() || null,
        seat_status: st,
        is_reserved:
          st === reservation_item_seat_status.HOLD || st === reservation_item_seat_status.RESERVED,
        is_booked: st === reservation_item_seat_status.SOLD,
        seat_release_time: (b as any)?.seat_release_time ?? null,
      };
    });

    const reservedComposite = new Set<string>(compositeToStatus.keys());

    const normalizeRowNumberFromLabel = (rawLabel: string) => {
      const normalizedLabel = String(rawLabel ?? '')
        .trim()
        .replace(/^([A-Za-z]+)[\s_-]+(\d+)$/, '$1$2');
      const m = normalizedLabel.match(/^([A-Za-z]+)(\d+)$/);
      if (!m) return null;
      return { seat_row: String(m[1]).toUpperCase(), seat_number: String(m[2]) };
    };

    // Collect ticket class ids from seats + per-schedule overrides
    const overrideSeatTypeIds = Array.from(
      new Set(
        Object.values(manualTicketClassBySeatId)
          .map(v => Number(v))
          .filter((n): n is number => Number.isFinite(n) && n > 0),
      ),
    );

    // Collect ticket class ids from seats
    const seatTypeIds = Array.from(
      new Set([
        ...rawSeats
          .map((s: any) => Number(s?.screen_seat_type_id))
          .filter((n: any) => Number.isFinite(n) && n > 0),
        ...overrideSeatTypeIds,
      ]),
    );

    const [ticketClasses] = await Promise.all([
      seatTypeIds.length
        ? prisma.ticket_class.findMany({
            where: { id: { in: seatTypeIds }, is_deleted: false, is_active: true },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      // priceCardId > 0
      //   ? prisma.price_card.findFirst({
      //       where: { id: priceCardId, is_deleted: false, is_active: true },
      //       select: {
      //         price_on_class: true,
      //         priceCardClasses: {
      //           select: {
      //             ticket_class_id: true,
      //             price: true,
      //             priceCardTicketTypes: {
      //               select: { price: true },
      //               orderBy: [{ price: 'asc' }],
      //               take: 1,
      //             },
      //           },
      //         },
      //       },
      //     })
      //   : Promise.resolve(null),
    ]);

    const ticketClassNameById = new Map<number, string>();
    for (const tc of ticketClasses) {
      if (tc?.id != null && tc?.name) ticketClassNameById.set(tc.id, tc.name);
    }

    // Resolve per-class pricing tiers from `event_pricing` (name = `det_section`),
    // scoped to the current schedule and sale channel / override rules.
    const pricingTiersByClassId = new Map<number, { name: string; price: number }[]>();
    const emptySeatPricing: { name: string; price: number }[] = [];

    if (seatTypeIds.length > 0 && scheduleIdForEventConfig != null) {
      const scheduleIdNum = Number(scheduleIdForEventConfig);
      const productRow = await prisma.schedule.findFirst({
        where: { id: scheduleIdNum, is_deleted: false },
        select: { product_id: true },
      });
      const productIdForPricing = productRow?.product_id ?? null;

      let usesScheduleSaleChannelOverrides = false;
      let allowEventPricingFetch = true;

      if (saleChannelId != null && Number.isFinite(scheduleIdNum) && scheduleIdNum > 0) {
        usesScheduleSaleChannelOverrides = await scheduleUsesSaleChannelOverrides(scheduleIdNum);
        // console.log('usesScheduleSaleChannelOverrides', usesScheduleSaleChannelOverrides);

        if (usesScheduleSaleChannelOverrides) {
          // console.log('usesScheduleSaleChannelOverrides 1');
          if (
            distributorId != null &&
            Number.isFinite(Number(distributorId)) &&
            Number(distributorId) > 0
          ) {
            // console.log('usesScheduleSaleChannelOverrides 2');
            const { allowedScheduleIds } = await resolveScheduleAccess([scheduleIdNum], {
              saleChannelId,
              distributorId: Number(distributorId),
            });
            allowEventPricingFetch = allowedScheduleIds.has(scheduleIdNum);
          } else {
            const overrideForChannel = await prisma.schedule_sale_channel_override.findFirst({
              where: {
                schedule_id: scheduleIdNum,
                sale_channel_id: saleChannelId,
                is_deleted: false,
                is_active: true,
              },
              select: { id: true },
            });
            allowEventPricingFetch = Boolean(overrideForChannel);
            // console.log('allowEventPricingFetch', allowEventPricingFetch);
          }
        }
      }

      if (productIdForPricing != null && allowEventPricingFetch) {
        // console.log('usesScheduleSaleChannelOverrides 3');
        const eventPricings = await prisma.event_pricing.findMany({
          where: {
            product_id: productIdForPricing,
            ticket_class_id: { in: seatTypeIds },
            is_deleted: false,
            is_active: true,
            // eventPricingVouchers: { none: {} },
            pricing_tag: 'REGULAR',
            eventPricingSchedules: {
              some: {
                schedule_id: scheduleIdNum,
                is_deleted: false,
                is_active: true,
              },
            },
            ...(!usesScheduleSaleChannelOverrides && saleChannelId != null
              ? {
                  eventPricingSaleChannels: {
                    some: {
                      sale_channel_id: saleChannelId,
                      is_deleted: false,
                      is_active: true,
                      ...(distributorId != null &&
                      Number.isFinite(Number(distributorId)) &&
                      Number(distributorId) > 0
                        ? { distributor_ids: { array_contains: Number(distributorId) } }
                        : {}),
                    },
                  },
                }
              : {}),
          },
          select: {
            ticket_class_id: true,
            price: true,
            det_section: true,
            det_section_code: true,
            display_det_section_code: true,
            eventPricingSaleChannels: {
              select: {
                sale_channel_id: true,
                distributor_ids: true,
              },
            },
          },
          orderBy: [{ price: 'asc' }],
        });

        // console.log('eventPricings', eventPricings);

        for (const ep of eventPricings) {
          if (!usesScheduleSaleChannelOverrides) {
            const channels = ep.eventPricingSaleChannels ?? [];
            const relevant =
              saleChannelId != null
                ? channels.filter(c => c.sale_channel_id === saleChannelId)
                : channels;
            const flatDistributorIds = relevant.flatMap(c => c.distributor_ids ?? []).map(Number);

            if (
              distributorId != null &&
              Number.isFinite(Number(distributorId)) &&
              Number(distributorId) > 0
            ) {
              if (!flatDistributorIds.includes(Number(distributorId))) continue;
            }
          }

          const classId = Number(ep.ticket_class_id);
          const price = Number(ep.price ?? 0);
          if (!Number.isFinite(classId) || classId <= 0 || !Number.isFinite(price)) continue;

          const displayDetSectionCode = ep.display_det_section_code?.trim();
          const nameRaw =
            displayDetSectionCode ||
            (ep.det_section != null && String(ep.det_section).trim() !== ''
              ? String(ep.det_section).trim()
              : ep.det_section_code != null && String(ep.det_section_code).trim() !== ''
                ? String(ep.det_section_code).trim()
                : '');

          const tier = { name: nameRaw, price };
          const list = pricingTiersByClassId.get(classId) ?? [];
          const dedupeKey = `${nameRaw}\0${price}`;
          const dup = list.some(t => `${t.name}\0${t.price}` === dedupeKey);
          if (!dup) list.push(tier);
          pricingTiersByClassId.set(classId, list);
        }

        for (const list of pricingTiersByClassId.values()) {
          list.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
        }
      }
    }

    const seatPricingForClassId = (classId: number | null | undefined) => {
      if (classId == null || !Number.isFinite(Number(classId)) || Number(classId) <= 0) {
        return emptySeatPricing;
      }
      return pricingTiersByClassId.get(Number(classId)) ?? emptySeatPricing;
    };

    const normalizeMeta = (meta: any) => {
      if (meta == null) return {};
      if (typeof meta === 'string') {
        try {
          const parsed = JSON.parse(meta);
          return parsed && typeof parsed === 'object' ? parsed : {};
        } catch {
          return {};
        }
      }
      if (typeof meta === 'object') return meta;
      return {};
    };

    const screenMetaParsed = parseScreenMetaValue((layout as any).screen_meta_data);
    const elements = (screenMetaParsed as any)?.elements || {};

    const screen_layout = rawSeats.map((seat: any) => {
      const screenSeatTypeId = Number(seat?.screen_seat_type_id);
      const sstSeatType = ticketClassNameById.get(screenSeatTypeId) ?? seat?.sst_seat_type ?? null;
      const seatPriceTiers = seatPricingForClassId(screenSeatTypeId);

      const metaObj = normalizeMeta(seat?.sl_meta_data);
      let zoneName: string | null = null;
      let gateName: string | null = null;
      let zoneIdResolved: string | null = null;

      // ✅ HANDLE OPEN (STANDING SECTION)
      if (seat?.is_open_seating_area === 'Y') {
        const sectionId = metaObj?.standingSectionId;

        if (sectionId && elements[sectionId]) {
          const section = elements[sectionId];

          zoneName = section.label || null;
          gateName = section.entry_gate_name || null;
          zoneIdResolved = sectionId;
        }
      }
      const zoneId = String(seat?.zone_id ?? metaObj?.zone_id ?? metaObj?.zoneId ?? '').trim();
      const label = String(seat?.sl_seat_name ?? metaObj?.label ?? '').trim();
      const parsed = label ? normalizeRowNumberFromLabel(label) : null;
      const layoutSeatId = String(metaObj?.id ?? metaObj?.seatId ?? metaObj?.seat_id ?? '').trim();
      const compositeKey =
        parsed != null
          ? layoutSeatId
            ? `${chartId}|${zoneId}|${parsed.seat_row}|${parsed.seat_number}|${layoutSeatId}`
            : `${chartId}|${zoneId}|${parsed.seat_row}|${parsed.seat_number}`
          : '';
      const seatForSlotKey = {
        ...seat,
        sl_seat_name: seat?.sl_seat_name ?? (metaObj as any)?.label,
        sl_meta_data: metaObj,
        zone_id: seat?.zone_id ?? (metaObj as any)?.zone_id ?? (metaObj as any)?.zoneId,
        zoneId: seat?.zone_id ?? (metaObj as any)?.zone_id ?? (metaObj as any)?.zoneId,
        seat_chart_id: seat?.seat_chart_id ?? seat?.chart_id ?? chartId,
        chart_id: chartId,
      };
      const slotKey = buildLayoutSeatSlotKeyForOverlay(seatForSlotKey, chartId);
      const isReserved =
        reservedSlotKeys.has(slotKey) ||
        (!!compositeKey &&
          (reservedComposite.has(compositeKey) ||
            // Back-compat: older reservation_item rows saved before layout_seat_id existed.
            (layoutSeatId
              ? reservedComposite.has(
                  `${chartId}|${zoneId}|${parsed?.seat_row}|${parsed?.seat_number}`,
                )
              : false)));

      const isBooked =
        bookedSlotKeys.has(slotKey) ||
        (!!compositeKey &&
          (bookedComposite.has(compositeKey) ||
            (layoutSeatId
              ? bookedComposite.has(
                  `${chartId}|${zoneId}|${parsed?.seat_row}|${parsed?.seat_number}`,
                )
              : false)));

      const fromReservation = mergeReservationSeatStatus(
        mergeReservationSeatStatus(
          slotKeyToStatus.get(slotKey),
          compositeKey ? compositeToStatus.get(compositeKey) : null,
        ),
        layoutSeatId && parsed
          ? compositeToStatus.get(`${chartId}|${zoneId}|${parsed.seat_row}|${parsed.seat_number}`)
          : null,
      );

      const manualSeatStatus = (() => {
        const id = String(
          (metaObj as any)?.id ?? (metaObj as any)?.seatId ?? (metaObj as any)?.seat_id ?? '',
        ).trim();
        return id ? (manualStatusBySeatId[id] ?? null) : null;
      })();

      const manualTicketClassId = (() => {
        const id = String(
          (metaObj as any)?.id ?? (metaObj as any)?.seatId ?? (metaObj as any)?.seat_id ?? '',
        ).trim();
        const next = id ? Number(manualTicketClassBySeatId[id]) : NaN;
        return Number.isFinite(next) && next > 0 ? next : null;
      })();

      const effectiveScreenSeatTypeId =
        manualTicketClassId ??
        (Number.isFinite(screenSeatTypeId) && screenSeatTypeId > 0 ? screenSeatTypeId : null);

      const effectiveSeatTypeName =
        (effectiveScreenSeatTypeId != null
          ? ticketClassNameById.get(effectiveScreenSeatTypeId)
          : null) ??
        seat?.sst_seat_type ??
        null;

      const effectiveSeatPriceTiers = seatPricingForClassId(effectiveScreenSeatTypeId);

      const seat_status: reservation_item_seat_status | null =
        fromReservation ??
        manualSeatStatus ??
        (isBooked
          ? reservation_item_seat_status.SOLD
          : isReserved
            ? reservation_item_seat_status.HOLD
            : null);

      const isSold = seat_status === reservation_item_seat_status.SOLD;
      const isHeldOrReserved =
        seat_status === reservation_item_seat_status.HOLD ||
        seat_status === reservation_item_seat_status.RESERVED;

      const seatPriceTiersForSeat =
        effectiveSeatPriceTiers.length > 0 ? effectiveSeatPriceTiers : seatPriceTiers;
      const maxSeatPrice =
        seatPriceTiersForSeat.length > 0
          ? seatPriceTiersForSeat.reduce((acc, t) => (t.price > acc ? t.price : acc), 0)
          : 0;

      const id = String(
        (metaObj as any)?.id ?? (metaObj as any)?.seatId ?? (metaObj as any)?.seat_id ?? '',
      ).trim();
      const activeDbBlock = id ? activeBlockedSeatBySeatId.get(id) : null;
      const isEligible = activeDbBlock
        ? isBlockedSeatEligibleForChannel(activeDbBlock, saleChannelId, clientSaleChannelCode)
        : false;
      const isBlocked = activeDbBlock && !isEligible;

      let initialStatus = seat?.sl_seat_status ?? '0';
      if (hasSeatsInDb > 0 && initialStatus === '4' && !activeDbBlock) {
        initialStatus = '0';
      }

      return {
        ...seat,
        screen_seat_type_id: effectiveScreenSeatTypeId ?? seat?.screen_seat_type_id ?? null,
        sst_seat_type: effectiveSeatTypeName ?? sstSeatType,
        seat_price: maxSeatPrice,
        sl_meta_data: metaObj,
        sl_seat_status: isSold || isHeldOrReserved ? '1' : isBlocked ? '4' : initialStatus,
        zone_name: zoneName ?? null,
        gate_name: gateName ?? null,
        zone_id: zoneIdResolved ?? zoneId ?? null,
        seat_status,
        is_booked: isSold,
        is_reserved: isHeldOrReserved,
        seat_status_locked: Boolean(fromReservation),
      };
    });

    const screen_seat_type = seatTypeIds
      .slice()
      .sort((a, b) => a - b)
      .map((id, idx) => ({
        sst_id: id,
        sst_seat_type: ticketClassNameById.get(id) ?? null,
        // Keys requested by client sample payload
        sstg_id: 5, // Not available in current mapping; keeping a stable default
        sst_seat_color_code: this.fallbackSeatTypeColor(id),
        sst_order: idx + 1,
        sst_is_active: 'Y',
        seat_price:
          seatPricingForClassId(id).length > 0
            ? seatPricingForClassId(id).reduce((acc, t) => (t.price > acc ? t.price : acc), 0)
            : 0,
        all_seat_prices: seatPricingForClassId(id),
      }));

    const screenMetaForResponse = JSON.parse(JSON.stringify(screenMetaParsed)) as Record<
      string,
      unknown
    >;
    reconcileEntryGateNamesInScreenMeta(screenMetaForResponse);
    const gateLookup = buildGateLookupFromScreenMeta(screenMetaForResponse);

    // Patch each seat's entry_gate_name using the reconciled gate lookup so that
    // stale "Gate" defaults stored on individual seats get corrected to the real name.
    if (gateLookup.size > 0) {
      for (const seat of screen_layout) {
        if (!seat || typeof seat !== 'object') continue;
        const meta = seat.sl_meta_data;
        if (!meta || typeof meta !== 'object') continue;
        const resolved = resolveGateNameForSeat(meta as Record<string, unknown>, gateLookup);
        if (resolved) {
          (meta as Record<string, unknown>)['entry_gate_name'] = resolved;
          // Also expose as a top-level field so the POS can read it without digging into sl_meta_data
          (seat as any).entry_gate_name = resolved;
        }
      }
    }

    for (const seat of activeBlockedSeatBySeatId.values()) {
      if (compositeToStatus.has(`${chartId}|${seat.zone_id}|${seat.row}|${seat.col}|${seat.seat_id}`) ||
          slotKeyToStatus.has(seat.seat_id)) {
        continue;
      }

      const isEligible = isBlockedSeatEligibleForChannel(seat, saleChannelId, clientSaleChannelCode);

      const parsed = seat.name ? normalizeRowNumberFromLabel(seat.name) : null;
      const seatRowName = parsed ? parsed.seat_row : String(seat.row ?? '');
      const seatNumber = parsed ? parsed.seat_number : String(seat.name ?? '');

      blocked_seats.push({
        seat_chart_id: chartId,
        zone_id: seat.zone_id || null,
        seat_row_name: seatRowName || null,
        seat_number: seatNumber || null,
        layout_seat_id: seat.seat_id,
        seat_status: 'BLOCKED' as any,
        is_reserved: !isEligible,
        is_booked: !isEligible,
        seat_release_time: null,
        blocked_by: 'system',
        blocked_reason: 'blocked',
        blocked_type_code: seat.blocked_type?.code || null,
        sale_channel_id: seat.sale_channel_id || null,
        sale_channel_code: seat.sale_channel?.code || null,
        sale_channel_name: seat.sale_channel?.name || null,
        blocked_until: seat.blocked_until ? seat.blocked_until.toISOString() : null,
      } as any);
    }

    const screenDetails = [
      {
        screen_id: screenId,
        screen_name: screen?.name ?? null,
        screen_meta_data: screenMetaForResponse,
        screen_layout_id: layoutId,
      },
    ];

    return {
      screen_layout,
      screenDetails,
      screen_seat_type,
      screen_id: String(screenId),
      blocked_seats,
      currency_code: derivedCurrencyCode,
    };
  }

  async listLayoutsByBusinessUnit(businessUnitId: number, productId?: number) {
    const hasProductScope = productId != null && productId > 0;

    const layouts = hasProductScope
      ? await prisma.$queryRaw<
          {
            id: number;
            label: string | null;
            sort_order: number;
            is_draft: boolean;
            screen_id: number;
            product_id: number | null;
            screen_name: string;
          }[]
        >(Prisma.sql`
          SELECT
            sl.id,
            sl.label,
            sl.sort_order,
            sl.is_draft,
            sl.screen_id,
            sl.product_id,
            s.name AS screen_name
          FROM screen_layout sl
          INNER JOIN screen s ON s.id = sl.screen_id
          WHERE sl.is_deleted = false
            AND sl.is_active = true
            AND s.is_deleted = false
            AND s.business_unit_id = ${businessUnitId}
            AND (sl.product_id IS NULL OR sl.product_id = ${productId})
          ORDER BY s.sort_order ASC, s.name ASC, sl.sort_order ASC, sl.id ASC
        `)
      : await prisma.$queryRaw<
          {
            id: number;
            label: string | null;
            sort_order: number;
            is_draft: boolean;
            screen_id: number;
            product_id: number | null;
            screen_name: string;
          }[]
        >(Prisma.sql`
          SELECT
            sl.id,
            sl.label,
            sl.sort_order,
            sl.is_draft,
            sl.screen_id,
            sl.product_id,
            s.name AS screen_name
          FROM screen_layout sl
          INNER JOIN screen s ON s.id = sl.screen_id
          WHERE sl.is_deleted = false
            AND sl.is_active = true
            AND s.is_deleted = false
            AND s.business_unit_id = ${businessUnitId}
          ORDER BY s.sort_order ASC, s.name ASC, sl.sort_order ASC, sl.id ASC
        `);

    return (layouts ?? []).map(l => ({
      id: l.id,
      label: l.label,
      sort_order: l.sort_order,
      is_draft: l.is_draft,
      screen_id: l.screen_id,
      product_id: l.product_id,
      screen_name: l.screen_name,
    }));
  }

  async listLayoutsByScreen(screenId: number) {
    const screen = await prisma.screen.findFirst({
      where: { id: screenId, is_deleted: false },
    });
    if (!screen) {
      throw new AppError('Screen not found', 404);
    }

    const activeId = screen.active_screen_layout_id;

    // `chart_id` might not exist in older generated Prisma clients.
    // Use raw SQL so we can still return it for the dashboard list.
    const layouts = await prisma.$queryRaw<
      {
        id: number;
        label: string | null;
        chart_id: string | null;
        sort_order: number;
        is_draft: boolean;
        published_at: Date | null;
        sl_row_num_tot: number;
        sl_col_num_tot: number;
        updated_at: Date;
        created_at: Date;
      }[]
    >(Prisma.sql`
      SELECT
        sl.id,
        sl.label,
        sl.chart_id,
        sl.sort_order,
        sl.is_draft,
        sl.published_at,
        sl.sl_row_num_tot,
        sl.sl_col_num_tot,
        sl.updated_at,
        sl.created_at
      FROM screen_layout sl
      WHERE sl.screen_id = ${screenId}
        AND sl.is_deleted = false
        AND sl.product_id IS NULL
        AND sl.source_layout_id IS NULL
      ORDER BY sl.sort_order ASC, sl.updated_at DESC
    `);

    return (layouts ?? []).map(l => ({
      ...l,
      is_active_for_screen: l.id === activeId,
    }));
  }

  async createLayout(
    screenId: number,
    label?: string | null,
    productId?: number | null,
  ) {
    const screen = await prisma.screen.findFirst({
      where: { id: screenId, is_deleted: false },
    });
    if (!screen) {
      throw new AppError('Screen not found', 404);
    }

    let resolvedProductId: number | null = null;
    const pid = productId != null ? Number(productId) : NaN;
    if (Number.isFinite(pid) && pid > 0) {
      const product = await prisma.product.findFirst({
        where: { id: pid, is_deleted: false },
        select: { id: true },
      });
      if (!product) {
        throw new AppError('Product not found', 404);
      }
      resolvedProductId = product.id;
    }

    const trimmed = label?.trim();
    const chartId = crypto.randomUUID();
    const created = await prisma.screen_layout.create({
      data: {
        screen_id: screenId,
        product_id: resolvedProductId,
        chart_id: chartId,
        label:
          trimmed && trimmed.length > 0
            ? trimmed
            : `Layout ${new Date().toISOString().slice(0, 10)}`,
        is_draft: true,
        layout_seats: [] as unknown as PrismaTypes.InputJsonValue,
        screen_meta_data: {} as PrismaTypes.InputJsonValue,
        sl_row_num_tot: 0,
        sl_col_num_tot: 0,
      },
    });

    await prisma.screen.update({
      where: { id: screenId },
      data: { active_screen_layout_id: created.id },
    });

    return created;
  }

  /**
   * Point an event product's default layout and all occurrences at a layout
   * (e.g. after duplicating from the product default-layout editor).
   */
  async applyLayoutToEventProduct(productId: number, layoutId: number) {
    await assertEventLayoutChangeAllowed(prisma, productId);

    const product = await prisma.product.findFirst({
      where: { id: productId, is_deleted: false, product_type: 'EVENT' },
      select: { id: true, business_unit_id: true, screen_id: true },
    });
    if (!product) {
      throw new AppError('Event product not found', 404);
    }

    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      include: {
        screen: {
          select: { id: true, business_unit_id: true, is_deleted: true },
        },
      },
    });
    if (!layout || layout.screen?.is_deleted) {
      throw new AppError('Seat layout not found', 404);
    }
    if (
      product.business_unit_id != null &&
      layout.screen.business_unit_id !== product.business_unit_id
    ) {
      throw new AppError(
        'Seat layout belongs to a different business unit than this event',
        400,
      );
    }

    const layoutScreenId = layout.screen.id;

    const result = await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: productId },
        data: {
          default_layout_id: layoutId,
          screen_id: layoutScreenId,
        },
      });

      const scheduleUpdate = await tx.event_config.updateMany({
        where: { product_id: productId, is_deleted: false },
        data: {
          layout_id: layoutId,
          screen_id: layoutScreenId,
        },
      });

      return { updated_schedule_count: scheduleUpdate.count };
    });

    return {
      product_id: productId,
      default_layout_id: layoutId,
      screen_id: layoutScreenId,
      updated_schedule_count: result.updated_schedule_count,
    };
  }

  async setActiveLayout(screenId: number, layoutId: number) {
    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, screen_id: screenId, is_deleted: false },
    });
    if (!layout) {
      throw new AppError('Seat layout not found for this screen', 404);
    }

    await prisma.screen.update({
      where: { id: screenId },
      data: { active_screen_layout_id: layoutId },
    });

    return layout;
  }

  /**
   * Soft-delete a seat layout. Clears the parent screen's active layout when it referenced this row.
   */
  async softDeleteLayout(layoutId: number) {
    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      include: {
        screen: {
          select: { id: true, active_screen_layout_id: true, is_deleted: true },
        },
      },
    });
    if (!layout || layout.screen.is_deleted) {
      throw new AppError('Seat layout not found', 404);
    }

    const now = new Date();
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
    );
    const startOfTomorrowUtc = new Date(startOfTodayUtc.getTime() + 24 * 60 * 60 * 1000);

    const hasFutureUsage = await prisma.event_config.findFirst({
      where: {
        layout_id: layoutId,
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: startOfTomorrowUtc },
      },
      select: { id: true },
    });
    if (hasFutureUsage) {
      throw new AppError(
        'Layout cannot be deleted because it is used in an upcoming schedule',
        400,
      );
    }

    const todayUsageRows = await prisma.event_config.findMany({
      where: {
        layout_id: layoutId,
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: startOfTodayUtc, lt: startOfTomorrowUtc },
      },
      select: {
        start_datetime: true,
        // time_slot: {
        //   select: {
        //     start_time: true,
        //   },
        // },
      },
    });
    const hasUpcomingTodayUsage = todayUsageRows.some(row => {
      const eventDate = row?.start_datetime ? new Date(row.start_datetime) : null;
      if (!eventDate || Number.isNaN(eventDate.getTime())) return false;
      const startTime = row?.start_datetime ? new Date(row.start_datetime) : null;
      const startDateTime = new Date(eventDate);
      if (startTime && !Number.isNaN(startTime.getTime())) {
        startDateTime.setUTCHours(startTime.getUTCHours(), startTime.getUTCMinutes(), 0, 0);
      } else {
        startDateTime.setUTCHours(23, 59, 59, 999);
      }
      return startDateTime >= now;
    });
    if (hasUpcomingTodayUsage) {
      throw new AppError(
        'Layout cannot be deleted because it is used in an upcoming schedule',
        400,
      );
    }

    await prisma.$transaction(async tx => {
      await tx.screen_layout.update({
        where: { id: layoutId },
        data: {
          is_deleted: true,
          is_active: false,
        },
      });

      if (layout.screen.active_screen_layout_id === layoutId) {
        await tx.screen.update({
          where: { id: layout.screen_id },
          data: { active_screen_layout_id: null },
        });
      }
    });

    return { id: layoutId };
  }

  private async getLayoutRow(layoutId: number) {
    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      include: { screen: true },
    });
    if (!layout) {
      throw new AppError('Seat layout not found', 404);
    }
    return layout;
  }

  /**
   * Editor payload for a specific layout row.
   *
   * When `eventConfigId` is set, `Records.editorSeatAvailability` maps canvas seat ids
   * (from `sl_meta_data.id`) to `{ seat_status, is_booked, is_reserved }` for editor overlays.
   */
  /**
   * Event occurrences (`event_config`) that use this seat layout on their schedule.
   * Used by the dashboard editor to pick an "Event schedule" and show live seat status.
   */
  async listEventSchedulesForLayout(layoutId: number) {
    await this.getLayoutRow(layoutId);

    const pad = (n: number) => String(n).padStart(2, '0');
    const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

    const rows = await prisma.event_config.findMany({
      where: {
        layout_id: layoutId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        start_datetime: true,
        end_datetime: true,
        schedule_id: true,
        is_seat_booking_enabled: true,
        // time_slot: { select: { start_time: true, end_time: true } },
      },
      orderBy: [{ start_datetime: 'asc' }, { id: 'asc' }],
    });

    return rows.map(r => {
      const ymd = r.start_datetime?.toISOString().slice(0, 10);
      const start = hhmm(new Date(r.start_datetime ?? ''));
      const end = hhmm(new Date(r.end_datetime ?? ''));
      const title = (r.name && String(r.name).trim()) || 'Occurrence';
      return {
        event_config_id: r.id,
        schedule_id: r.schedule_id,
        date: ymd,
        start_time: start,
        end_time: end,
        is_seat_booking_enabled: r.is_seat_booking_enabled,
        label: `${ymd} ${start}–${end} · ${title}`,
      };
    });
  }

  /**
   * Editor canvas overlays when an event schedule is selected.
   * Keys: canvas seat id from `sl_meta_data.id` (standing: `{sectionId}_seat_1`).
   */
  private async buildEditorOverlayMapsForLayout(
    layout: {
      layout_seats: unknown;
      screen_meta_data: unknown;
      chart_id?: string | null;
    },
    eventConfigId: number,
  ): Promise<{
    editorSeatAvailability: Record<string, EditorSeatAvailabilityEntry>;
    editorSeatTicketClasses: Record<string, { ticket_class_id: number }>;
  }> {
    const editorSeatAvailability: Record<string, EditorSeatAvailabilityEntry> = {};
    const editorSeatTicketClasses: Record<string, { ticket_class_id: number }> = {};

    const eventKey = String(eventConfigId);
    const manualStatusBySeatId =
      getEventSeatStatusOverrides(layout.screen_meta_data)[eventKey] ?? {};
    const manualTicketClassBySeatId =
      getEventSeatTicketClassOverrides(layout.screen_meta_data)[eventKey] ?? {};

    const chartId = String(layout.chart_id ?? '').trim();

    const scheduleIdForEventConfig =
      (
        await prisma.event_config.findFirst({
          where: { id: eventConfigId, is_deleted: false },
          select: { schedule_id: true },
        })
      )?.schedule_id ?? null;

    const heldReservationSeatLines =
      scheduleIdForEventConfig != null && Number.isFinite(Number(scheduleIdForEventConfig))
        ? await prisma.reservation_item.findMany({
            where: {
              schedule_id: Number(scheduleIdForEventConfig),
              is_deleted: false,
              seat_slot_key: { not: '' },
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
              seat_chart_id: true,
              zone_id: true,
              seat_row_name: true,
              seat_number: true,
              layout_seat_id: true,
              seat_status: true,
            },
          })
        : [];

    const slotKeyToStatus = new Map<string, reservation_item_seat_status>();
    const compositeToStatus = new Map<string, reservation_item_seat_status>();

    for (const b of heldReservationSeatLines) {
      const st = b.seat_status;
      if (!st) continue;
      const sk = String(b.seat_slot_key ?? '').trim();
      if (sk) {
        const next = mergeReservationSeatStatus(slotKeyToStatus.get(sk), st);
        if (next) slotKeyToStatus.set(sk, next);
      }
      const c = String(b.seat_chart_id ?? '').trim() || chartId;
      const z = String(b.zone_id ?? '').trim();
      const r = String(b.seat_row_name ?? '')
        .trim()
        .toUpperCase();
      const n = String(b.seat_number ?? '').trim();
      const lid = String(b.layout_seat_id ?? '').trim();
      if (!c || !r || !n) continue;
      const comp = lid ? `${c}|${z}|${r}|${n}|${lid}` : `${c}|${z}|${r}|${n}`;
      const nextC = mergeReservationSeatStatus(compositeToStatus.get(comp), st);
      if (nextC) compositeToStatus.set(comp, nextC);
    }

    const rawSeats = Array.isArray(layout.layout_seats) ? layout.layout_seats : [];

    for (const seat of rawSeats) {
      const metaObj = normalizeLayoutSeatMeta((seat as any)?.sl_meta_data);
      const canvasId = String(
        metaObj['id'] ?? metaObj['seatId'] ?? metaObj['seat_id'] ?? '',
      ).trim();
      if (!canvasId) continue;

      const isStanding = (seat as any)?.is_open_seating_area === 'Y';
      const ticketClassKey = isStanding
        ? `${String(metaObj['standingSectionId'] ?? canvasId).trim()}_seat_1`
        : canvasId;

      const zoneId = String(
        (seat as any)?.zone_id ?? metaObj['zone_id'] ?? metaObj['zoneId'] ?? '',
      ).trim();
      const label = String((seat as any)?.sl_seat_name ?? metaObj['label'] ?? '').trim();
      const parsed = label ? normalizeRowNumberFromSeatLabel(label) : null;
      const layoutSeatId = canvasId;
      const compositeKey =
        parsed != null
          ? layoutSeatId
            ? `${chartId}|${zoneId}|${parsed.seat_row}|${parsed.seat_number}|${layoutSeatId}`
            : `${chartId}|${zoneId}|${parsed.seat_row}|${parsed.seat_number}`
          : '';

      const seatForSlotKey = {
        ...(seat as object),
        sl_seat_name: (seat as any)?.sl_seat_name ?? metaObj['label'],
        sl_meta_data: metaObj,
        zone_id: zoneId,
        seat_chart_id: (seat as any)?.seat_chart_id ?? chartId,
        chart_id: chartId,
      };
      const slotKey = buildLayoutSeatSlotKeyForOverlay(seatForSlotKey, chartId);

      const fromReservation = mergeReservationSeatStatus(
        mergeReservationSeatStatus(
          slotKeyToStatus.get(slotKey),
          compositeKey ? compositeToStatus.get(compositeKey) : null,
        ),
        parsed
          ? compositeToStatus.get(
              `${chartId}|${zoneId}|${parsed.seat_row}|${parsed.seat_number}`,
            )
          : null,
      );

      const manualSeatStatus = manualStatusBySeatId[canvasId] ?? null;
      const seat_status: reservation_item_seat_status | null =
        fromReservation ?? manualSeatStatus ?? null;

      const is_booked = seat_status === reservation_item_seat_status.SOLD;
      const is_reserved =
        seat_status === reservation_item_seat_status.HOLD ||
        seat_status === reservation_item_seat_status.RESERVED;

      editorSeatAvailability[canvasId] = {
        seat_status,
        is_booked,
        is_reserved,
        ...(manualSeatStatus != null ? { seat_status_locked: true } : {}),
      };

      const manualTicketClassId = Number(manualTicketClassBySeatId[canvasId]);
      const baseTicketClassId = Number((seat as any)?.screen_seat_type_id);
      const ticket_class_id = Number.isFinite(manualTicketClassId) && manualTicketClassId > 0
        ? manualTicketClassId
        : Number.isFinite(baseTicketClassId) && baseTicketClassId > 0
          ? baseTicketClassId
          : null;

      if (ticket_class_id != null) {
        editorSeatTicketClasses[ticketClassKey] = { ticket_class_id };
      }
    }

    return { editorSeatAvailability, editorSeatTicketClasses };
  }

  async getEditorLayoutByLayoutId(layoutId: number, eventConfigId?: number | null) {
    // const layout = await this.getLayoutRow(layoutId);

    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      include: { screen: true },
    });
    if (!layout) {
      throw new AppError('Seat layout not found', 404);
    }
    // return layout;
    let override = null;
    if (eventConfigId != null) {
      const eventConfig = await prisma.event_config.findFirst({
        where: { id: eventConfigId, layout_id: layoutId, is_deleted: false, is_active: true },
        select: {
          schedule_id: true,
        },
      });
      if (eventConfig != null) {
        override = await prisma.screen_layout_override.findFirst({
          where: { screen_layout_id: layoutId, schedule_id: eventConfig.schedule_id ?? 0 },
        });

        override = await prisma.screen_layout_override.findFirst({
          where: { screen_layout_id: layoutId, schedule_id: eventConfigId },
        });
      }
    }

    let newLayout = {
      ...layout,
      layout_seats: override ? override?.layout_seats : layout.layout_seats,
      screen_meta_data: override ? override?.screen_meta_data : layout.screen_meta_data,
    };

    const base = editorPayloadFromLayout(layout.screen_id, newLayout);
    /** Live sold/hold/reserved + per-schedule ticket class overlays (dashboard editor). */
    let editorSeatAvailability: Record<string, EditorSeatAvailabilityEntry> = {};
    let editorSeatTicketClasses: Record<string, { ticket_class_id: number }> = {};

    const ec = eventConfigId != null ? Number(eventConfigId) : NaN;
    if (Number.isFinite(ec) && ec > 0) {
      const overlays = await this.buildEditorOverlayMapsForLayout(
        {
          layout_seats: newLayout.layout_seats,
          screen_meta_data: newLayout.screen_meta_data,
          chart_id: layout.chart_id,
        },
        ec,
      );
      editorSeatAvailability = overlays.editorSeatAvailability;
      editorSeatTicketClasses = overlays.editorSeatTicketClasses;
    }

    return {
      ...base,
      Records: {
        ...base.Records,
        editorSeatAvailability,
        editorSeatTicketClasses,
      },
    };
  }

  /** Padded world bounds from saved `screen_meta_data` (for viewport webview camera). */
  async getWorldBoundsForLayout(layoutId: number) {
    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      select: { id: true, screen_meta_data: true },
    });
    if (!layout) {
      throw new AppError('Seat layout not found', 404);
    }
    const bounds = computeWorldBoundsFromScreenMeta(layout.screen_meta_data);
    if (!bounds) {
      throw new AppError('Layout has no drawable seats or elements in screen_meta_data', 400);
    }
    return { layout_id: layoutId, ...bounds };
  }

  async resolveByChartId(
    chartId: string,
  ): Promise<{ chart_id: string; layout_id: number; screen_id: number; label: string | null }> {
    // `chart_id` might not exist in older generated Prisma clients.
    // Use raw SQL so builds work until Prisma is regenerated.
    const rows = await prisma.$queryRaw<
      { chart_id: string; id: number; screen_id: number; label: string | null }[]
    >(Prisma.sql`
      SELECT sl.chart_id, sl.id, sl.screen_id, sl.label
      FROM screen_layout sl
      WHERE sl.is_deleted = false
        AND sl.chart_id = ${chartId}
      LIMIT 1
    `);
    const row = rows?.[0];
    if (!row?.chart_id) {
      throw new AppError('Chart not found', 404);
    }
    return {
      chart_id: row.chart_id,
      layout_id: row.id,
      screen_id: row.screen_id,
      label: row.label,
    };
  }

  /**
   * Legacy: active or latest layout for a screen (e.g. screen-level preview).
   */
  async getEditorLayout(screenId: number) {
    const { layout } = await resolveLayoutForScreen(screenId);
    return editorPayloadFromLayout(screenId, layout);
  }

  /**
   * Preview payload for a specific layout.
   */
  async getPreviewLayoutByLayoutId(layoutId: number) {
    const layout = await this.getLayoutRow(layoutId);
    const screenId = layout.screen_id;

    const metaRaw = layout.screen_meta_data;
    const screen_meta_data =
      metaRaw == null ? null : typeof metaRaw === 'string' ? metaRaw : JSON.stringify(metaRaw);

    const Records = normalizeSeatsForPreview(layout.layout_seats);

    return {
      status: true,
      Records,
      screenDetails: [
        {
          screen_id: screenId,
          screen_meta_data,
          screen_layout_id: layout.id,
        },
      ],
      screen_seat_type: [] as unknown[],
    };
  }

  async getPreviewLayout(screenId: number) {
    const { layout } = await resolveLayoutForScreen(screenId);

    const metaRaw = layout?.screen_meta_data;
    const screen_meta_data =
      metaRaw == null ? null : typeof metaRaw === 'string' ? metaRaw : JSON.stringify(metaRaw);

    const Records = normalizeSeatsForPreview(layout?.layout_seats);

    return {
      status: true,
      Records,
      screenDetails: [
        {
          screen_id: screenId,
          screen_meta_data,
          screen_layout_id: layout?.id ?? null,
        },
      ],
      screen_seat_type: [] as unknown[],
    };
  }

  async updateLayoutLabel(layoutId: number, label: string | null | undefined) {
    await this.getLayoutRow(layoutId);
    const trimmed = label?.trim();
    console.log('trimmed', trimmed);  
    return prisma.screen_layout.update({
      where: { id: layoutId },
      data: {
        label: trimmed && trimmed.length > 0 ? trimmed : null,
      },
    });
  }

  /**
   * Merge `sl_meta_data.seat_status` for canvas seat ids (`sl_meta_data.id`) without replacing the full layout.
   * `null` clears editor-held status (seat shows as available unless reservations override).
   */
  async mergeLayoutSeatStatuses(
    layoutId: number,
    eventConfigId: number,
    seatStatusUpdates: Record<string, string | null | undefined>,
  ) {
    await this.getLayoutRow(layoutId);

    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      select: { id: true, screen_meta_data: true },
    });
    if (!layout) {
      throw new AppError('Seat layout not found', 404);
    }

    const updateKeys = Object.keys(seatStatusUpdates ?? {})
      .map(k => String(k).trim())
      .filter(Boolean);
    if (updateKeys.length === 0) {
      throw new AppError('No seats provided for status update', 400);
    }
    const meta = parseScreenMetaValue(layout.screen_meta_data);
    const overrides = getEventSeatStatusOverrides(layout.screen_meta_data);
    const eventKey = String(eventConfigId);
    const eventOverrides: Record<string, reservation_item_seat_status> = {
      ...(overrides[eventKey] ?? {}),
    };
    let touched = 0;
    const seatIdsToUnblock: string[] = [];
    for (const seatId of updateKeys) {
      const nextVal = seatStatusUpdates[seatId];
      if (nextVal == null || String(nextVal).trim() === '') {
        delete eventOverrides[seatId];
        seatIdsToUnblock.push(seatId);
      } else {
        eventOverrides[seatId] = String(nextVal)
          .trim()
          .toUpperCase() as reservation_item_seat_status;
      }
      touched++;
    }

    if (touched === 0) {
      throw new AppError('No matching seats found for status update', 400);
    }
    const nextOverrides = {
      ...overrides,
      [eventKey]: eventOverrides,
    };
    meta['eventSeatStatusOverrides'] = nextOverrides;

    // Resolve the schedule_id tied to this event_config so we can clear BLOCKED
    // rows in the seats table for the schedule overlay.
    if (seatIdsToUnblock.length > 0) {
      const eventConfig = await prisma.event_config.findFirst({
        where: { id: eventConfigId, is_deleted: false },
        select: { schedule_id: true },
      });
      const scheduleId = eventConfig?.schedule_id
        ? Number(eventConfig.schedule_id)
        : null;

      if (scheduleId) {
        await prisma.seats.updateMany({
          where: {
            screen_layout_id: layoutId,
            seat_id: { in: seatIdsToUnblock },
            schedule_id: scheduleId,
            status: seat_status.BLOCKED,
            is_deleted: false,
          },
          data: {
            status: seat_status.AVAILABLE,
            blocked_type_id: null,
            blocked_until: null,
          },
        });
      }
    }

    return prisma.screen_layout.update({
      where: { id: layoutId },
      data: { screen_meta_data: meta as PrismaTypes.InputJsonValue },
    });
  }

  async mergeLayoutSeatTicketClasses(
    layoutId: number,
    eventConfigId: number,
    seatTicketClassUpdates: Record<string, number | null | undefined>,
  ) {
    await this.getLayoutRow(layoutId);

    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      select: { id: true, screen_meta_data: true },
    });
    if (!layout) {
      throw new AppError('Seat layout not found', 404);
    }

    const updateKeys = Object.keys(seatTicketClassUpdates ?? {})
      .map(k => String(k).trim())
      .filter(Boolean);
    if (updateKeys.length === 0) {
      throw new AppError('No seats provided for ticket class update', 400);
    }

    const meta = parseScreenMetaValue(layout.screen_meta_data);
    const overrides = getEventSeatTicketClassOverrides(layout.screen_meta_data);
    const eventKey = String(eventConfigId);
    const eventOverrides: Record<string, number> = {
      ...(overrides[eventKey] ?? {}),
    };

    let touched = 0;
    for (const seatId of updateKeys) {
      const nextVal = seatTicketClassUpdates[seatId];
      const n = Number(nextVal);
      if (nextVal == null || !Number.isFinite(n) || n <= 0) {
        delete eventOverrides[seatId];
      } else {
        eventOverrides[seatId] = n;
      }
      touched++;
    }

    if (touched === 0) {
      throw new AppError('No matching seats found for ticket class update', 400);
    }

    const nextOverrides = {
      ...overrides,
      [eventKey]: eventOverrides,
    };
    meta['eventSeatTicketClassOverrides'] = nextOverrides;

    return prisma.screen_layout.update({
      where: { id: layoutId },
      data: { screen_meta_data: meta as PrismaTypes.InputJsonValue },
    });
  }

  async saveLayoutByLayoutId(layoutId: number, body: SaveSeatLayoutBody) {
    const layout = await this.getLayoutRow(layoutId);
    console.log("body===>", body)

    const schedules: number[] = [];
    if (body.screen_id !== layout.screen_id) {
      throw new AppError('screen_id must match this layout’s screen', 400);
    }

    if (body.event_config_id) {
      const eventConfig = await prisma.event_config.findFirst({
        where: { id: Number(body.event_config_id) },
      });
      if (!eventConfig) {
        throw new AppError('Event config not found', 404);
      } else {
        schedules.push(Number(eventConfig.schedule_id));
      }
    }

    
    // return;

    // Backfill chart_id for layouts created before chart_id was persisted (legacy raw SQL used PG placeholders on MySQL).
    if (!layout.chart_id?.trim()) {
      await prisma.screen_layout.update({
        where: { id: layoutId },
        data: { chart_id: crypto.randomUUID() },
      });
    }
    const incomingMeta = parseScreenMetaValue(body.screen_meta_data);
    const existingOverrides = getEventSeatStatusOverrides(layout.screen_meta_data);
    const incomingOverrides = getEventSeatStatusOverrides(body.screen_meta_data);
    const existingTicketClassOverrides = getEventSeatTicketClassOverrides(layout.screen_meta_data);
    const incomingTicketClassOverrides = getEventSeatTicketClassOverrides(body.screen_meta_data);
    incomingMeta['eventSeatStatusOverrides'] = {
      ...existingOverrides,
      ...incomingOverrides,
    };
    incomingMeta['eventSeatTicketClassOverrides'] = {
      ...existingTicketClassOverrides,
      ...incomingTicketClassOverrides,
    };

    const ensureStandingZoneIds = (raw: unknown): PrismaTypes.InputJsonValue => {
      if (!Array.isArray(raw)) return raw as PrismaTypes.InputJsonValue;

      const zoneIdByStandingSectionId = new Map<string, string>();
      const getOrCreateZoneId = (standingSectionId: string) => {
        const key = String(standingSectionId);
        const existing = zoneIdByStandingSectionId.get(key);
        if (existing) return existing;
        const created = crypto.randomUUID();
        zoneIdByStandingSectionId.set(key, created);
        return created;
      };

      return raw.map((seat: any) => {
        const meta = seat?.sl_meta_data;
        const metaObj =
          meta && typeof meta === 'object' ? { ...(meta as Record<string, unknown>) } : {};

        const standingSectionId = metaObj?.['standingSectionId'];
        if (standingSectionId != null && !metaObj?.['standing_zone_id']) {
          metaObj['standing_zone_id'] = getOrCreateZoneId(String(standingSectionId));
        }

        return {
          ...seat,
          sl_meta_data: metaObj,
        };
      }) as unknown as PrismaTypes.InputJsonValue;
    };

    const layoutPayload: {
      layout_seats: PrismaTypes.InputJsonValue;
      screen_meta_data: PrismaTypes.InputJsonValue;
      sl_row_num_tot: number;
      sl_col_num_tot: number;
    } = {
      layout_seats: ensureStandingZoneIds(body.screen_layout) as PrismaTypes.InputJsonValue,
      screen_meta_data: incomingMeta as PrismaTypes.InputJsonValue,
      sl_row_num_tot: body.sl_row_num_tot,
      sl_col_num_tot: body.sl_col_num_tot,
    };

    /* ---------------- CALCULATE CAPACITY ---------------- */

    const layoutSeats = Array.isArray(body.screen_layout) ? body.screen_layout : [];
    const meta = incomingMeta as any;

    // categoryId -> ticket_class_id mapping
    const categoryMap = new Map<string, number>();

    const categories = meta?.venue?.categories ?? [];

    for (const cat of categories) {
      if (cat?.id && cat?.ticket_class_id) {
        categoryMap.set(String(cat.id), Number(cat.ticket_class_id));
      }
    }

    // capacity accumulator
    const capacityMap = new Map<number, number>();

    for (const seat of layoutSeats) {
      // try both ways (your payload supports both)
      const categoryId = seat?.screen_seat_type_id || null; // fallback (less reliable)

      if (!categoryId) continue;

      const ticketClassId = categoryMap.get(String(categoryId));

      if (!ticketClassId) continue;

      capacityMap.set(ticketClassId, (capacityMap.get(ticketClassId) ?? 0) + 1);
    }
    // console.log('Calculated capacityMap for layout:', layoutId, Array.from(capacityMap.entries()));

    /* ---------------- UPSERT CAPACITY ---------------- */

    // const capacityUpserts = Array.from(capacityMap.entries()).map(([ticket_class_id, capacity]) =>
    //   prisma.screen_layout_capacity.upsert({
    //     where: {
    //       screen_layout_id_ticket_class_id: {
    //         screen_layout_id: layoutId,
    //         ticket_class_id,
    //       },
    //     },
    //     update: {
    //       capacity,
    //       is_deleted: false,
    //       is_active: true,
    //     },
    //     create: {
    //       screen_layout_id: layoutId,
    //       ticket_class_id,
    //       capacity,
    //     },
    //   }),
    // );

    // await prisma.$transaction(capacityUpserts);

    const zoneMap = new Map<string, string>();
    if (incomingMeta && incomingMeta['rows'] && typeof incomingMeta['rows'] === 'object') {
      const rows = incomingMeta['rows'] as Record<string, any>;

      Object.keys(rows).forEach(rowKey => {
        const row = rows[rowKey];

        if (row && typeof row === 'object' && row.zoneId) {
          zoneMap.set(String(row.zoneId), row.zoneName);
        }
      });
    }

    // console.log('zoneMap:', zoneMap);

    const geometryMap = new Map<string, any>();
    if (incomingMeta && incomingMeta['elements'] && typeof incomingMeta['elements'] === 'object') {
      const elements = incomingMeta['elements'] as Record<string, any>;

      Object.keys(elements).forEach(elementKey => {
        const element = elements[elementKey];
        if (element && typeof element === 'object' && element.type && element.id) {
          geometryMap.set(String(element.id), element);
        }
      });
    }

    console.log('layoutId', layoutId);

    const seats = await prisma.$transaction(async tx => {
      // console.log('geometryMap:', Array.from(geometryMap.entries())[0]);

    
        await tx.seats.updateMany({
          where: {
            screen_layout_id: layoutId,
            ...(schedules.length > 0 ? { schedule_id: { in: schedules } } : {}),
          },
          data: {
            is_deleted: true,
            is_active: false,
          },
        });

        await tx.layout_geometry.updateMany({
          where: {
            screen_layout_id: layoutId,
            ...(schedules.length > 0 ? { schedule_id: { in: schedules } } : {}),
          },
          data: {
            is_deleted: true,
            is_active: false,
          },
        });
     

      for (const seat of layoutSeats) {
        // console.log('seat', seat);
        const seatRow = buildSeatRowFromLayoutSeat(seat, zoneMap, incomingMeta);
        const seatIdKey = seatRow.seat_id;
        if (!seatIdKey) continue;

        const existingSeat = await tx.seats.findFirst({
          where: {
            screen_layout_id: layoutId,
            seat_id: seatIdKey,
          },
        });

        if (existingSeat) {
          console.log('if');
          // console.log('existingSeat', pickSeatRowCompareFields(existingSeat as unknown as Record<string, unknown>));
          console.log(
            'Compare',
            _.isEqual(
              seatRow,
              pickSeatRowCompareFields(existingSeat as unknown as Record<string, unknown>),
            ),
          );

          if (
            schedules.length > 0 &&
            !_.isEqual(
              seatRow,
              pickSeatRowCompareFields(existingSeat as unknown as Record<string, unknown>),
            )
          ) {
            console.log('if all ok');
            for (const schedule of schedules) {
              const existingSeatSch = await tx.seats.findFirst({
                where: {
                  screen_layout_id: layoutId,
                  seat_id: seatIdKey,
                  schedule_id: schedule,
                },
              });
              console.log('existingSeatSch', existingSeatSch, schedule);
              if (existingSeatSch) {
                console.log('if update');
                await tx.seats.update({
                  where: { id: existingSeatSch.id },
                  data: {
                    ...layoutSeatRowToPrismaData(seatRow),
                    schedule_id: schedule,
                    is_deleted: false,
                    is_active: true,
                  },
                });
              } else {
                console.log('else create');
                await tx.seats.create({
                  data: {
                    screen_layout_id: layoutId,
                    ...layoutSeatRowToPrismaData(seatRow),
                    schedule_id: schedule,
                  },
                });
              }
            }
          } else {
            console.log('else no Update');
            await tx.seats.update({
              where: { id: existingSeat.id },
              data: {
                ...layoutSeatRowToPrismaData(seatRow),
                is_deleted: false,
                is_active: true,
              },
            });
          }
        } else {
          await tx.seats.create({
            data: {
              screen_layout_id: layoutId,
              ...layoutSeatRowToPrismaData(seatRow),
              is_deleted: false,
              is_active: true,
            },
          });
        }
      }

      const geometryData = Array.from(geometryMap.entries());
      for (const data of geometryData) {
        // console.log('geometryData:', data[1]);

        const existingGeometry = await tx.layout_geometry.findFirst({
          where: {
            screen_layout_id: layoutId,
            geometry_id: data[1].id,
          },
        });

        if (existingGeometry) {
          if (schedules.length > 0 && _.isEqual(data[1], existingGeometry.geometry)) {
            for (const schedule of schedules) {
              const existingGeometrySch = await tx.layout_geometry.findFirst({
                where: {
                  screen_layout_id: layoutId,
                  geometry_id: data[1].id,
                  schedule_id: schedule,
                },
              });
              if (existingGeometrySch) {
                await tx.layout_geometry.update({
                  where: { id: existingGeometry.id },
                  data: {
                    type: data[1].type,
                    geometry: data[1],
                    schedule_id: schedule,
                    is_deleted: false,
                    is_active: true,
                  },
                });
              } else {
                await tx.layout_geometry.create({
                  data: {
                    type: data[1].type,
                    geometry: data[1],
                    schedule_id: schedule,
                    screen_layout_id: layoutId,
                    geometry_id: data[1].id,
                    is_deleted: false,
                    is_active: true,
                  },
                });
              }
            }
          } else {
            await tx.layout_geometry.update({
              where: { id: existingGeometry.id },
              data: {
                type: data[1].type,
                geometry: data[1],
                is_deleted: false,
                is_active: true,
              },
            });
          }
        } else {
          await tx.layout_geometry.create({
            data: {
              screen_layout_id: layoutId,
              geometry_id: data[1].id,
              type: data[1].type,
              geometry: data[1],
            },
          });
        }
      }
      let updatedLayout = null;
      // console.log('schedules', schedules);
      if (schedules.length == 0) {
        const existingOverride = await tx.screen_layout.findFirst({
          where: {
            id: layoutId,
            is_deleted: false,
            is_active: true,
          },
        });
        if (existingOverride != null) {
          updatedLayout = await tx.screen_layout.update({
            where: { id: layoutId },
            data: {
              ...layoutPayload,
              is_deleted: false,
              is_active: true,
            },
          });
        }
      } else {
        console.log('schedules', schedules[0], layoutId);
        const existingOverride = await tx.screen_layout_override.findFirst({
          where: { screen_layout_id: layoutId, schedule_id: schedules[0] ?? 0 },
        });
        if (existingOverride) {
          updatedLayout = await tx.screen_layout_override.update({
            where: { id: existingOverride.id },
            data: {
              screen_layout_id: layoutId,
              schedule_id: schedules[0] ?? 0,
              published_at: null,
              sl_row_num_tot: layoutPayload.sl_row_num_tot,
              sl_col_num_tot: layoutPayload.sl_col_num_tot,
              layout_seats: layoutPayload.layout_seats,
              screen_meta_data: layoutPayload.screen_meta_data,
            },
          });
        } else {
          updatedLayout = await tx.screen_layout_override.create({
            data: {
              screen_layout_id: layoutId,
              schedule_id: schedules[0] ?? 0,
              published_at: null,
              sl_row_num_tot: layoutPayload.sl_row_num_tot,
              sl_col_num_tot: layoutPayload.sl_col_num_tot,
              layout_seats: layoutPayload.layout_seats,
              screen_meta_data: layoutPayload.screen_meta_data,
            },
          });
        }
      }

      return updatedLayout;
    });

    return seats;
  }

  /**
   * Seat layout editor "categories" are driven by ticket classes for the screen's organization.
   * Response shape matches legacy POS / editor expectations (`sst_id`, `sst_seat_type`, etc.).
   */
  async getSeatTypesForScreen(screenId: number) {
    const screen = await prisma.screen.findFirst({
      where: { id: screenId, is_deleted: false },
      include: {
        business_unit: { select: { organization_id: true } },
      },
    });
    if (!screen) {
      throw new AppError('Screen not found', 404);
    }

    const organizationId = screen.business_unit.organization_id;

    const ticketClasses = await prisma.ticket_class.findMany({
      where: {
        organization_id: organizationId,
        is_deleted: false,
        is_active: true,
      },
      orderBy: [{ name: 'asc' }],
      select: {
        id: true,
        name: true,
        description: true,
      },
    });

    return ticketClasses.map(tc => ({
      sst_id: tc.id,
      sst_seat_type: tc.name,
      sst_seat_color_code: null as string | null,
      is_open_seating_area: 'N' as const,
      sst_no_of_seats: null as number | null,
      ticket_class_id: tc.id,
      description: tc.description,
    }));
  }

  async getSeatTypesForLayout(layoutId: number, eventConfigId?: number | null) {
    const layout = await this.getLayoutRow(layoutId);
    const ec = eventConfigId != null ? Number(eventConfigId) : NaN;

    if (Number.isFinite(ec) && ec > 0) {
      const eventConfig = await prisma.event_config.findFirst({
        where: {
          id: ec,
          layout_id: layoutId,
          is_deleted: false,
          is_active: true,
        },
        select: {
          // schedule: {
          //   select: {
          //     price_card_id: true,
          //   },
          // },
          schedule_id: true,
          product_id: true,
        },
      });

      const pricing = await prisma.event_pricing.findMany({
        where: {
          product_id: eventConfig?.product_id,
          is_deleted: false,
          is_active: true,
          eventPricingSchedules: {
            some: {
              schedule_id: eventConfig?.schedule_id ?? 0,
            },
          },
        },
        select: {
          ticket_class_id: true,
        },
      });

      const priceCardClasses = pricing.map(p => ({
        ticket_class_id: p.ticket_class_id,
      }));

      // if (!eventConfig || !eventConfig.schedule?.price_card_id) {
      //   return [];
      // }

      // const priceCardClasses = await prisma.price_card_class.findMany({
      //   where: {
      //     price_card_id: eventConfig.schedule?.price_card_id,
      //   },
      //   select: {
      //     ticket_class_id: true,
      //   },
      // });

      const seatTypeIdsFromLayout = Array.isArray(layout.layout_seats)
        ? Array.from(
            new Set(
              layout.layout_seats
                .map((s: any) => Number(s?.screen_seat_type_id))
                .filter((n: number) => Number.isFinite(n) && n > 0),
            ),
          )
        : [];

      const ticketClassIds = Array.from(
        new Set([
          ...priceCardClasses
            .map(c => Number(c.ticket_class_id))
            .filter((n: number) => Number.isFinite(n) && n > 0),
          ...seatTypeIdsFromLayout,
        ]),
      );

      if (ticketClassIds.length === 0) {
        return [];
      }

      const classes = await prisma.ticket_class.findMany({
        where: {
          id: { in: ticketClassIds },
          is_deleted: false,
        },
        select: {
          id: true,
          name: true,
          description: true,
        },
        orderBy: [{ name: 'asc' }],
      });

      return classes.map(tc => ({
        sst_id: tc.id,
        sst_seat_type: tc.name,
        sst_seat_color_code: null as string | null,
        is_open_seating_area: 'N' as const,
        sst_no_of_seats: null as number | null,
        ticket_class_id: tc.id,
        description: tc.description,
      }));
    }

    return this.getSeatTypesForScreen(layout.screen_id);
  }
}
