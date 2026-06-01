import { prisma } from '@/config/prisma';
import { GiftCardBuyReportQuery, GiftCardBuyReportRow } from './giftcard-buy-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';
import { Prisma, CashCardTransactionType } from '@prisma/client';

export class GiftCardBuyReportService {
async getGiftCardBuyReport(query: GiftCardBuyReportQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('No organization is assigned to the user');
    }

    const isAll  = String(query.is_all).toLowerCase() === 'true';
    const limit  = query.limit ? Number(query.limit) : 10;
    const page   = query.page  ? Number(query.page)  : 1;
    const offset = (page - 1) * limit;

    /* ---------------- STEP 1: fetch booking_records for scope/filters ---------------- */
    const bookingRecordWhere: Prisma.booking_recordWhereInput = {
      is_deleted:     false,
      booking_status: 'CONVERTED',
      product_type:   'CASH_CARD',
    };

    if (isOrganizationUser(user.data_scope)) {
      bookingRecordWhere.organization_id = organization as number;
    }

    if (isBusinessUnitUser(user.data_scope)) {
      bookingRecordWhere.product_business_unit_id = {
        in: business_unit as number[],
      };
    }

    if (query.business_unit_id) {
      bookingRecordWhere.product_business_unit_id = Number(query.business_unit_id);
    }

    if (query.user_id) {
      bookingRecordWhere.user_id = Number(query.user_id);
    }

    if (query.created_at_min) {
      bookingRecordWhere.payment_date = {
        ...(bookingRecordWhere.payment_date as object),
        gte: new Date(query.created_at_min),
      };
    }

    if (query.created_at_max) {
      bookingRecordWhere.payment_date = {
        ...(bookingRecordWhere.payment_date as object),
        lte: new Date(query.created_at_max),
      };
    }

    // Fetch all scoped booking_records (only need reservation_id + core fields)
    const scopedBookingRecords = await prisma.booking_record.findMany({
      where: bookingRecordWhere,
      select: {
        reservation_id:    true,
        product_name:      true,
        product_sku:       true,
        user_name:         true,
        terminal_name:     true,
        payment_mode_name: true,
        payment_status:    true,
        payment_notes:     true,
        sale_channel_name: true,
        tax_amount:        true,
        discount_amount:   true,
        quantity:          true,
        unit_price:        true,
        total_price:       true,
      },
    });

    if (scopedBookingRecords.length === 0) {
      return this.emptyResponse();
    }

    // Build a map: reservation_id → booking_record (first match)
    const brByReservationId = new Map<string, typeof scopedBookingRecords[0]>();
    for (const br of scopedBookingRecords) {
      if (br.reservation_id && !brByReservationId.has(br.reservation_id)) {
        brByReservationId.set(br.reservation_id, br);
      }
    }

    const scopedReservationIds = Array.from(brByReservationId.keys());

    /* ---------------- STEP 2: build cash_card_transaction WHERE ---------------- */
    const cctWhere: Prisma.cash_card_transactionWhereInput = {
      is_deleted:       false,
      is_active:        true,
      transaction_type: CashCardTransactionType.ISSUE,
      status:           'COMPLETED',
      reservation_id:   { in: scopedReservationIds },
    };

    /* ---------------- SEARCH ---------------- */
    if (query.search) {
      const s = query.search.trim();
      cctWhere.OR = [
        { customer_name:  { contains: s } },
        { customer_email: { contains: s } },
        { cash_card: { card_number: { contains: s } } },
      ];
    }

    /* ---------------- SORT ---------------- */
    type SortField =
      | 'transaction_id'   | 'giftcard_amount'    | 'transaction_date'
      | 'customer_name'    | 'sold_price'         | 'tax_amount'
      | 'net_price'        | 'gross_amount'       | 'mode_of_payment'
      | 'cashier_name'     | 'transaction_status' | 'giftcard_name'
      | 'source';

