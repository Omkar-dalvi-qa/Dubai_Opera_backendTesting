import { prisma } from '@/config/prisma';
import { GiftCardBuyReportQuery, GiftCardBuyReportRow } from './giftcard-buy-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';

export class GiftCardBuyReportService {
  async getGiftCardBuyReport(query: GiftCardBuyReportQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('No organization is assigned to the user');
    }

    /* ---------------- BUILD SEARCH / FILTER / SORT ---------------- */
    const { where: queryWhere } = buildPrismaQuery({
      query,
      searchFields: [],
      filterFields: [
        { key: 'user_id',        field: 'user_id',      type: 'number' },
        { key: 'created_at_min', field: 'payment_date', type: 'date'   },
        { key: 'created_at_max', field: 'payment_date', type: 'date'   },
      ],
      defaultSort: { key: 'payment_date', sortOrder: 'desc' },
      modelWhereType: prisma.booking_record,
    });

    /* ---------------- DATA SCOPE CONDITIONS ---------------- */
    const additionalConditions: any[] = [];

    if (isBusinessUnitUser(user.data_scope)) {
      additionalConditions.push({
        product_business_unit_id: { in: business_unit },
      });
    }

    if (isOrganizationUser(user.data_scope)) {
      additionalConditions.push({
        organization_id: organization,
      });
    }

    /* ---------------- SEARCH CONDITIONS ---------------- */
    const searchConditions: any[] = [];
    if (query.search) {
      const s = query.search.trim();
      searchConditions.push({
        OR: [
          { customer_name:  { contains: s, mode: 'insensitive' } },
          { customer_email: { contains: s, mode: 'insensitive' } },
          { product_name:   { contains: s, mode: 'insensitive' } },
        ],
      });
    }

    /* ---------------- BUSINESS UNIT FILTER ---------------- */
    const buConditions: any[] = [];
    if (query.business_unit_id) {
      buConditions.push({
        product_business_unit_id: Number(query.business_unit_id),
      });
    }

