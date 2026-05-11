import { prisma } from '@/config/prisma';
import { GiftCardRedeemReportQuery, GiftCardRedeemReportRow } from './giftcard-redeem-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';

export class GiftCardRedeemReportService {
  async getGiftCardRedeemReport(
    query: GiftCardRedeemReportQuery,
    user: AuthenticatedRequest['user'],
  ) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('No organization is assigned to the user');
    }

    /* ---------------- FILTER OPTIONS -------------------------------------- */
    const [filterBusinessUnits, filterPosUsers] = await Promise.all([
      prisma.business_unit.findMany({
        where:  { organization_id: organization, is_deleted: false, is_active: true },
        select: { id: true, name: true },
      }),
      prisma.users.findMany({
        where:  { organization_id: organization, is_deleted: false, is_active: true, is_pos_user: true },
        select: { id: true, first_name: true, last_name: true },
      }),
    ]);

    /* ---------------- TABLE HEADERS --------------------------------------- */
    const tableHeader = [
      { key: 'transaction_id',          title: 'Transaction ID',      sortable: true  },
      { key: 'reservation_id',          title: 'Reservation ID',      sortable: true  },
      { key: 'external_booking_id',     title: 'External Booking ID', sortable: true  },
      { key: 'giftcard_number',         title: 'Card Number',         sortable: true  },
      { key: 'giftcard_balance_before', title: 'Balance Before',      sortable: true  },
      { key: 'amount_applied',          title: 'Amount Redeemed',     sortable: true  },
      { key: 'giftcard_balance',        title: 'Balance After',       sortable: true  },
      { key: 'transaction_date',        title: 'Transaction Date',    sortable: true  },
      { key: 'transaction_time',        title: 'Transaction Time',    sortable: false },
      { key: 'visit_date',              title: 'Visit Date',          sortable: true  },
      { key: 'visit_time',              title: 'Visit Time',          sortable: false },
      { key: 'customer_name',           title: 'Customer Name',       sortable: true  },
      { key: 'customer_email',          title: 'Customer Email',      sortable: false },
      { key: 'product_name',            title: 'Event Name',          sortable: true  },
      { key: 'sku',                     title: 'SKU',                 sortable: true  },
      { key: 'ticket_class',            title: 'Ticket Class',        sortable: true  },
      { key: 'addons',                  title: 'AddOns',              sortable: false },
      { key: 'quantity',                title: 'Quantity',            sortable: true  },
      { key: 'sold_price',              title: 'Sold Price',          sortable: true  },
      { key: 'discount_name',           title: 'Discount Name',       sortable: false },
      { key: 'discount_type',           title: 'Discount Type',       sortable: false },
      { key: 'discount_amount',         title: 'Discount Amount',     sortable: true  },
      { key: 'gross_amount',            title: 'Gross Amount',        sortable: true  },
      { key: 'tax_amount',              title: 'Tax Amount',          sortable: true  },
      { key: 'addon_amount',            title: 'Addon Amount',        sortable: true  },
      { key: 'net_price',               title: 'Net Amount',          sortable: true  },
      { key: 'mode_of_payment',         title: 'Payment Mode',        sortable: true  },
      { key: 'source',                  title: 'Source',              sortable: true  },
      { key: 'terminal_name',           title: 'Terminal',            sortable: false },
      { key: 'cashier_name',            title: 'Cashier',             sortable: true  },
      { key: 'business_unit',           title: 'Business Unit',       sortable: true  },
      { key: 'transaction_status',      title: 'Status',              sortable: true  },
    ];

    const buildPageHeader = () => ({
      title:               'Gift Card Redeem Report',
      key:                 'giftcard-redeem-report',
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
    });

    const emptyResponse = {
      rows: { pageHeader: buildPageHeader(), tableHeader, data: [] },
      total: 0,
    };

    /* ---------------- BUILD PARAMS ---------------------------------------- */
    const sharedParams: any[] = [];
    let idx = 1;

    const conditions: string[] = [
      `br.is_deleted        = false`,
      `br.booking_status    = 'CONVERTED'`,
      `br.gift_card_applied = true`,
    ];

    if (isOrganizationUser(user.data_scope)) {
      conditions.push(`br.organization_id = $${idx++}`);
      sharedParams.push(organization);
    }

    if (isBusinessUnitUser(user.data_scope)) {
      const placeholders = (business_unit as number[]).map(() => `$${idx++}`).join(', ');
      conditions.push(`br.product_business_unit_id IN (${placeholders})`);
      sharedParams.push(...(business_unit as number[]));
    }

    if (query.business_unit_id) {
      conditions.push(`br.product_business_unit_id = $${idx++}`);
      sharedParams.push(Number(query.business_unit_id));
    }

    if (query.user_id) {
      conditions.push(`br.user_id = $${idx++}`);
      sharedParams.push(Number(query.user_id));
    }

    if (query.created_at_min) {
      conditions.push(`br.payment_date >= $${idx++}`);
      sharedParams.push(new Date(query.created_at_min));
    }

    if (query.created_at_max) {
      conditions.push(`br.payment_date <= $${idx++}`);
      sharedParams.push(new Date(query.created_at_max));
    }

    let searchSnippet = '';
    if (query.search) {
      const s = `%${query.search.trim()}%`;
      searchSnippet = `
        AND (
            br.customer_name  ILIKE $${idx}
         OR br.customer_email ILIKE $${idx}
         OR br.product_name   ILIKE $${idx}
         OR br.product_sku    ILIKE $${idx}
         OR gc.card_number    ILIKE $${idx}
        )
      `;
      sharedParams.push(s);
      idx++;
    }

    const whereClause = conditions.map(c => `(${c})`).join(' AND ');

    /* ---------------- SORT ------------------------------------------------ */
    const sortableColumns: Record<string, string> = {
      transaction_id:          'base.transaction_id',
      reservation_id:          'base.reservation_id',
      external_booking_id:     'base.det_status',
      giftcard_number:         'base.card_number',
      giftcard_balance_before: 'base.balance_before',
      amount_applied:          'base.applied_amount',
      giftcard_balance:        'base.balance_after',
      transaction_date:        'base.payment_date',
      visit_date:              'base.schedule_date',
      customer_name:           'base.customer_name',
      product_name:            'base.product_name',
      sku:                     'base.product_sku',
      ticket_class:            'base.ticket_class_name',
      quantity:                'base.quantity',
      sold_price:              'base.unit_price',
      discount_amount:         'base.discount_amount',
      gross_amount:            'base.unit_price',
      tax_amount:              'base.tax_amount',
      addon_amount:            'base.addon_amount',
      net_price:               'base.total_price',
      mode_of_payment:         'base.payment_mode_name',
      source:                  'base.source',
      cashier_name:            'base.user_name',
      business_unit:           'base.product_business_unit_name',
      transaction_status:      'base.payment_status',
    };

    let orderByClause = 'base.payment_date DESC';
    if (query.sort) {
      const parts     = query.sort.split(':');
      const sortKey   = parts[0] ?? '';
      const sortOrder = (parts[1] ?? 'desc').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
      if (sortKey && sortableColumns[sortKey]) {
        orderByClause = `${sortableColumns[sortKey]} ${sortOrder}`;
      }
    }

    /* -----------------------------------------------------------------------
     * INNER SQL
     * -----------------------------------------------------------------------
     * One booking_record row = one reservation item.
     * UNNEST expands per-item gift card arrays → one output row per card.
     * No DISTINCT ON needed — each booking_record is already unique per item.
     * total_gc_applied = SUM of all applied amounts on this booking_record row
     *   (used for net amount calculation in transform).
     * --------------------------------------------------------------------- */
    const innerSql = `
      WITH expanded AS (
        SELECT
          br.id                             AS booking_id,
          br.reservation_id,
          br.transaction_id,
          br.det_status,
          br.product_name,
          br.product_sku,
          br.customer_name,
          br.customer_email,
          br.user_name,
          br.terminal_name,
          br.payment_mode_name,
          br.payment_date,
          br.payment_status,
          br.payment_notes,
          br.source,
          br.tax_amount,
          br.discount_amount,
          br.addon_amount,
          br.voucher_name,
          br.voucher_type,
          br.ticket_class_name,
          br.quantity,
          br.unit_price,
          br.total_price,
          br.schedule_date,
          br.schedule_start,
          br.addon_names,
          br.product_business_unit_name,
          (
            SELECT COALESCE(SUM(v::numeric), 0)
            FROM UNNEST(br.gift_card_applied_amounts::numeric[]) AS v
          )                                 AS total_gc_applied,
          gc.card_number,
          gc.applied_amount,
          gc.balance_before,
          gc.balance_after,
          ROW_NUMBER() OVER (
            PARTITION BY br.id, gc.card_number
            ORDER BY br.payment_date DESC
          )                                 AS rn
        FROM booking_record br
        CROSS JOIN LATERAL (
          SELECT
            t.card_number,
            t.applied_amount,
            t.balance_before,
            t.balance_after
          FROM UNNEST(
            COALESCE(br.gift_card_numbers,                    ARRAY[]::text[]),
            COALESCE(br.gift_card_applied_amounts::numeric[], ARRAY[]::numeric[]),
            COALESCE(br.gift_card_amounts::numeric[],         ARRAY[]::numeric[]),
            COALESCE(br.gift_card_balances::numeric[],        ARRAY[]::numeric[])
          ) AS t(card_number, applied_amount, balance_before, balance_after)
          UNION ALL
          SELECT NULL::text, NULL::numeric, NULL::numeric, NULL::numeric
          WHERE COALESCE(array_length(br.gift_card_numbers, 1), 0) = 0
        ) AS gc
        WHERE ${whereClause}
        ${searchSnippet}
      )
      SELECT * FROM expanded WHERE rn = 1
    `;

    /* ---------------- COUNT ----------------------------------------------- */
    const countSql = `SELECT COUNT(*) AS total FROM (${innerSql}) AS counted`;

    /* ---------------- PAGINATION ------------------------------------------ */
    const isAll  = String(query.is_all).toLowerCase() === 'true';
    const limit  = query.limit ? Number(query.limit) : 10;
    const page   = query.page  ? Number(query.page)  : 1;
    const offset = (page - 1) * limit;

    const limitIdx  = idx++;
    const offsetIdx = idx++;

    const paginationClause = isAll ? '' : `LIMIT $${limitIdx} OFFSET $${offsetIdx}`;

    /* ---------------- DATA ------------------------------------------------ */
    const dataSql = `
      SELECT * FROM (${innerSql}) AS base
      ORDER BY ${orderByClause}
      ${paginationClause}
    `;

    const dataParams = isAll
      ? [...sharedParams]
      : [...sharedParams, limit, offset];

    /* ---------------- EXECUTE --------------------------------------------- */
    const [countResult, rawRows] = await Promise.all([
      prisma.$queryRawUnsafe(countSql, ...sharedParams) as Promise<{ total: bigint }[]>,
      prisma.$queryRawUnsafe(dataSql, ...dataParams)    as Promise<any[]>,
    ]);

    const total = Number(countResult[0]?.total ?? 0);
    if (rawRows.length === 0) return emptyResponse;

    /* ---------------- TRANSFORM ROWS -------------------------------------- */
    const rows: GiftCardRedeemReportRow[] = rawRows.map((record: any) => {
      const txnDate    = new Date(record.payment_date);
      const addonNames = Array.isArray(record.addon_names) && record.addon_names.length
        ? record.addon_names.join(', ')
        : '-';

      const unitPrice      = Number(record.unit_price      ?? 0);
      const discountAmount = Number(record.discount_amount ?? 0);
      const taxAmount      = Number(record.tax_amount      ?? 0);
      const addonAmount    = Number(record.addon_amount    ?? 0);
      const totalGcApplied = Number(record.total_gc_applied ?? 0);

      // Gift card = payment method, deducted from net only
      const grossAmount = Number((unitPrice - discountAmount).toFixed(2));
      const netBeforeGc = Number((grossAmount + taxAmount + addonAmount).toFixed(2));
      const netPrice    = Math.max(0, Number((netBeforeGc - totalGcApplied).toFixed(2)));

      const externalBookingId =
        record.det_status !== null && !['1', '2', '3'].includes(String(record.det_status))
          ? record.det_status
          : null;

      return {
        reservation_id:          record.reservation_id,
        transaction_id:          record.transaction_id ?? record.booking_id,
        external_booking_id:     externalBookingId,
        giftcard_number:         record.card_number             ?? '—',
        giftcard_balance_before: Number(record.balance_before   ?? 0),
        amount_applied:          Number(record.applied_amount   ?? 0),
        giftcard_balance:        Number(record.balance_after    ?? 0),
        transaction_date:        txnDate.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
        transaction_time:        txnDate.toTimeString().slice(0, 8),
        visit_date:              record.schedule_date
          ? new Date(record.schedule_date).toISOString().split('T')[0]?.split('-').reverse().join('-')
          : '',
        visit_time:              record.schedule_start
          ? new Date(record.schedule_start).toTimeString().slice(0, 8)
          : '',
        customer_name:           record.customer_name              ?? '—',
        customer_email:          record.customer_email             ?? '—',
        product_name:            record.product_name               ?? '—',
        sku:                     record.product_sku                ?? '—',
        ticket_class:            record.ticket_class_name          ?? '—',
        addons:                  addonNames,
        business_unit:           record.product_business_unit_name ?? '—',
        quantity:                Number(record.quantity             ?? 0),
        sold_price:              unitPrice,
        discount_name:           record.voucher_name               ?? '—',
        discount_type:           record.voucher_type               ?? '—',
        discount_amount:         discountAmount,
        gross_amount:            grossAmount,
        tax_amount:              taxAmount,
        addon_amount:            addonAmount,
        net_price:               netPrice,
        mode_of_payment:         record.payment_mode_name          ?? '—',
        source:                  record.source                     ?? 'DIRECT',
        terminal_name:           record.terminal_name              ?? '—',
        cashier_name:            record.user_name                  ?? '—',
        payment_notes:           record.payment_notes              ?? '—',
        transaction_status:      record.payment_status             ?? 'UNKNOWN',
      };
    });

    /* ---------------- RESPONSE -------------------------------------------- */
    return {
      rows: {
        pageHeader: buildPageHeader(),
        tableHeader,
        data: rows,
      },
      total,
    };
  }

  async generateGiftCardRedeemReportExcel(
    stream: any,
    rows: GiftCardRedeemReportRow[],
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

    const sheet = workbook.addWorksheet('Gift Card Redeem Report');
    let currentRow = 1;

    /* ---------------- TITLE ---------------- */
    sheet.mergeCells(`A${currentRow}:AH${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = options?.title ?? 'Gift Card Redeem Report';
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
      'Transaction ID',      // A
      'Reservation ID',      // B
      'External Booking ID', // C
      'Card Number',         // D
      'Balance Before',      // E
      'Amount Applied',      // F
      'Balance After',       // G
      'Transaction Date',    // H
      'Transaction Time',    // I
      'Visit Date',          // J
      'Visit Time',          // K
      'Customer Name',       // L
      'Customer Email',      // M
      'Product Name',        // N
      'SKU',                 // O
      'Ticket Class',        // P
      'AddOns',              // Q
      'Quantity',            // R
      'Sold Price',          // S
      'Discount Name',       // T
      'Discount Type',       // U
      'Discount Amount',     // V
      'Gross Amount',        // W
      'Tax Amount',          // X
      'Addon Amount',        // Y
      'Net Amount',          // Z
      'Payment Mode',        // AA
      'Source',              // AB
      'Terminal',            // AC
      'Cashier',             // AD
      'Business Unit',       // AE
      'Status',              // AH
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
        row.reservation_id,
        row.external_booking_id,
        row.giftcard_number,
        row.giftcard_balance_before,
        row.amount_applied,
        row.giftcard_balance,
        row.transaction_date,
        row.transaction_time,
        row.visit_date          ?? '-',
        row.visit_time          ?? '-',
        row.customer_name,
        row.customer_email,
        row.product_name,
        row.sku,
        row.ticket_class,
        row.addons,
        row.quantity,
        row.sold_price,
        row.discount_name,
        row.discount_type,
        row.discount_amount,
        row.gross_amount,
        row.tax_amount,
        row.addon_amount,
        row.net_price,
        row.mode_of_payment,
        row.source,
        row.terminal_name,
        row.cashier_name,
        row.business_unit,
        row.transaction_status,
      ]);
    }

    /* ---------------- SET COLUMN WIDTHS ---------------- */
    sheet.columns = [
      { width: 16 }, // Transaction ID
      { width: 16 }, // Reservation ID
      { width: 20 }, // External Booking ID
      { width: 20 }, // Card Number
      { width: 16 }, // Balance Before
      { width: 16 }, // Amount Applied
      { width: 16 }, // Balance After
      { width: 16 }, // Transaction Date
      { width: 14 }, // Transaction Time
      { width: 14 }, // Visit Date
      { width: 14 }, // Visit Time
      { width: 24 }, // Customer Name
      { width: 30 }, // Customer Email
      { width: 26 }, // Product Name
      { width: 16 }, // SKU
      { width: 16 }, // Ticket Class
      { width: 30 }, // AddOns
      { width: 12 }, // Quantity
      { width: 14 }, // Sold Price
      { width: 22 }, // Discount Name
      { width: 16 }, // Discount Type
      { width: 16 }, // Discount Amount
      { width: 16 }, // Gross Amount
      { width: 14 }, // Tax Amount
      { width: 16 }, // Addon Amount
      { width: 16 }, // Net Amount
      { width: 18 }, // Payment Mode
      { width: 14 }, // Source
      { width: 18 }, // Terminal
      { width: 20 }, // Cashier
      { width: 22 }, // Business Unit
      { width: 16 }, // Status
    ];

    /* ---------------- COMMIT AND FINALIZE ---------------- */
    await workbook.commit();
  }
}