    const sortableMap: Record<SortField, Prisma.cash_card_transactionOrderByWithRelationInput> = {
      transaction_id:     { id:               'asc' },
      giftcard_amount:    { amount:            'asc' },
      transaction_date:   { transaction_date:  'asc' },
      customer_name:      { customer_name:     'asc' },
      sold_price:         { amount:            'asc' },
      tax_amount:         { amount:            'asc' },
      net_price:          { amount:            'asc' },
      gross_amount:       { amount:            'asc' },
      mode_of_payment:    { payment_method:    'asc' },
      cashier_name:       { processed_by:      'asc' },
      transaction_status: { status:            'asc' },
      giftcard_name:      { transaction_date:  'asc' },
      source:             { transaction_date:  'asc' },
    };

    let orderBy: Prisma.cash_card_transactionOrderByWithRelationInput = {
      transaction_date: 'desc',
    };

    let postFetchSortKey: string | null = null;
    let postFetchSortDir: 'asc' | 'desc' = 'desc';

    if (query.sort) {
      const [sortKey, sortDir] = query.sort.split(':');
      const direction = sortDir?.toUpperCase() === 'ASC' ? 'asc' : 'desc';

      if (sortKey === 'giftcard_name' || sortKey === 'source') {
        // These come from booking_record — sort in-memory after join
        postFetchSortKey = sortKey;
        postFetchSortDir = direction;
      } else {
        const baseOrder = sortableMap[sortKey as SortField];
        if (baseOrder) {
          orderBy = JSON.parse(
            JSON.stringify(baseOrder).replace(/"asc"/g, `"${direction}"`),
          );
        }
      }
    }

    /* ---------------- STEP 3: fetch cct + cash_card in parallel with filters/meta ---------------- */
    const [total, cctRecords, filterBusinessUnits, filterPosUsers] = await Promise.all([
      prisma.cash_card_transaction.count({ where: cctWhere }),
      prisma.cash_card_transaction.findMany({
        where:   cctWhere,
        orderBy,
        ...(isAll ? {} : { skip: offset, take: limit }),
        include: {
          cash_card: {
            select: {
              card_number: true,
              balance:     true,
            },
          },
        },
      }),
      prisma.business_unit.findMany({
        where:  { organization_id: organization, is_deleted: false, is_active: true },
        select: { id: true, name: true },
      }),
      prisma.users.findMany({
        where:  { organization_id: organization, is_deleted: false, is_active: true, is_pos_user: true },
        select: { id: true, first_name: true, last_name: true },
      }),
    ]);

    /* ---------------- STEP 4: join + transform ---------------- */
    let rows: GiftCardBuyReportRow[] = cctRecords.map((cct) => {
      const br      = cct.reservation_id ? brByReservationId.get(cct.reservation_id) : undefined;
      const txnDate = new Date(cct.transaction_date);

      const amount       = Number(br?.unit_price      ?? cct.amount ?? 0);
      const taxAmount    = Number(br?.tax_amount       ?? 0) / Math.max(1, Number(br?.quantity ?? 1));
      const grossAmount  = Number(br?.total_price  ?? 0).toFixed(2);
      const netPrice     = Number(grossAmount);

      return {
        transaction_id:     cct.transaction_id,
        giftcard_name:      br?.product_name       ?? '—',
        giftcard_number:    cct.cash_card?.card_number ?? '—',
        giftcard_amount:    Number(cct.amount       ?? 0),
        giftcard_balance:   Number(cct.cash_card?.balance ?? 0),
        transaction_date:   txnDate.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
        transaction_time:   txnDate.toTimeString().slice(0, 8),
        customer_name:      cct.customer_name       ?? '—',
        customer_email:     cct.customer_email      ?? '—',
        sold_price:         amount,
        gross_amount:       Number(grossAmount),
        tax_amount:         taxAmount,
        net_price:          netPrice,
        mode_of_payment:    br?.payment_mode_name   ?? cct.payment_method ?? '—',
        source:             br?.sale_channel_name   ?? '—',
        terminal_name:      br?.terminal_name       ?? '—',
        cashier_name:       br?.user_name           ?? '—',
        payment_notes:      br?.payment_notes       ?? '—',
        transaction_status: String(br?.payment_status ?? cct.status ?? 'UNKNOWN'),
      };
    });

