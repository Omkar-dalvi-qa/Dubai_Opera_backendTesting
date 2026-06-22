import { prisma } from '@/config/prisma';
import {
  HoldSessionReportQuery,
  HoldSessionReportRow,
} from './hold-session-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser } from '@/utils/commonFunctions';
import { reservation_item_seat_status } from '@prisma/client';

// ─── Helpers ────────────────────────────────────────────────────────────────

const formatDateTime = (value: Date | null | undefined): string => {
  if (!value) return '—';
  const day = String(value.getUTCDate()).padStart(2, '0');
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const year = value.getUTCFullYear();
  const hour = String(value.getUTCHours()).padStart(2, '0');
  const minute = String(value.getUTCMinutes()).padStart(2, '0');
  return `${day}-${month}-${year} ${hour}:${minute}`;
};

const formatPosUserName = (
  user: { first_name: string | null; last_name: string | null } | null | undefined,
): string => {
  if (!user) return '—';
  const name = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim();
  return name || '—';
};

const joinReservationSeatLabels = (
  items: Array<{ seat_row_name?: string | null; seat_number?: string | null }>,
): string => {
  const seats = items
    .map((item) => {
      const row = String(item.seat_row_name ?? '').trim();
      const num = String(item.seat_number ?? '').trim();
      if (row && num) return `${row}-${num}`;
      return row || num || '';
    })
    .filter(Boolean);
  return seats.length ? seats.join(', ') : '—';
};

const joinSeatTableLabels = (
  seats: Array<{ name?: string | null; seat_id?: string | null }>,
): string => {
  const labels = seats
    .map((s) => {
      const name = String(s.name ?? '').trim();
      const id = String(s.seat_id ?? '').trim();
      if (name) return `${name}`;
      return name || id || '';
    })
    .filter(Boolean);
  return labels.length ? labels.join(', ') : '—';
};

function parseSeatLabelParts(label: string): { row: string; number: string } | null {
  const trimmed = label.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/^([A-Za-z]+)[\s_-]+(\d+)$/, '$1$2');
  const match = normalized.match(/^([A-Za-z]+)(\d+)$/i);
  if (!match?.[1] || !match?.[2]) return null;
  return {
    row: match[1].toUpperCase(),
    number: match[2],
  };
}

function buildSoldSeatKeySet(
  lines: Array<{
    schedule_id: number;
    layout_seat_id: string | null;
    seat_row_name: string;
    seat_number: string;
  }>,
): Set<string> {
  const keys = new Set<string>();
  for (const line of lines) {
    const layoutSeatId = String(line.layout_seat_id ?? '').trim();
    if (layoutSeatId) {
      keys.add(`${line.schedule_id}:${layoutSeatId}`);
    }
    const row = String(line.seat_row_name ?? '').trim().toUpperCase();
    const num = String(line.seat_number ?? '').trim();
    if (row && num) {
      keys.add(`${line.schedule_id}:row:${row}:${num}`);
    }
  }
  return keys;
}

function isLayoutSeatSold(
  seat: {
    schedule_id: number | null;
    seat_id: string;
    name: string | null;
  },
  soldSeatKeys: Set<string>,
): boolean {
  const scheduleId = seat.schedule_id;
  if (!scheduleId) return false;

  const layoutSeatId = String(seat.seat_id ?? '').trim();
  if (layoutSeatId && soldSeatKeys.has(`${scheduleId}:${layoutSeatId}`)) {
    return true;
  }

  const parts = parseSeatLabelParts(String(seat.name ?? ''));
  if (parts && soldSeatKeys.has(`${scheduleId}:row:${parts.row}:${parts.number}`)) {
    return true;
  }

  return false;
}

// ─── Service ────────────────────────────────────────────────────────────────

