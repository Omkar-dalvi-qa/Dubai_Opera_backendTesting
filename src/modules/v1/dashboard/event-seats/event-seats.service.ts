import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';

function statusDbToApi(db: string): 'available' | 'booked' | 'reserved' {
  const u = String(db).toUpperCase();
  if (u === 'BOOKED') return 'booked';
  if (u === 'RESERVED') return 'reserved';
  return 'available';
}

/**
 * `layout_seats[].sl_meta_data` is usually an object from the editor, but legacy / API paths
 * often store it as a JSON string. Without parsing, `world_x`/`world_y` stay null and
 * `GET .../world-viewport` returns no rows.
 */
function parseSlMetaData(meta: unknown): Record<string, unknown> | null {
  if (meta == null) return null;
  if (typeof meta === 'string') {
    const t = meta.trim();
    if (!t) return null;
    try {
      const p = JSON.parse(t) as unknown;
      if (p && typeof p === 'object' && !Array.isArray(p)) {
        return p as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  }
  if (typeof meta === 'object' && !Array.isArray(meta)) {
    return meta as Record<string, unknown>;
  }
  return null;
}

function numField(m: Record<string, unknown>, key: string): number | null {
  const v = m[key];
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Editor / POS keys for seat centre in layout space. */
function metaWorldXYFromLayout(meta: unknown): { world_x: number | null; world_y: number | null } {
  const m = parseSlMetaData(meta);
  if (!m) return { world_x: null, world_y: null };
  const x =
    numField(m, 'Xposition') ??
    numField(m, 'xposition') ??
    numField(m, 'x') ??
    numField(m, 'localX');
  const y =
    numField(m, 'Yposition') ??
    numField(m, 'yposition') ??
    numField(m, 'y') ??
    numField(m, 'localY');
  if (x == null || y == null) return { world_x: null, world_y: null };
  return { world_x: x, world_y: y };
}

function metaIsRoundFromLayout(meta: unknown): boolean {
  const m = parseSlMetaData(meta);
  if (!m) return false;
  const v = m['is_round'];
  return v === true || v === 'Y' || v === 'y';
}

function metaZoneFromLayout(meta: unknown): { zone_id: string | null; zone_name: string | null } {
  const m = parseSlMetaData(meta);
  if (!m) return { zone_id: null, zone_name: null };
  const znameRaw = m['zoneName'] ?? m['zone_name'] ?? null;
  const zone_name =
    znameRaw != null && String(znameRaw).trim() !== '' ? String(znameRaw).trim().slice(0, 128) : null;
  return { zone_id: null, zone_name };
}

function metaGateFromLayout(meta: unknown): { gate_id: string | null; gate_name: string | null } {
  const m = parseSlMetaData(meta);
  if (!m) return { gate_id: null, gate_name: null };
  const gidRaw = m['entry_gate_zone_id'] ?? m['gate_zone_id'] ?? m['gate_id'] ?? null;
  const gnameRaw = m['entry_gate_name'] ?? m['gate_name'] ?? null;
  const gate_id =
    gidRaw != null && String(gidRaw).trim() !== '' ? String(gidRaw).trim().slice(0, 128) : null;
  const gate_name =
    gnameRaw != null && String(gnameRaw).trim() !== '' && String(gnameRaw).trim() !== 'Gate'
      ? String(gnameRaw).trim().slice(0, 128)
      : gnameRaw != null && String(gnameRaw).trim() !== ''
        ? String(gnameRaw).trim().slice(0, 128)
        : null;
  return { gate_id, gate_name };
}

function slugifyZoneLabel(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

type ViewportRawRow = {
  id: number;
  event_id: number;
  row: number;
  col: number;
  status: string;
  category: string;
  seat_label: string | null;
  zone_id: string | null;
  zone_name: string | null;
  gate_id: string | null;
  gate_name: string | null;
  is_round: boolean | null;
  world_x: number | null;
  world_y: number | null;
};

export type EventSeatViewportRow = {
  seat_id: number;
  event_id: number;
  row: number;
  col: number;
  status: 'available' | 'booked' | 'reserved';
  category: string;
  zone_id: string | null;
  zone_name: string | null;
  gate_id: string | null;
  gate_name: string | null;
  label: string | null;
  is_round: boolean;
  world_x: number | null;
  world_y: number | null;
};

export class EventSeatsService {
  /**
   * Stale Prisma clients reject `seat_label` / `is_round` on createMany. Retry with base columns only.
   */
  private async createManyEventSeatsChunk(
    data: Prisma.event_seatCreateManyInput[],
    skipDuplicates: boolean,
  ): Promise<{ count: number }> {
    try {
      if (skipDuplicates) {
        return await prisma.event_seat.createMany({ data, skipDuplicates: true });
      }
      return await prisma.event_seat.createMany({ data });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        !msg.includes('seat_label') &&
        !msg.includes('is_round') &&
        !msg.includes('world_x') &&
        !msg.includes('world_y') &&
        !msg.includes('zone_id') &&
        !msg.includes('zone_name') &&
        !msg.includes('Unknown argument')
      ) {
        throw err;
      }
      const minimal: Prisma.event_seatCreateManyInput[] = data.map((d) => ({
        event_id: d.event_id,
        row: d.row,
        col: d.col,
        category: d.category,
        status: 'AVAILABLE',
      }));
      if (skipDuplicates) {
        return await prisma.event_seat.createMany({ data: minimal, skipDuplicates: true });
      }
      return await prisma.event_seat.createMany({ data: minimal });
    }
  }

  async listByViewport(params: {
    eventId: number;
    rowStart: number;
    rowEnd: number;
    colStart: number;
    colEnd: number;
  }): Promise<{ seats: EventSeatViewportRow[] }> {
    const { eventId, rowStart, rowEnd, colStart, colEnd } = params;

    /**
     * Raw SQL avoids Prisma Client DMMF validation on `select` fields. That fixes
     * "Unknown field seat_label" when the dev server still has an old generated client
     * in memory (restart after `prisma generate`) or a stale `global.__prisma` cache.
     */
    let rows: ViewportRawRow[];
    try {
      rows = await prisma.$queryRaw<ViewportRawRow[]>(Prisma.sql`
        SELECT
          es.id,
          es.event_id,
          es."row",
          es."col",
          es.status::text AS status,
          es.category,
          es.seat_label,
          es.zone_id,
          es.zone_name,
          es.gate_id,
          es.gate_name,
          es.is_round,
          es.world_x,
          es.world_y
        FROM event_seat es
        WHERE es.event_id = ${eventId}
          AND es.is_deleted = false
          AND es."row" >= ${rowStart}
          AND es."row" <= ${rowEnd}
          AND es."col" >= ${colStart}
          AND es."col" <= ${colEnd}
        ORDER BY es."row" ASC, es."col" ASC
      `);
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string; cause?: { code?: string } };
      const code = e.code ?? e.cause?.code ?? '';
      const msg = String(e.message ?? '');
      const missingOptionalCols =
        code === '42703' ||
        (msg.includes('does not exist') &&
          (msg.includes('seat_label') ||
            msg.includes('world_x') ||
            msg.includes('is_round') ||
            msg.includes('zone_name') ||
            msg.includes('gate_id') ||
            msg.includes('gate_name')));
      if (missingOptionalCols) {
        rows = await prisma.$queryRaw<ViewportRawRow[]>(Prisma.sql`
          SELECT
            es.id,
            es.event_id,
            es."row",
            es."col",
            es.status::text AS status,
            es.category,
            NULL::text AS seat_label,
            NULL::text AS zone_id,
            NULL::text AS zone_name,
            NULL::text AS gate_id,
            NULL::text AS gate_name,
            false AS is_round,
            NULL::double precision AS world_x,
            NULL::double precision AS world_y
          FROM event_seat es
          WHERE es.event_id = ${eventId}
            AND es.is_deleted = false
            AND es."row" >= ${rowStart}
            AND es."row" <= ${rowEnd}
            AND es."col" >= ${colStart}
            AND es."col" <= ${colEnd}
          ORDER BY es."row" ASC, es."col" ASC
        `);
      } else {
        throw err;
      }
    }

    const seats: EventSeatViewportRow[] = rows.map((r) => ({
      seat_id: Number(r.id),
      event_id: Number(r.event_id),
      row: Number(r.row),
      col: Number(r.col),
      status: statusDbToApi(r.status),
      category: r.category,
      zone_id: r.zone_id ?? null,
      zone_name: r.zone_name ?? null,
      gate_id: r.gate_id ?? null,
      gate_name: r.gate_name ?? null,
      label: r.seat_label ?? null,
      is_round: Boolean(r.is_round),
      world_x: r.world_x != null && Number.isFinite(Number(r.world_x)) ? Number(r.world_x) : null,
      world_y: r.world_y != null && Number.isFinite(Number(r.world_y)) ? Number(r.world_y) : null,
    }));

    return { seats };
  }

  /**
   * Seats whose stored world position falls inside the axis-aligned rectangle (actual layout viewport).
   */
  async listByWorldViewport(params: {
    eventId: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }): Promise<{ seats: EventSeatViewportRow[]; truncated: boolean }> {
    const { eventId, minX, maxX, minY, maxY } = params;

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const MAX_SEATS = 5000;

    let rows: ViewportRawRow[];
    try {
      /** Prefer seats near the viewport centre so zoomed-out views still look sane. */
      rows = await prisma.$queryRaw<ViewportRawRow[]>(Prisma.sql`
        SELECT
          es.id,
          es.event_id,
          es."row",
          es."col",
          es.status::text AS status,
          es.category,
          es.seat_label,
          es.zone_id,
          es.zone_name,
          es.is_round,
          es.world_x,
          es.world_y
        FROM event_seat es
        WHERE es.event_id = ${eventId}
          AND es.is_deleted = false
          AND es.world_x IS NOT NULL
          AND es.world_y IS NOT NULL
          AND es.world_x >= ${minX}
          AND es.world_x <= ${maxX}
          AND es.world_y >= ${minY}
          AND es.world_y <= ${maxY}
        ORDER BY
          (es.world_x - ${cx}) * (es.world_x - ${cx})
          + (es.world_y - ${cy}) * (es.world_y - ${cy}) ASC,
          es."row" ASC,
          es."col" ASC
        LIMIT ${MAX_SEATS + 1}
      `);
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string; cause?: { code?: string } };
      const code = e.code ?? e.cause?.code ?? '';
      const msg = String(e.message ?? '');
      if (code === '42703' || (msg.includes('world_x') && msg.includes('does not exist'))) {
        throw new AppError(
          'event_seat.world_x/world_y columns missing — run Prisma migrations and restart the API',
          503,
        );
      }
      throw err;
    }

    const truncated = rows.length > MAX_SEATS;
    const capped = truncated ? rows.slice(0, MAX_SEATS) : rows;

    const seats: EventSeatViewportRow[] = capped.map((r) => ({
      seat_id: Number(r.id),
      event_id: Number(r.event_id),
      row: Number(r.row),
      col: Number(r.col),
      status: statusDbToApi(r.status),
      category: r.category,
      zone_id: r.zone_id ?? null,
      zone_name: r.zone_name ?? null,
      gate_id: (r as any).gate_id ?? null,
      gate_name: (r as any).gate_name ?? null,
      label: r.seat_label ?? null,
      is_round: Boolean(r.is_round),
      world_x: Number(r.world_x),
      world_y: Number(r.world_y),
    }));

    return { seats, truncated };
  }

  async summary(eventId: number): Promise<{ event_id: number; count: number }> {
    const count = await prisma.event_seat.count({
      where: { event_id: eventId, is_deleted: false },
    });
    return { event_id: eventId, count };
  }

  /**
   * Maps editor `layout_seats` rows → `event_seat` grid.
   * Uses 1-based `sl_row_num` / `sl_col_num` from PropertiesPanel export → 0-based `row`/`col` in DB.
   * Skips `is_open_seating_area === 'Y'` (standing); handle those separately if needed.
   *
   * - `insert_only`: create missing seats only (keeps existing rows and **status**).
   * - `replace_all`: deletes all seats for `eventId` then inserts — **do not use after sales**.
   */
  async syncFromScreenLayout(params: {
    eventId: number;
    layoutId: number;
    mode: 'replace_all' | 'insert_only';
  }): Promise<{ inserted: number; event_id: number; layout_id: number; mode: string }> {
    const { eventId, layoutId, mode } = params;

    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      select: { id: true, layout_seats: true },
    });
    if (!layout) {
      throw new AppError('Screen layout not found', 404);
    }

    const raw = layout.layout_seats;
    if (!Array.isArray(raw)) {
      throw new AppError('Layout has no layout_seats array to sync', 400);
    }

    type LayoutSeatRow = {
      sl_row_num?: unknown;
      sl_col_num?: unknown;
      sl_seat_name?: unknown;
      is_open_seating_area?: string;
      screen_seat_type_id?: unknown;
      sl_meta_data?: unknown;
    };

    const byKey = new Map<
      string,
      {
        row: number;
        col: number;
        category: string;
        seat_label: string | null;
        is_round: boolean;
        world_x: number | null;
        world_y: number | null;
        zone_id: string;
        zone_name: string | null;
        gate_id: string | null;
        gate_name: string | null;
      }
    >();
    for (const item of raw) {
      const sl = item as LayoutSeatRow;
      if (sl.is_open_seating_area === 'Y') continue;

      const row = Math.max(0, Number(sl.sl_row_num) - 1);
      const col = Math.max(0, Number(sl.sl_col_num) - 1);
      if (!Number.isFinite(row) || !Number.isFinite(col)) continue;

      // IMPORTANT: the editor exports `screen_seat_type_id` (sst_id) but we want ticket_class_id for pricing.
      // If editor includes `ticket_class_id` in sl_meta_data, prefer that; else fall back.
      const meta = parseSlMetaData(sl.sl_meta_data);
      const metaTicketClassId =
        meta && (meta['ticket_class_id'] ?? meta['ticketClassId'] ?? null);
      const category = String(
        metaTicketClassId != null && String(metaTicketClassId).trim() !== ''
          ? metaTicketClassId
          : (sl.screen_seat_type_id ?? 'default'),
      );
      const nameRaw = sl.sl_seat_name;
      const seat_label =
        nameRaw != null && String(nameRaw).trim() !== '' ? String(nameRaw).slice(0, 64) : null;
      const is_round = metaIsRoundFromLayout(sl.sl_meta_data);
      const { world_x, world_y } = metaWorldXYFromLayout(sl.sl_meta_data);
      const { zone_name } = metaZoneFromLayout(sl.sl_meta_data);
      const { gate_id, gate_name } = metaGateFromLayout(sl.sl_meta_data);
      // Auto-generate zone_id always from label (zone_name). If missing, fall back to row/col.
      // Deterministic so repeated syncs keep the same id.
      const zone_id =
        zone_name && zone_name.trim() !== ''
          ? `Z_${eventId}_${slugifyZoneLabel(zone_name)}`
          : `Z_${eventId}_${row}_${col}`;

      byKey.set(`${row}_${col}`, {
        row,
        col,
        category,
        seat_label,
        is_round,
        world_x,
        world_y,
        zone_id,
        zone_name,
        gate_id,
        gate_name,
      });
    }

    const rows: Prisma.event_seatCreateManyInput[] = [...byKey.values()].map((s) => ({
      event_id: eventId,
      row: s.row,
      col: s.col,
      category: s.category,
      seat_label: s.seat_label,
      zone_id: s.zone_id ?? undefined,
      zone_name: s.zone_name ?? undefined,
      gate_id: (s as any).gate_id ?? undefined,
      gate_name: (s as any).gate_name ?? undefined,
      is_round: s.is_round,
      world_x: s.world_x ?? undefined,
      world_y: s.world_y ?? undefined,
      status: 'AVAILABLE',
    }));

    const chunkSize = 1000;

    if (mode === 'replace_all') {
      await prisma.$transaction(async (tx) => {
        await tx.event_seat.deleteMany({ where: { event_id: eventId } });
        for (let i = 0; i < rows.length; i += chunkSize) {
          const chunk = rows.slice(i, i + chunkSize);
          try {
            await tx.event_seat.createMany({ data: chunk });
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err);
            if (
              !msg.includes('seat_label') &&
              !msg.includes('is_round') &&
              !msg.includes('world_x') &&
              !msg.includes('world_y') &&
              !msg.includes('zone_id') &&
              !msg.includes('zone_name') &&
              !msg.includes('Unknown argument')
            ) {
              throw err;
            }
            await tx.event_seat.createMany({
              data: chunk.map((d) => ({
                event_id: d.event_id,
                row: d.row,
                col: d.col,
                category: d.category,
                status: 'AVAILABLE',
              })),
            });
          }
        }
      });
      return {
        inserted: rows.length,
        event_id: eventId,
        layout_id: layoutId,
        mode,
      };
    }

    let inserted = 0;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const res = await this.createManyEventSeatsChunk(rows.slice(i, i + chunkSize), true);
      inserted += res.count;
    }

    return {
      inserted,
      event_id: eventId,
      layout_id: layoutId,
      mode,
    };
  }

  /**
   * Updates only `world_x` / `world_y` (and `updated_at`) for existing `event_seat` rows from
   * the layout’s `sl_meta_data`, preserving status and other fields. Use after `insert_only`
   * sync or when meta was stored as a JSON string so initial sync wrote null world coords.
   */
  async syncWorldPositionsFromLayout(params: {
    eventId: number;
    layoutId: number;
  }): Promise<{
    updated: number;
    layout_seats_with_positions: number;
    layout_seats_missing_positions: number;
    event_id: number;
    layout_id: number;
  }> {
    const { eventId, layoutId } = params;

    const layout = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      select: { id: true, layout_seats: true },
    });
    if (!layout) {
      throw new AppError('Screen layout not found', 404);
    }

    const raw = layout.layout_seats;
    if (!Array.isArray(raw)) {
      throw new AppError('Layout has no layout_seats array', 400);
    }

    type LayoutSeatRow = {
      sl_row_num?: unknown;
      sl_col_num?: unknown;
      is_open_seating_area?: string;
      sl_meta_data?: unknown;
    };

    const byPos = new Map<string, { row: number; col: number; wx: number; wy: number }>();
    let layout_seats_missing_positions = 0;
    let layout_seats_with_positions = 0;

    for (const item of raw) {
      const sl = item as LayoutSeatRow;
      if (sl.is_open_seating_area === 'Y') continue;

      const row = Math.max(0, Number(sl.sl_row_num) - 1);
      const col = Math.max(0, Number(sl.sl_col_num) - 1);
      if (!Number.isFinite(row) || !Number.isFinite(col)) continue;

      const { world_x, world_y } = metaWorldXYFromLayout(sl.sl_meta_data);
      if (world_x == null || world_y == null) {
        layout_seats_missing_positions += 1;
        continue;
      }
      layout_seats_with_positions += 1;
      byPos.set(`${row}_${col}`, { row, col, wx: world_x, wy: world_y });
    }

    const updates = [...byPos.values()];

    let updated = 0;
    const batch = 80;
    for (let i = 0; i < updates.length; i += batch) {
      const chunk = updates.slice(i, i + batch);
      try {
        const results = await prisma.$transaction(
          chunk.map((u) =>
            prisma.$executeRaw(Prisma.sql`
              UPDATE event_seat
              SET world_x = ${u.wx}, world_y = ${u.wy}, updated_at = NOW()
              WHERE event_id = ${eventId}
                AND "row" = ${u.row}
                AND "col" = ${u.col}
                AND is_deleted = false
            `),
          ),
        );
        for (const n of results) {
          updated += typeof n === 'number' ? n : 0;
        }
      } catch (err: unknown) {
        const e = err as { code?: string; message?: string };
        const msg = String(e.message ?? '');
        if (e.code === '42703' || (msg.includes('world_x') && msg.includes('does not exist'))) {
          throw new AppError(
            'event_seat.world_x/world_y columns missing — run Prisma migrations',
            503,
          );
        }
        throw err;
      }
    }

    return {
      updated,
      layout_seats_with_positions,
      layout_seats_missing_positions,
      event_id: eventId,
      layout_id: layoutId,
    };
  }
}