    /* post-fetch sort for booking_record fields */
    if (postFetchSortKey) {
      const key = postFetchSortKey as keyof GiftCardBuyReportRow;
      rows = rows.sort((a, b) => {
        const av = String(a[key] ?? '');
        const bv = String(b[key] ?? '');
        return postFetchSortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }

    /* ---------------- SEARCH filter on booking_record fields (in-memory) ---------------- */
    // card number search is handled by Prisma above;
    // product_name search needs in-memory pass since booking_record has no relation
    if (query.search) {
      const s = query.search.trim().toLowerCase();
      rows = rows.filter(
        r =>
          r.giftcard_name.toLowerCase().includes(s) ||
          r.customer_name.toLowerCase().includes(s) ||
          r.customer_email.toLowerCase().includes(s) ||
          r.giftcard_number.toLowerCase().includes(s),
      );
    }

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

    return {
      rows: {
        pageHeader: {
          title: 'Gift Card Buy Report',
          key: 'giftcard-buy-report',
          showSearch: true,
          showAdd: false,
          showActionColumn: false,
          showBulkDelete: false,
          showDateRangeFilter: true,
          showExportExcel: true,
          filterBy: [
            {
              key: 'business_unit_id',
              label: 'Business Unit',
              type: 'select',
              options: filterBusinessUnits.map(bu => ({ label: bu.name, value: bu.id })),
            },
            {
              key: 'user_id',
              label: 'Cashier',
              type: 'select',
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

  /* ── private helper for early empty return ─────────────────────────────── */
  private emptyResponse() {
    return {
      rows: {
        pageHeader: {
          title: 'Gift Card Buy Report',
          key: 'giftcard-buy-report',
          showSearch: true,
          showAdd: false,
          showActionColumn: false,
          showBulkDelete: false,
          showDateRangeFilter: true,
          showExportExcel: true,
          filterBy: [],
        },
        tableHeader: [],
        data: [],
      },
      total: 0,
    };
  }

  /* ─── Excel export (unchanged) ─────────────────────────────────────────── */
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

    sheet.mergeCells(`A${currentRow}:T${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = options?.title ?? 'Gift Card Buy Report';
    sheet.getCell(`A${currentRow}`).font = { size: 16, bold: true };
    currentRow += 2;

    const filters: string[] = [];
    if (options?.businessUnitId) filters.push(`Business Unit ID: ${options.businessUnitId}`);
    if (options?.userId)         filters.push(`User ID: ${options.userId}`);
    if (options?.search)         filters.push(`Search: ${options.search}`);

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
      'Transaction ID', 'Gift Card Name', 'Card Number',     'Card Amount',
      'Transaction Date', 'Transaction Time', 'Customer Name', 'Customer Email',
      'Sold Price',    'Tax Amount',     'Net Amount',     'Gross Amount',
      'Payment Mode',  'Source',         'Terminal',       'Cashier', 'Status',
    ];

    sheet.addRow(headers);
    const headerRow = sheet.lastRow!;
    headerRow.font = { bold: true };
    headerRow.eachCell((cell: any) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFEB3B' } };
      cell.alignment = { vertical: 'middle' };
    });

    for (const row of rows) {
      sheet.addRow([
        row.transaction_id,   row.giftcard_name,    row.giftcard_number,
        row.giftcard_amount,  row.transaction_date, row.transaction_time,
        row.customer_name,    row.customer_email,   row.sold_price,
        row.tax_amount,       row.net_price,        row.gross_amount,
        row.mode_of_payment,  row.source,           row.terminal_name,
        row.cashier_name,     row.transaction_status,
      ]);
    }

    sheet.columns = [
      { width: 16 }, { width: 24 }, { width: 20 }, { width: 14 },
      { width: 16 }, { width: 14 }, { width: 24 }, { width: 30 },
      { width: 14 }, { width: 14 }, { width: 16 }, { width: 16 },
      { width: 18 }, { width: 14 }, { width: 18 }, { width: 20 }, { width: 16 },
    ];

    await workbook.commit();
  }
}