export class HoldSessionReportService {
  async getHoldSessionReport(
    query: HoldSessionReportQuery,
    user: AuthenticatedRequest['user'],
  ) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('No organization is assigned to the user');
    }

    const queryForPrisma: HoldSessionReportQuery = { ...query };

    const minRaw = queryForPrisma.created_at_min;
    if (minRaw !== undefined && minRaw !== null && String(minRaw).trim() !== '') {
      const d = new Date(minRaw);
      if (!Number.isNaN(d.getTime())) {
        d.setUTCHours(0, 0, 0, 0);
        queryForPrisma.created_at_min = d;
      }
    }

    const maxRaw = queryForPrisma.created_at_max;
    if (maxRaw !== undefined && maxRaw !== null && String(maxRaw).trim() !== '') {
      const d = new Date(maxRaw);
      if (!Number.isNaN(d.getTime())) {
        d.setUTCHours(23, 59, 59, 999);
        queryForPrisma.created_at_max = d;
      }
    }

    // ── FIX 1: NO searchFields here — search is done in-memory after combining
    // both sources so that product_name (and all other computed fields) are
    // searchable uniformly across reservation rows AND seat rows.
    const { where: queryWhere } = buildPrismaQuery({
      query: queryForPrisma,
      searchFields: [], // intentionally empty — all search handled in-memory below
      filterFields: [
        { key: 'user_id', field: 'user_id', type: 'number' },
        { key: 'terminal_id', field: 'terminal_id', type: 'number' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.reservation,
    });

    const scopeConditions: Record<string, unknown>[] = [
      {
        OR: [
          { user: { organization_id: organization, is_deleted: false } },
          {
            terminal: {
              is_deleted: false,
              business_unit: { organization_id: organization },
            },
          },
        ],
      },
    ];

    if (isBusinessUnitUser(user.data_scope) && business_unit.length > 0) {
      scopeConditions.push({
        OR: [
          { user: { business_unit_id: { in: business_unit } } },
          { terminal: { business_unit_id: { in: business_unit } } },
        ],
      });
    }

    const reservationWhere: Record<string, unknown> = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere ?? {}).length ? [queryWhere] : [])),
        ...scopeConditions,
        { is_deleted: false },
        { status: 'ON_HOLD' },
      ],
    };

    // ── Query 1: Reservations ON_HOLD ──
    const reservationRecords = await prisma.reservation.findMany({
      where: reservationWhere as any,
      select: {
        id: true,
        source: true,
        external_distributor: {
          select: { id: true, name: true },
        },
        sale_channel: {
          select: { id: true, name: true, code: true },
        },
        customer_name: true,
        email: true,
        phone: true,
        created_at: true,
        expires_at: true,
        grand_total: true,
        user: {
          select: { first_name: true, last_name: true },
        },
        terminal: {
          select: { name: true },
        },
        reservation_items: {
          where: { is_deleted: false },
          select: {
            product: { select: { name: true } },
            schedule: {
              select: { start_datetime: true, end_datetime: true },
            },
            zone_name: true,
            seat_row_name: true,
            seat_number: true,
          },
          orderBy: { id: 'asc' },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    // ── FIX 2: Skip seat rows entirely when user_id or terminal_id filter is
    // active — seats have no user/terminal relation so they should not appear
    // in a POS-user-specific or terminal-specific filter result.
    const hasUserFilter =
      queryForPrisma.user_id !== undefined && queryForPrisma.user_id !== null &&
      String(queryForPrisma.user_id).trim() !== '';
    const hasTerminalFilter =
      queryForPrisma.terminal_id !== undefined && queryForPrisma.terminal_id !== null &&
      String(queryForPrisma.terminal_id).trim() !== '';
    const skipSeatRows = hasUserFilter || hasTerminalFilter;

    // ── Query 2: Seats BLOCKED/HOLD — skipped when user/terminal filter active ──
    let heldSeats: Array<{
      id: number;
      schedule_id: number | null;
      name: string | null;
      seat_id: string;
      zone_name: string | null;
      created_at: Date;
      blocked_type: { name: string } | null;
      schedule: {
        start_datetime: Date | null;
        end_datetime: Date | null;
        product: { name: string } | null;
      } | null;
    }> = [];

    if (!skipSeatRows) {
      const seatScopeConditions: Record<string, unknown> = {
        status: { in: ['BLOCKED', 'HOLD'] },
        is_deleted: false,
        schedule_id: { not: null },
        ...(isBusinessUnitUser(user.data_scope) && business_unit.length > 0
          ? {
              schedule: {
                product: {
                  organization_id: organization,
                  business_unit_id: { in: business_unit },
                },
              },
            }
          : {
              schedule: {
                product: { organization_id: organization },
              },
            }),
      };

      const seatDateFilters: Record<string, unknown>[] = [];
      if (queryForPrisma.created_at_min) {
        seatDateFilters.push({ created_at: { gte: queryForPrisma.created_at_min } });
      }
      if (queryForPrisma.created_at_max) {
        seatDateFilters.push({ created_at: { lte: queryForPrisma.created_at_max } });
      }

      const seatWhere: Record<string, unknown> =
        seatDateFilters.length > 0
          ? { AND: [seatScopeConditions, ...seatDateFilters] }
          : seatScopeConditions;

      heldSeats = await prisma.seats.findMany({
        where: seatWhere as any,
        select: {
          id: true,
          schedule_id: true,
          name: true,
          seat_id: true,
          zone_name: true,
          created_at: true,
          blocked_type: {
            select: { name: true },
          },
          schedule: {
            select: {
              start_datetime: true,
              end_datetime: true,
              product: { select: { name: true } },
            },
          },
        },
        orderBy: { created_at: 'desc' },
      });

      if (heldSeats.length > 0) {
        const scheduleIds = [
          ...new Set(
            heldSeats
              .map((seat) => seat.schedule_id)
              .filter((id): id is number => typeof id === 'number' && id > 0),
          ),
        ];

        const soldReservationLines = scheduleIds.length
          ? await prisma.reservation_item.findMany({
              where: {
                schedule_id: { in: scheduleIds },
                is_deleted: false,
                seat_status: reservation_item_seat_status.SOLD,
                reservation: { is_deleted: false },
              },
              select: {
                schedule_id: true,
                layout_seat_id: true,
                seat_row_name: true,
                seat_number: true,
              },
            })
          : [];

        const soldSeatKeys = buildSoldSeatKeySet(soldReservationLines);
        heldSeats = heldSeats.filter((seat) => !isLayoutSeatSold(seat, soldSeatKeys));
      }
    }

    // ── Fetch filter dropdowns (POS users + terminals) ──
    const terminalWhere: {
      is_deleted: boolean;
      is_active: boolean;
      business_unit: { organization_id: number };
      business_unit_id?: { in: number[] };
    } = {
      is_deleted: false,
      is_active: true,
      business_unit: { organization_id: organization },
    };

    if (isBusinessUnitUser(user.data_scope) && business_unit.length > 0) {
      terminalWhere.business_unit_id = { in: business_unit };
    }

    const [posUsers, terminals] = await Promise.all([
      prisma.users.findMany({
        where: {
          organization_id: organization,
          is_deleted: false,
          is_active: true,
          is_pos_user: true,
          ...(isBusinessUnitUser(user.data_scope) && business_unit.length > 0
            ? { business_unit_id: { in: business_unit } }
            : {}),
        },
        select: { id: true, first_name: true, last_name: true },
        orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
      }),
      prisma.terminal.findMany({
        where: terminalWhere,
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    // ── Map reservation records → rows ──
    const reservationRows: HoldSessionReportRow[] = reservationRecords.map((record) => {
      const items = record.reservation_items ?? [];
      const firstItem = items[0];

      return {
        source:
          record.sale_channel?.code === 'POS'
            ? record.sale_channel?.name ?? '—'
            : record.sale_channel?.code === 'THIRD_PARTY'
              ? record.external_distributor?.name ?? '—'
              : '—',
        terminal: record.terminal?.name ?? '—',
        product_name: firstItem?.product?.name ?? '—',
        schedule_start_datetime: formatDateTime(firstItem?.schedule?.start_datetime),
        schedule_end_datetime: formatDateTime(firstItem?.schedule?.end_datetime),
        area_name: firstItem?.zone_name?.trim() || '—',
        seats: joinReservationSeatLabels(items),
        created_at: formatDateTime(record.created_at),
        expires_at: formatDateTime(record.expires_at),
        hold_type: 'Payment',
        pos_user: formatPosUserName(record.user),
        customer_name: record.customer_name ?? '—',
        customer_email: record.email ?? '—',
        phone: record.phone ?? '—',
        grand_total: Number(record.grand_total ?? 0),
      };
    });

    // ── Map held seats → rows (one row per seat) ──
    const seatRows: HoldSessionReportRow[] = heldSeats.map((seat) => {
      const schedule = seat.schedule!;
      const holdTypeName = seat.blocked_type?.name?.trim() || '—';

      return {
        source: '—',
        terminal: '—',
        product_name: schedule?.product?.name ?? '—',
        schedule_start_datetime: formatDateTime(schedule?.start_datetime),
        schedule_end_datetime: formatDateTime(schedule?.end_datetime),
        area_name: seat.zone_name?.trim() || '—',
        seats: joinSeatTableLabels([seat]),
        created_at: formatDateTime(seat.created_at),
        expires_at: '—',
        hold_type: holdTypeName,
        pos_user: '—',
        customer_name: '—',
        customer_email: '—',
        phone: '—',
        grand_total: 0,
      };
    });

    // ── Combine both sources ──
    let rows: HoldSessionReportRow[] = [...reservationRows, ...seatRows];

    // ── FIX 1 (continued): All search is in-memory here, covering computed
    // fields like product_name, hold_type, seats uniformly across both sources.
    if (query.search) {
      const search = query.search.trim().toLowerCase();
      rows = rows.filter((row) =>
        [
          row.source,
          row.terminal,
          row.product_name,
          row.area_name,
          row.seats,
          row.hold_type,
          row.pos_user,
          row.customer_name,
          row.customer_email,
          row.phone,
        ]
          .map((value) => String(value ?? '').toLowerCase())
          .some((value) => value.includes(search)),
      );
    }

    // ── Sort ──
    if (query.sort) {
      const [sortKey, sortOrder] = query.sort.split(':');
      const isDesc = sortOrder === 'desc';

      if (sortKey) {
        rows.sort((a, b) => {
          const valA = a[sortKey as keyof HoldSessionReportRow];
          const valB = b[sortKey as keyof HoldSessionReportRow];

          if (valA == null && valB == null) return 0;
          if (valA == null) return isDesc ? 1 : -1;
          if (valB == null) return isDesc ? -1 : 1;

          if (typeof valA === 'number' && typeof valB === 'number') {
            return isDesc ? valB - valA : valA - valB;
          }

          return isDesc
            ? String(valB).localeCompare(String(valA))
            : String(valA).localeCompare(String(valB));
        });
      }
    }

    // ── Pagination ──
    const total = rows.length;
    const limit = query.limit ? Number(query.limit) : 10;
    const isAll = String(query.is_all).toLowerCase() === 'true';
    const page = query.page ? Number(query.page) : 1;
    const offset = (page - 1) * limit;
    const paginatedRows = isAll ? rows : rows.slice(offset, offset + limit);

    return {
      rows: {
        pageHeader: {
          title: 'Hold Session Report',
          key: 'hold-session-report',
          showSearch: true,
          showAdd: false,
          showActionColumn: false,
          showBulkDelete: false,
          showDateRangeFilter: true,
          showExportExcel: true,
          showExportPdf: false,
          filterBy: [
            {
              key: 'user_id',
              label: 'POS User',
              type: 'multiSelect',
              options: posUsers.map((u) => ({
                label: formatPosUserName(u),
                value: u.id,
              })),
            },
            {
              key: 'terminal_id',
              label: 'Terminal',
              type: 'multiSelect',
              options: terminals.map((t) => ({
                label: t.name,
                value: t.id,
              })),
            },
          ],
        },
        tableHeader: [
          { key: 'source', title: 'Source', sortable: true },
          { key: 'terminal', title: 'Terminal', sortable: true },
          { key: 'product_name', title: 'Event Name', sortable: true },
          { key: 'schedule_start_datetime', title: 'Show Start Date', sortable: true },
          { key: 'schedule_end_datetime', title: 'Show End Date', sortable: true },
          { key: 'area_name', title: 'Area', sortable: true },
          { key: 'seats', title: 'Seats', sortable: false },
          { key: 'created_at', title: 'Created At', type: 'datetime', sortable: true },
          { key: 'expires_at', title: 'Expires At', type: 'datetime', sortable: true },
          { key: 'hold_type', title: 'Hold Type', sortable: true },
          { key: 'pos_user', title: 'POS User', sortable: true },
          { key: 'customer_name', title: 'Customer Name', sortable: true },
          { key: 'customer_email', title: 'Email', sortable: true },
          { key: 'phone', title: 'Phone', sortable: true },
          { key: 'grand_total', title: 'Grand Total', type: 'number', sortable: true },
        ],
        data: paginatedRows,
      },
      total,
    };
  }

  // ── Excel Export ──────────────────────────────────────────────────────────

  async generateHoldSessionReportExcel(
    stream: unknown,
    rows: HoldSessionReportRow[],
    options?: {
      title?: string;
      userId?: string;
      terminalId?: string;
      search?: string;
      fromDate?: string;
      toDate?: string;
    },
  ): Promise<void> {
    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
      stream: stream as any,
      useStyles: true,
      useSharedStrings: true,
    });

    const sheetTitle = options?.title ?? 'Hold Session Report';
    const sheet = workbook.addWorksheet(sheetTitle);

    let currentRow = 1;

    sheet.mergeCells(`A${currentRow}:P${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = sheetTitle;
    sheet.getCell(`A${currentRow}`).font = { size: 16, bold: true };
    currentRow += 2;

    const filters: string[] = [];
    if (options?.userId) filters.push(`POS User ID(s): ${options.userId}`);
    if (options?.terminalId) filters.push(`Terminal ID(s): ${options.terminalId}`);
    if (options?.search) filters.push(`Search: ${options.search}`);

    for (const filter of filters) {
      sheet.getCell(`A${currentRow}`).value = filter;
      sheet.getCell(`A${currentRow}`).font = { italic: true };
      currentRow++;
    }

    if (options?.fromDate || options?.toDate) {
      sheet.getCell(`A${currentRow}`).value =
        `Period: ${options.fromDate ?? 'N/A'} → ${options.toDate ?? 'N/A'}`;
      sheet.getCell(`A${currentRow}`).font = { italic: true };
      currentRow++;
    }

    sheet.addRow([]);

    const headers = [
      'Source',
      'Terminal',
      'Event Name',
      'Show Start Date',
      'Show End Date',
      'Area',
      'Seats',
      'Created At',
      'Expires At',
      'Hold Type',
      'POS User',
      'Customer Name',
      'Email',
      'Phone',
      'Grand Total',
    ];

    sheet.addRow(headers);
    const headerRow = sheet.lastRow!;
    headerRow.font = { bold: true };
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFEB3B' },
      };
      cell.alignment = { vertical: 'middle' };
    });

    for (const row of rows) {
      const dataRow = sheet.addRow([
        row.source,
        row.terminal,
        row.product_name,
        row.schedule_start_datetime,
        row.schedule_end_datetime,
        row.area_name,
        row.seats,
        row.created_at,
        row.expires_at,
        row.hold_type,
        row.pos_user,
        row.customer_name,
        row.customer_email,
        row.phone,
        row.grand_total,
      ]);
      dataRow.commit?.();
    }

    sheet.columns = [
      { width: 16 }, // Source
      { width: 18 }, // Terminal
      { width: 28 }, // Event Name
      { width: 20 }, // Show Start Date
      { width: 20 }, // Show End Date
      { width: 18 }, // Area
      { width: 28 }, // Seats
      { width: 20 }, // Created At
      { width: 20 }, // Expires At
      { width: 16 }, // Hold Type
      { width: 22 }, // POS User
      { width: 24 }, // Customer Name
      { width: 30 }, // Email
      { width: 18 }, // Phone
      { width: 16 }, // Grand Total
    ];

    sheet.commit();
    await workbook.commit();
  }
}