    const bookingWhere: any = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere).length ? [queryWhere] : [])),
        ...additionalConditions,
        ...searchConditions,
        ...buConditions,
        { is_deleted:     false        },
        { booking_status: 'CONVERTED'  },
        { product_type:   'CASH_CARD'  },
      ],
    };

    /* ---------------- STEP 1: FETCH BOOKING RECORDS ---------------- */
    const bookingRecords = await prisma.booking_record.findMany({
      where: bookingWhere,
      select: {
        id:                        true,
        transaction_id:            true,
        product_name:              true,
        product_sku:               true,
        customer_name:             true,
        customer_email:            true,
        user_id:                   true,
        user_name:                 true,
        terminal_name:             true,
        payment_mode_name:         true,
        payment_date:              true,
        payment_status:            true,
        payment_notes:             true,
        source:                    true,
        tax_amount:                true,
        discount_amount:           true,
        voucher_name:              true,
        voucher_type:              true,
        quantity:                  true,
        unit_price:                true,
        total_price:               true,
      },
      orderBy: { payment_date: 'desc' },
    });

    /* ---------------- STEP 2: FETCH CASH CARD TRANSACTIONS ---------------- */
    const txnIds = [
      ...new Set(
        bookingRecords
          .map(r => r.transaction_id)
          .filter((id): id is number => id !== null),
      ),
    ];

    const cashCardTxns = txnIds.length
      ? await prisma.cash_card_transaction.findMany({
          where: {
            transaction_id:   { in: txnIds },
            transaction_type: 'ISSUE',
            is_deleted:       false,
          },
          select: {
            transaction_id: true,
            cash_card: {
              select: {
                card_number: true,
                balance:     true,
              },
            },
          },
        })
      : [];

    /* ---- Group all cards per transaction_id ---- */
    const cashCardMap = new Map<number, Array<{ card_number: string | null; balance: any }>>();
    for (const t of cashCardTxns) {
      if (t.transaction_id === null) continue;
      if (!cashCardMap.has(t.transaction_id)) cashCardMap.set(t.transaction_id, []);
      cashCardMap.get(t.transaction_id)!.push(t.cash_card);
    }

    /* ---------------- TRANSFORM TO ROWS (one row per cash card) ---------------- */
    let rows: GiftCardBuyReportRow[] = bookingRecords.flatMap(record => {
      const txnDate   = record.payment_date!;
      const cashCards = record.transaction_id ? (cashCardMap.get(record.transaction_id) ?? []) : [];

      const amount         = Number(record.unit_price      ?? 0);
      const taxAmount      = Number(record.tax_amount      ?? 0);
      const discountAmount = Number(record.discount_amount ?? 0);
      const grossAmount    = Number((amount - discountAmount).toFixed(2));
      const netPrice       = Number((grossAmount + taxAmount).toFixed(2));

      const baseRow = {
        transaction_id:     record.id,
        giftcard_name:      record.product_name     ?? '—',
        giftcard_number:    '—',
        giftcard_amount:    amount,
        giftcard_balance:   amount,
        transaction_date:   txnDate.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
        transaction_time:   txnDate.toTimeString().slice(0, 8),
        customer_name:      record.customer_name    ?? '—',
        customer_email:     record.customer_email   ?? '—',
        sold_price:         amount,
        discount_name:      record.voucher_name     ?? '—',
        discount_type:      record.voucher_type     ?? '—',
        discount_amount:    discountAmount,
        gross_amount:       grossAmount,
        tax_amount:         taxAmount,
        net_price:          netPrice,
        mode_of_payment:    record.payment_mode_name ?? '—',
        source:             record.source            ?? 'DIRECT',
        terminal_name:      record.terminal_name     ?? '—',
        cashier_name:       record.user_name         ?? '—',
        payment_notes:      record.payment_notes     ?? '—',
        transaction_status: record.payment_status    ?? 'UNKNOWN',
      };

      // no cash card linked — return single fallback row
      if (cashCards.length === 0) return [baseRow];

      // one row per cash card
      return cashCards.map(cashCard => ({
        ...baseRow,
        giftcard_number: cashCard.card_number  ?? '—',
        giftcard_amount: Number(amount),
        giftcard_balance: Number(cashCard.balance),
      }));
    });

    /* ---------------- SORTING ---------------- */
    if (query.sort) {
      const parts     = query.sort.split(':');
      const sortKey   = parts[0];
      const sortOrder = parts[1];
      const isDesc    = sortOrder === 'desc';

      if (sortKey) {
        rows.sort((a: any, b: any) => {
          const valA = a[sortKey];
          const valB = b[sortKey];

          if (valA == null && valB == null) return 0;
          if (valA == null) return isDesc ? 1  : -1;
          if (valB == null) return isDesc ? -1 : 1;

          if (typeof valA === 'string' && typeof valB === 'string') {
            if (sortKey === 'transaction_date') {
              const isoA = valA.split('-').reverse().join('-');
              const isoB = valB.split('-').reverse().join('-');
              return isDesc ? isoB.localeCompare(isoA) : isoA.localeCompare(isoB);
            }
            return isDesc ? valB.localeCompare(valA) : valA.localeCompare(valB);
          }

          return isDesc ? valB - valA : valA - valB;
        });
      }
    }

    /* ---------------- PAGINATION ---------------- */
    const total         = rows.length;
    const isAll         = String(query.is_all).toLowerCase() === 'true';
    const limit         = query.limit ? Number(query.limit) : 10;
    const page          = query.page  ? Number(query.page)  : 1;
    const offset        = (page - 1) * limit;
    const paginatedRows = isAll ? rows : rows.slice(offset, offset + limit);

    /* ---------------- FILTER OPTIONS ---------------- */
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

    /* ---------------- TABLE HEADERS ---------------- */
    const tableHeader = [
      { key: 'transaction_id',     title: 'Transaction ID',   sortable: true  },
      { key: 'giftcard_name',      title: 'Gift Card Name',   sortable: true  },
      { key: 'giftcard_number',    title: 'Card Number',      sortable: false },
      { key: 'giftcard_amount',    title: 'Card Amount',      sortable: true  },
      { key: 'giftcard_balance',   title: 'Card Balance',     sortable: true  },
      { key: 'transaction_date',   title: 'Transaction Date', sortable: true  },
      { key: 'transaction_time',   title: 'Transaction Time', sortable: false },
      { key: 'customer_name',      title: 'Customer Name',    sortable: true  },
      { key: 'customer_email',     title: 'Customer Email',   sortable: false },
      { key: 'sold_price',         title: 'Sold Price',       sortable: true  },
      { key: 'discount_name',      title: 'Discount Name',    sortable: false },
      { key: 'discount_type',      title: 'Discount Type',    sortable: false },
      { key: 'discount_amount',    title: 'Discount Amount',  sortable: true  },
      { key: 'gross_amount',       title: 'Gross Amount',     sortable: true  },
      { key: 'tax_amount',         title: 'Tax Amount',       sortable: true  },
      { key: 'net_price',          title: 'Net Amount',       sortable: true  },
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
        data: paginatedRows,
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
      'Card Balance',      // E
      'Transaction Date',  // F
      'Transaction Time',  // G
      'Customer Name',     // H
      'Customer Email',    // I
      'Sold Price',        // J
      'Discount Name',     // K
      'Discount Type',     // L
      'Discount Amount',   // M
      'Gross Amount',      // N
      'Tax Amount',        // O
      'Net Amount',        // P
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
        row.giftcard_balance,
        row.transaction_date,
        row.transaction_time,
        row.customer_name,
        row.customer_email,
        row.sold_price,
        row.discount_name,
        row.discount_type,
        row.discount_amount,
        row.gross_amount,
        row.tax_amount,
        row.net_price,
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
      { width: 14 }, // Card Balance
      { width: 16 }, // Transaction Date
      { width: 14 }, // Transaction Time
      { width: 24 }, // Customer Name
      { width: 30 }, // Customer Email
      { width: 14 }, // Sold Price
      { width: 22 }, // Discount Name
      { width: 16 }, // Discount Type
      { width: 16 }, // Discount Amount
      { width: 16 }, // Gross Amount
      { width: 14 }, // Tax Amount
      { width: 16 }, // Net Amount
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
