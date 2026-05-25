import { prisma } from '@/config/prisma';
import {
  HoldSessionReportQuery,
  HoldSessionReportRow,
} from './hold-session-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser } from '@/utils/commonFunctions';

const formatDateTime = (value: Date | null | undefined): string => {
  if (!value) return '—';

  const day = String(value.getUTCDate()).padStart(2, '0');
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const year = value.getUTCFullYear();
  const hour = String(value.getUTCHours()).padStart(2, '0');
  const minute = String(value.getUTCMinutes()).padStart(2, '0');

  return `${day}-${month}-${year} ${hour}:${minute}`;
};

const formatPosUserName = (user: {
  first_name: string | null;
  last_name: string | null;
} | null): string => {
  if (!user) return '—';
  const name = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim();
  return name || '—';
};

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

    const { where: queryWhere } = buildPrismaQuery({
      query: queryForPrisma,
      searchFields: [
        { field: 'order_number' },
        { field: 'customer_name' },
        { field: 'email' },
        { field: 'phone' },
      ],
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

    const where: Record<string, unknown> = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere).length ? [queryWhere] : [])),
        ...scopeConditions,
        { is_deleted: false },
        { status: 'ON_HOLD' },
      ],
    };

    const records = await prisma.reservation.findMany({
      where: where as any,
      select: {
        id: true,
        order_number: true,
        customer_name: true,
        email: true,
        phone: true,
        created_at: true,
        expires_at: true,
        hold_count: true,
        sub_total: true,
        discount_amount: true,
        tax_amount: true,
        grand_total: true,
        source: true,
        user: {
          select: { first_name: true, last_name: true },
        },
        terminal: {
          select: { name: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });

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

    let rows: HoldSessionReportRow[] = records.map((record) => ({
      id: record.id,
      order_number: record.order_number,
      terminal: record.terminal?.name ?? '—',
      pos_user: formatPosUserName(record.user),
      customer_name: record.customer_name ?? '—',
      email: record.email ?? '—',
      phone: record.phone ?? '—',
      created_at: formatDateTime(record.created_at),
      expires_at: formatDateTime(record.expires_at),
      hold_count: record.hold_count,
      sub_total: Number(record.sub_total),
      discount_amount: Number(record.discount_amount),
      tax_amount: Number(record.tax_amount),
      grand_total: Number(record.grand_total),
      source: record.source,
    }));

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
          { key: 'id', title: 'ID', sortable: true },
          { key: 'order_number', title: 'Order Number', sortable: true },
          { key: 'terminal', title: 'Terminal', sortable: true },
          { key: 'pos_user', title: 'POS User', sortable: true },
          { key: 'customer_name', title: 'Customer Name', sortable: true },
          { key: 'email', title: 'Email', sortable: true },
          { key: 'phone', title: 'Phone', sortable: true },
          { key: 'created_at', title: 'Created At', type: 'datetime', sortable: true },
          { key: 'expires_at', title: 'Expires At', type: 'datetime', sortable: true },
          { key: 'hold_count', title: 'Hold Count', type: 'number', sortable: true },
          { key: 'sub_total', title: 'Sub Total', type: 'number', sortable: true },
          { key: 'discount_amount', title: 'Discount Amount', type: 'number', sortable: true },
          { key: 'tax_amount', title: 'Tax Amount', type: 'number', sortable: true },
          { key: 'grand_total', title: 'Grand Total', type: 'number', sortable: true },
          { key: 'source', title: 'Source', sortable: true },
        ],
        data: paginatedRows,
      },
      total,
    };
  }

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
    sheet.mergeCells(`A${currentRow}:O${currentRow}`);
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
      'ID',
      'Order Number',
      'Terminal',
      'POS User',
      'Customer Name',
      'Email',
      'Phone',
      'Created At',
      'Expires At',
      'Hold Count',
      'Sub Total',
      'Discount Amount',
      'Tax Amount',
      'Grand Total',
      'Source',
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
        row.id,
        row.order_number,
        row.terminal,
        row.pos_user,
        row.customer_name,
        row.email,
        row.phone,
        row.created_at,
        row.expires_at,
        row.hold_count,
        row.sub_total,
        row.discount_amount,
        row.tax_amount,
        row.grand_total,
        row.source,
      ]);
      dataRow.commit?.();
    }

    sheet.commit();
    await workbook.commit();
  }
}
