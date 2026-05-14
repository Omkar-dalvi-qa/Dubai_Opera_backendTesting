import { prisma } from '@/config/prisma';
import { GiftCardBuyReportQuery, GiftCardBuyReportRow } from './giftcard-buy-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';

export class GiftCardBuyReportService {
  async getGiftCardBuyReport(query: GiftCardBuyReportQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('No organization is assigned to the user');
    }

    /* ---------------- BUILD WHERE CONDITIONS ---------------- */
    const scopeConditions: string[] = [];
    const scopeParams:     any[]    = [];
    let   paramIndex                = 1;

    scopeConditions.push(`br.is_deleted     = false`);
    scopeConditions.push(`br.booking_status = 'CONVERTED'`);
    scopeConditions.push(`br.product_type   = 'CASH_CARD'`);

    if (isOrganizationUser(user.data_scope)) {
      scopeConditions.push(`br.organization_id = $${paramIndex++}`);
      scopeParams.push(organization);
    }

    if (isBusinessUnitUser(user.data_scope)) {
      const buPlaceholders = (business_unit as number[])
        .map(() => `$${paramIndex++}`)
        .join(', ');
      scopeConditions.push(`br.product_business_unit_id IN (${buPlaceholders})`);
      scopeParams.push(...(business_unit as number[]));
    }

    if (query.business_unit_id) {
      scopeConditions.push(`br.product_business_unit_id = $${paramIndex++}`);
      scopeParams.push(Number(query.business_unit_id));
    }

    if (query.user_id) {
      scopeConditions.push(`br.user_id = $${paramIndex++}`);
      scopeParams.push(Number(query.user_id));
    }

    if (query.created_at_min) {
      scopeConditions.push(`br.payment_date >= $${paramIndex++}`);
      scopeParams.push(new Date(query.created_at_min));
    }

    if (query.created_at_max) {
      scopeConditions.push(`br.payment_date <= $${paramIndex++}`);
      scopeParams.push(new Date(query.created_at_max));
    }

    /* ---------------- SEARCH ---------------- */
    let searchCondition = '';
    if (query.search) {
      const s = `%${query.search.trim()}%`;
      searchCondition = `
        AND (
          br.customer_name    ILIKE $${paramIndex}
          OR br.customer_email  ILIKE $${paramIndex}
          OR br.product_name    ILIKE $${paramIndex}
          OR t.card_number      ILIKE $${paramIndex}
        )
      `;
      scopeParams.push(s);
      paramIndex++;
    }

    /* ---------------- SORT ---------------- */
    const sortableColumns: Record<string, string> = {
      transaction_id:     'br.id',
      giftcard_name:      'br.product_name',
      giftcard_amount:    't.card_amount',
      transaction_date:   'br.payment_date',
      customer_name:      'br.customer_name',
      sold_price:         'br.unit_price',
      tax_amount:         'br.tax_amount',
      net_price:          'br.unit_price',
      gross_amount:       'br.unit_price',
      mode_of_payment:    'br.payment_mode_name',
      source:             'br.sale_channel_name',
      cashier_name:       'br.user_name',
      transaction_status: 'br.payment_status',
    };

    let orderByClause = 'br.payment_date DESC';
    if (query.sort) {
      const parts     = query.sort.split(':');
      const sortKey   = parts[0] ?? '';
      const sortOrder = (parts[1] ?? 'desc').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
      if (sortKey && sortableColumns[sortKey]) {
        orderByClause = `${sortableColumns[sortKey]} ${sortOrder}`;
      }
    }

    const whereClause = scopeConditions.map(c => `(${c})`).join(' AND ');

    /* ---------------- LATERAL UNNEST SUBQUERY ---------------- */
    // Decimal[] in Postgres needs explicit cast to numeric[]
    const lateralSubquery = `
      LATERAL (
        SELECT *
        FROM UNNEST(
          COALESCE(br.gift_card_numbers,  ARRAY[]::text[]),
          COALESCE(br.gift_card_amounts::numeric[],  ARRAY[]::numeric[]),
          COALESCE(br.gift_card_balances::numeric[], ARRAY[]::numeric[])
        ) AS t(card_number, card_amount, card_balance)
        UNION ALL
        SELECT NULL::text, NULL::numeric, NULL::numeric
        WHERE COALESCE(array_length(br.gift_card_numbers, 1), 0) = 0
      ) AS t
    `;

    /* ---------------- COUNT QUERY ---------------- */
    const countSql = `
      SELECT COUNT(*) AS total
      FROM booking_record br,
      ${lateralSubquery}
      WHERE ${whereClause}
      ${searchCondition}
    `;

    /* ---------------- PAGINATION ---------------- */
    const isAll  = String(query.is_all).toLowerCase() === 'true';
    const limit  = query.limit ? Number(query.limit) : 10;
    const page   = query.page  ? Number(query.page)  : 1;
    const offset = (page - 1) * limit;

