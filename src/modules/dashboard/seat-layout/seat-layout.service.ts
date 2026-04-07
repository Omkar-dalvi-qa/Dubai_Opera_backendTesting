import { Prisma, type Prisma as PrismaTypes } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import type { SaveSeatLayoutBody } from './seat-layout.types';
import { computeWorldBoundsFromScreenMeta } from './layout-geometry-bounds';
import crypto from 'crypto';

function stringifyMeta(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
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
        typeof meta === 'string' ? meta : stringifyMeta(meta && Object.keys(meta as object).length ? meta : {}),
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

export class SeatLayoutService {
  async listLayoutsByBusinessUnit(businessUnitId: number) {
    const layouts = await prisma.screen_layout.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        screen: {
          is_deleted: false,
          business_unit_id: businessUnitId,
        },
      },
      orderBy: [
        { screen: { sort_order: 'asc' } },
        { screen: { name: 'asc' } },
        { sort_order: 'asc' },
        { id: 'asc' },
      ],
      select: {
        id: true,
        label: true,
        sort_order: true,
        is_draft: true,
        screen_id: true,
        screen: { select: { id: true, name: true } },
      },
    });

    return layouts.map((l) => ({
      id: l.id,
      label: l.label,
      sort_order: l.sort_order,
      is_draft: l.is_draft,
      screen_id: l.screen_id,
      screen_name: l.screen.name,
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
      ORDER BY sl.sort_order ASC, sl.updated_at DESC
    `);

    return (layouts ?? []).map((l) => ({
      ...l,
      is_active_for_screen: l.id === activeId,
    }));
  }

  async createLayout(screenId: number, label?: string | null) {
    const screen = await prisma.screen.findFirst({
      where: { id: screenId, is_deleted: false },
    });
    if (!screen) {
      throw new AppError('Screen not found', 404);
    }

    const trimmed = label?.trim();
    const chartId = crypto.randomUUID();
    const created = await prisma.screen_layout.create({
      data: {
        screen_id: screenId,
        label: trimmed && trimmed.length > 0 ? trimmed : `Layout ${new Date().toISOString().slice(0, 10)}`,
        is_draft: true,
        layout_seats: [] as unknown as PrismaTypes.InputJsonValue,
        screen_meta_data: {} as PrismaTypes.InputJsonValue,
        sl_row_num_tot: 0,
        sl_col_num_tot: 0,
      },
    });

    // `chart_id` might not exist in older generated Prisma clients.
    // Write it via raw SQL so TypeScript builds keep working until Prisma is regenerated.
    try {
      await prisma.$executeRawUnsafe(
        `UPDATE screen_layout SET chart_id = $1 WHERE id = $2`,
        chartId,
        created.id,
      );
      // Best-effort: do not fail create if chart_id column is missing.
    } catch {
      /* ignore */
    }

    await prisma.screen.update({
      where: { id: screenId },
      data: { active_screen_layout_id: created.id },
    });

    return created;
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
   */
  async getEditorLayoutByLayoutId(layoutId: number) {
    const layout = await this.getLayoutRow(layoutId);
    return editorPayloadFromLayout(layout.screen_id, layout);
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
    return { chart_id: row.chart_id, layout_id: row.id, screen_id: row.screen_id, label: row.label };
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
    return prisma.screen_layout.update({
      where: { id: layoutId },
      data: {
        label:
          trimmed && trimmed.length > 0
            ? trimmed
            : null,
      },
    });
  }

  async saveLayoutByLayoutId(layoutId: number, body: SaveSeatLayoutBody) {
    const layout = await this.getLayoutRow(layoutId);
    if (body.screen_id !== layout.screen_id) {
      throw new AppError('screen_id must match this layout’s screen', 400);
    }

    const layoutPayload: {
      layout_seats: PrismaTypes.InputJsonValue;
      screen_meta_data: PrismaTypes.InputJsonValue;
      sl_row_num_tot: number;
      sl_col_num_tot: number;
    } = {
      layout_seats: body.screen_layout as PrismaTypes.InputJsonValue,
      screen_meta_data: body.screen_meta_data as PrismaTypes.InputJsonValue,
      sl_row_num_tot: body.sl_row_num_tot,
      sl_col_num_tot: body.sl_col_num_tot,
    };

    return prisma.screen_layout.update({
      where: { id: layoutId },
      data: layoutPayload,
    });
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

    return ticketClasses.map((tc) => ({
      sst_id: tc.id,
      sst_seat_type: tc.name,
      sst_seat_color_code: null as string | null,
      is_open_seating_area: 'N' as const,
      sst_no_of_seats: null as number | null,
      ticket_class_id: tc.id,
      description: tc.description,
    }));
  }
}