    /* ---------------- DATA QUERY ---------------- */
    const paginationClause = isAll ? '' : `LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;

    const dataSql = `
      SELECT
        br.id                   AS transaction_id,
        br.product_name         AS giftcard_name,
        br.product_sku,
        br.customer_name,
        br.customer_email,
        br.user_name            AS cashier_name,
        br.terminal_name,
        br.payment_mode_name,
        br.payment_date,
        br.payment_status       AS transaction_status,
        br.payment_notes,
        br.sale_channel_name,
        br.tax_amount,
        br.discount_amount,
        br.quantity,
        br.unit_price,
        br.total_price,
        t.card_number           AS giftcard_number,
        t.card_amount           AS giftcard_amount,
        t.card_balance          AS giftcard_balance
      FROM booking_record br,
      ${lateralSubquery}
      WHERE ${whereClause}
      ${searchCondition}
      ORDER BY ${orderByClause}
      ${paginationClause}
    `;

    const dataParams = isAll
      ? [...scopeParams]
      : [...scopeParams, limit, offset];

    /* ---------------- EXECUTE IN PARALLEL ---------------- */
    const [countResult, rawRows, filterBusinessUnits, filterPosUsers] = await Promise.all([
      prisma.$queryRawUnsafe(countSql, ...scopeParams) as Promise<{ total: bigint }[]>,
      prisma.$queryRawUnsafe(dataSql, ...dataParams)   as Promise<any[]>,
      prisma.business_unit.findMany({
        where:  { organization_id: organization, is_deleted: false, is_active: true },
        select: { id: true, name: true },
      }),
      prisma.users.findMany({
        where:  { organization_id: organization, is_deleted: false, is_active: true, is_pos_user: true },
        select: { id: true, first_name: true, last_name: true },
      }),
    ]);

    const total = Number(countResult[0]?.total ?? 0);

    /* ---------------- TRANSFORM ROWS ---------------- */
    const rows: GiftCardBuyReportRow[] = rawRows.map((record: any) => {
      const txnDate        = new Date(record.payment_date);
      const amount         = Number(record.unit_price      ?? 0);
      const taxAmount      = Number(record.tax_amount      ?? 0) / Number(record.quantity ?? 1);
      const discountAmount = Number(record.discount_amount ?? 0);
      const grossAmount    = Number((amount - discountAmount).toFixed(2));
      const netPrice       = Number((grossAmount + taxAmount).toFixed(2));

      return {
        transaction_id:     record.transaction_id,
        giftcard_name:      record.giftcard_name         ?? '—',
        giftcard_number:    record.giftcard_number       ?? '—',
        giftcard_amount:    record.giftcard_amount  !== null ? Number(record.giftcard_amount)  : amount,
        giftcard_balance:   record.giftcard_balance !== null ? Number(record.giftcard_balance) : 0,
        transaction_date:   txnDate.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
        transaction_time:   txnDate.toTimeString().slice(0, 8),
        customer_name:      record.customer_name         ?? '—',
        customer_email:     record.customer_email        ?? '—',
        sold_price:         amount,
        gross_amount:       grossAmount,
        tax_amount:         taxAmount,
        net_price:          netPrice,
        mode_of_payment:    record.payment_mode_name     ?? '—',
        source:             record.sale_channel_name     ?? '—',
        terminal_name:      record.terminal_name         ?? '—',
        cashier_name:       record.cashier_name          ?? '—',
        payment_notes:      record.payment_notes         ?? '—',
        transaction_status: record.transaction_status    ?? 'UNKNOWN',
      };
    });

    /* ---------------- TABLE HEADERS ---------------- */
    const tableHeader = [
      { key: 'transaction_id',     title: 'Transaction ID',   sortable: true  },
      { key: 'giftcard_name',      title: 'Gift Card Name',   sortable: true  },
      { key: 'giftcard_number',    title: 'Card Number',      sortable: false },
      { key: 'giftcard_amount',    title: 'Card Amount',      sortable: true  },
      { key: 'transaction_date',   title: 'Transaction Date', sortable: true  },
      { key: 'transaction_time',   title: 'Transaction Time', sortable: false },
      { key: 'customer_name',      title: 'Customer Name',    sortable: true  },
      { key: 'customer_email',     title: 'Customer Email',   sortable: false },
      { key: 'sold_price',         title: 'Sold Price',       sortable: true  },
      { key: 'tax_amount',         title: 'Tax Amount',       sortable: true  },
      { key: 'net_price',          title: 'Net Amount',       sortable: true  },
      { key: 'gross_amount',       title: 'Gross Amount',     sortable: true  },
      { key: 'mode_of_payment',    title: 'Payment Mode',     sortable: true  },
      { key: 'source',             title: 'Source',           sortable: true  },
      { key: 'terminal_name',      title: 'Terminal',         sortable: false },
      { key: 'cashier_name',       title: 'Cashier',          sortable: true  },
      { key: 'transaction_status', title: 'Status',           sortable: true  },
    ];

    /* ---------------- RESPONSE ---------------- */
    return {
      rows: {
        pageHeader: {
          title:               'Gift Card Buy Report',
          key:                 'giftcard-buy-report',
          showSearch:          true,
          showAdd:             false,
          showActionColumn:    false,
          showBulkDelete:      false,
          showDateRangeFilter: true,
          showExportExcel:     true,
          filterBy: [
            {
              key:     'business_unit_id',
              label:   'Business Unit',
              type:    'select',
              options: filterBusinessUnits.map(bu => ({ label: bu.name, value: bu.id })),
            },
            {
              key:     'user_id',
              label:   'Cashier',
              type:    'select',
              options: filterPosUsers.map(u => ({
                label: `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim() || 'N/A',
                value: u.id,
              })),
            },
          ],
        },
        tableHeader,
        data: rows,
      },
      total,
    };
  }

  // excel generation
  async generateGiftCardBuyReportExcel(
    stream: any,
    rows: GiftCardBuyReportRow[],
    options?: {
      title?: string;
      businessUnitId?: number;
      userId?: number;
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

    const sheet = workbook.addWorksheet('Gift Card Buy Report');

    let currentRow = 1;

    /* ---------------- TITLE ---------------- */
    sheet.mergeCells(`A${currentRow}:T${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = options?.title ?? 'Gift Card Buy Report';
    sheet.getCell(`A${currentRow}`).font  = { size: 16, bold: true };
    currentRow += 2;

    /* ---------------- FILTERS ---------------- */
    const filters: string[] = [];
    if (options?.businessUnitId) filters.push(`Business Unit ID: ${options.businessUnitId}`);
    if (options?.userId)         filters.push(`User ID: ${options.userId}`);
    if (options?.search)         filters.push(`Search: ${options.search}`);

    for (const filter of filters) {
      sheet.getCell(`A${currentRow}`).value = filter;
      sheet.getCell(`A${currentRow}`).font  = { italic: true };
      currentRow++;
    }

    if (options?.fromDate || options?.toDate) {
      sheet.getCell(`A${currentRow}`).value =
        `Period: ${options.fromDate ?? 'N/A'} → ${options.toDate ?? 'N/A'}`;
      sheet.getCell(`A${currentRow}`).font = { italic: true };
      currentRow++;
    }

    sheet.addRow([]);

    /* ---------------- HEADERS ---------------- */
    const headers = [
      'Transaction ID',    // A
      'Gift Card Name',    // B
      'Card Number',       // C
      'Card Amount',       // D
      'Transaction Date',  // F
      'Transaction Time',  // G
      'Customer Name',     // H
      'Customer Email',    // I
      'Sold Price',        // J
      'Tax Amount',        // O
      'Net Amount',        // P
      'Gross Amount',      // N
      'Payment Mode',      // Q
      'Source',            // R
      'Terminal',          // S
      'Cashier',           // T
      'Status',            // T
    ];

    sheet.addRow(headers);

    const headerRow = sheet.lastRow!;
    headerRow.font = { bold: true };
    headerRow.eachCell((cell: any) => {
      cell.fill = {
        type:    'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFEB3B' },
      };
      cell.alignment = { vertical: 'middle' };
    });

    /* ---------------- DATA ROWS ---------------- */
    for (const row of rows) {
      sheet.addRow([
        row.transaction_id,
        row.giftcard_name,
        row.giftcard_number,
        row.giftcard_amount,
        row.transaction_date,
        row.transaction_time,
        row.customer_name,
        row.customer_email,
        row.sold_price,
        row.tax_amount,
        row.net_price,
        row.gross_amount,
        row.mode_of_payment,
        row.source,
        row.terminal_name,
        row.cashier_name,
        row.transaction_status,
      ]);
    }

    /* ---------------- SET COLUMN WIDTHS ---------------- */
    sheet.columns = [
      { width: 16 }, // Transaction ID
      { width: 24 }, // Gift Card Name
      { width: 20 }, // Card Number
      { width: 14 }, // Card Amount
      { width: 16 }, // Transaction Date
      { width: 14 }, // Transaction Time
      { width: 24 }, // Customer Name
      { width: 30 }, // Customer Email
      { width: 14 }, // Sold Price
      { width: 14 }, // Tax Amount
      { width: 16 }, // Net Amount
      { width: 16 }, // Gross Amount
      { width: 18 }, // Payment Mode
      { width: 14 }, // Source
      { width: 18 }, // Terminal
      { width: 20 }, // Cashier
      { width: 16 }, // Status
    ];

    /* ---------------- COMMIT AND FINALIZE ---------------- */
    await workbook.commit();
  }
}
