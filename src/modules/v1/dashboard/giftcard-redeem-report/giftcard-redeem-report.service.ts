import { prisma } from '@/config/prisma';
import { GiftCardRedeemReportQuery, GiftCardRedeemReportRow } from './giftcard-redeem-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';
import { CashCardTransactionStatus, CashCardTransactionType, Prisma } from '@prisma/client';

function formatReportDate(date: Date): string {
  return date.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '';
}

function formatAddons(addonNames: unknown): string {
  if (Array.isArray(addonNames) && addonNames.length) {
    return addonNames.filter((name) => typeof name === 'string' && name.trim()).join(', ');
  }
  return '-';
}

function getExternalBookingId(detStatus: unknown): string | null {
  if (detStatus === null || detStatus === undefined) {
    return null;
  }
  const value = String(detStatus);
  return ['1', '2', '3'].includes(value) ? null : value;
}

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

    const isAll = String(query.is_all).toLowerCase() === 'true';
    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const offset = (page - 1) * limit;

    const cctWhere: Prisma.cash_card_transactionWhereInput = {
      is_deleted: false,
      is_active: true,
      transaction_type: CashCardTransactionType.DEBIT,
      status: CashCardTransactionStatus.COMPLETED,
      reservation_id: { not: null },
    };

    if (query.created_at_min) {
      cctWhere.transaction_date = {
        ...(cctWhere.transaction_date as object),
        gte: new Date(query.created_at_min),
      };
    }

    if (query.created_at_max) {
      cctWhere.transaction_date = {
        ...(cctWhere.transaction_date as object),
        lte: new Date(query.created_at_max),
      };
    }

    const bookingScopeWhere: Prisma.booking_recordWhereInput = {
      is_deleted: false,
      booking_status: 'CONVERTED',
    };

    if (isOrganizationUser(user.data_scope)) {
      bookingScopeWhere.organization_id = organization as number;
    }

    if (isBusinessUnitUser(user.data_scope)) {
      bookingScopeWhere.product_business_unit_id = { in: business_unit as number[] };
    }

    if (query.business_unit_id) {
      bookingScopeWhere.product_business_unit_id = Number(query.business_unit_id);
    }

    if (query.user_id) {
      bookingScopeWhere.user_id = Number(query.user_id);
    }

    const scopedReservations = await prisma.booking_record.findMany({
      where: bookingScopeWhere,
      select: { reservation_id: true },
      distinct: ['reservation_id'],
    });

    const scopedReservationIds = scopedReservations
      .map((record) => record.reservation_id)
      .filter((id): id is string => Boolean(id));

    if (!scopedReservationIds.length) {
      return emptyResponse;
    }

    cctWhere.reservation_id = { in: scopedReservationIds };

    if (query.search) {
      const search = query.search.trim();
      cctWhere.OR = [
        { customer_name: { contains: search } },
        { customer_email: { contains: search } },
        { cash_card: { card_number: { contains: search } } },
      ];
    }

    type SortField =
      | 'transaction_id'
      | 'reservation_id'
      | 'external_booking_id'
      | 'giftcard_number'
      | 'giftcard_balance_before'
      | 'amount_applied'
      | 'giftcard_balance'
      | 'transaction_date'
      | 'visit_date'
      | 'customer_name'
      | 'product_name'
      | 'sku'
      | 'ticket_class'
      | 'quantity'
      | 'sold_price'
      | 'discount_amount'
      | 'gross_amount'
      | 'tax_amount'
      | 'addon_amount'
      | 'net_price'
      | 'mode_of_payment'
      | 'source'
      | 'cashier_name'
      | 'business_unit'
      | 'transaction_status';

    const sortableMap: Record<SortField, Prisma.cash_card_transactionOrderByWithRelationInput> = {
      transaction_id: { transaction_id: 'asc' },
      reservation_id: { reservation_id: 'asc' },
      external_booking_id: { transaction_date: 'asc' },
      giftcard_number: { cash_card: { card_number: 'asc' } },
      giftcard_balance_before: { balance_before: 'asc' },
      amount_applied: { amount: 'asc' },
      giftcard_balance: { balance_after: 'asc' },
      transaction_date: { transaction_date: 'asc' },
      visit_date: { transaction_date: 'asc' },
      customer_name: { customer_name: 'asc' },
      product_name: { transaction_date: 'asc' },
      sku: { transaction_date: 'asc' },
      ticket_class: { transaction_date: 'asc' },
      quantity: { transaction_date: 'asc' },
      sold_price: { amount: 'asc' },
      discount_amount: { amount: 'asc' },
      gross_amount: { amount: 'asc' },
      tax_amount: { amount: 'asc' },
      addon_amount: { amount: 'asc' },
      net_price: { amount: 'asc' },
      mode_of_payment: { payment_method: 'asc' },
      source: { transaction_date: 'asc' },
      cashier_name: { processed_by: 'asc' },
      business_unit: { transaction_date: 'asc' },
      transaction_status: { status: 'asc' },
    };

    let orderBy: Prisma.cash_card_transactionOrderByWithRelationInput = {
      transaction_date: 'desc',
    };

    let postFetchSortKey: string | null = null;
    let postFetchSortDir: 'asc' | 'desc' = 'desc';

    if (query.sort) {
      const [sortKey, sortDir] = query.sort.split(':');
      const direction = sortDir?.toUpperCase() === 'ASC' ? 'asc' : 'desc';
      const bookingRecordSortKeys = new Set([
        'external_booking_id',
        'visit_date',
        'product_name',
        'sku',
        'ticket_class',
        'quantity',
        'sold_price',
        'discount_amount',
        'gross_amount',
        'tax_amount',
        'addon_amount',
        'net_price',
        'mode_of_payment',
        'source',
        'cashier_name',
        'business_unit',
      ]);

      if (sortKey && bookingRecordSortKeys.has(sortKey)) {
        postFetchSortKey = sortKey;
        postFetchSortDir = direction;
      } else if (sortKey && sortableMap[sortKey as SortField]) {
        const baseOrder = sortableMap[sortKey as SortField];
        orderBy = JSON.parse(
          JSON.stringify(baseOrder).replace(/"asc"/g, `"${direction}"`),
        );
      }
    }

    const [total, cctRecords] = await Promise.all([
      prisma.cash_card_transaction.count({ where: cctWhere }),
      prisma.cash_card_transaction.findMany({
        where: cctWhere,
        orderBy,
        ...(isAll ? {} : { skip: offset, take: limit }),
        include: {
          cash_card: {
            select: {
              card_number: true,
            },
          },
        },
      }),
    ]);

    if (cctRecords.length === 0) {
      return emptyResponse;
    }

    const reservationIds = [
      ...new Set(
        cctRecords
          .map((record) => record.reservation_id)
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    const processedByIds = [
      ...new Set(
        cctRecords
          .map((record) => record.processed_by)
          .filter((id): id is number => typeof id === 'number'),
      ),
    ];

    const [bookingRecords, reservationDebitTotals, processedByUsers] = await Promise.all([
      prisma.booking_record.findMany({
        where: {
          reservation_id: { in: reservationIds },
          is_deleted: false,
          booking_status: 'CONVERTED',
        },
        select: {
          reservation_id: true,
          transaction_id: true,
          det_status: true,
          product_name: true,
          product_sku: true,
          customer_name: true,
          customer_email: true,
          user_name: true,
          terminal_name: true,
          payment_mode_name: true,
          payment_status: true,
          payment_notes: true,
          source: true,
          tax_amount: true,
          discount_amount: true,
          addon_amount: true,
          voucher_name: true,
          voucher_type: true,
          ticket_class_name: true,
          quantity: true,
          unit_price: true,
          total_price: true,
          schedule_date: true,
          schedule_start: true,
          addon_names: true,
          product_business_unit_name: true,
        },
        orderBy: { id: 'asc' },
      }),
      prisma.cash_card_transaction.groupBy({
        by: ['reservation_id'],
        where: {
          reservation_id: { in: reservationIds },
          is_deleted: false,
          transaction_type: CashCardTransactionType.DEBIT,
          status: CashCardTransactionStatus.COMPLETED,
        },
        _sum: { amount: true },
      }),
      processedByIds.length
        ? prisma.users.findMany({
          where: { id: { in: processedByIds } },
          select: { id: true, first_name: true, last_name: true },
        })
        : Promise.resolve([]),
    ]);

    const brByReservationId = new Map<string, typeof bookingRecords[0]>();
    for (const record of bookingRecords) {
      if (record.reservation_id && !brByReservationId.has(record.reservation_id)) {
        brByReservationId.set(record.reservation_id, record);
      }
    }

    const totalGcByReservationId = new Map<string, number>(
      reservationDebitTotals
        .filter((row) => row.reservation_id)
        .map((row) => [row.reservation_id as string, Number(row._sum.amount ?? 0)]),
    );

    const processedByNameMap = new Map<number, string>(
      processedByUsers.map((userRecord) => [
        userRecord.id,
        `${userRecord.first_name ?? ''} ${userRecord.last_name ?? ''}`.trim(),
      ]),
    );

    let rows: GiftCardRedeemReportRow[] = cctRecords.map((cct) => {
      const booking = cct.reservation_id ? brByReservationId.get(cct.reservation_id) : undefined;
      const txnDate = new Date(cct.transaction_date);
      const totalGcApplied = cct.reservation_id
        ? (totalGcByReservationId.get(cct.reservation_id) ?? Number(cct.amount ?? 0))
        : Number(cct.amount ?? 0);

      const unitPrice = Number(booking?.unit_price ?? 0);
      const discountAmount = Number(booking?.discount_amount ?? 0);
      const taxAmount = Number(booking?.tax_amount ?? 0);
      const addonAmount = Number(booking?.addon_amount ?? 0);
      const grossAmount = Number((unitPrice - discountAmount).toFixed(2));
      const netBeforeGc = Number((grossAmount + taxAmount + addonAmount).toFixed(2));
      const netPrice = Math.max(0, Number((netBeforeGc - totalGcApplied).toFixed(2)));

      const cashierName = booking?.user_name
        ?? (cct.processed_by ? processedByNameMap.get(cct.processed_by) : undefined)
        ?? '—';

      return {
        reservation_id: cct.reservation_id ?? '—',
        transaction_id: cct.transaction_id ?? cct.id,
        external_booking_id: getExternalBookingId(booking?.det_status),
        giftcard_number: cct.cash_card?.card_number ?? '—',
        giftcard_balance_before: Number(cct.balance_before ?? 0),
        amount_applied: Number(cct.amount ?? 0),
        giftcard_balance: Number(cct.balance_after ?? 0),
        transaction_date: formatReportDate(txnDate),
        transaction_time: txnDate.toTimeString().slice(0, 8),
        visit_date: booking?.schedule_date
          ? formatReportDate(new Date(booking.schedule_date))
          : '',
        visit_time: booking?.schedule_start
          ? new Date(booking.schedule_start).toTimeString().slice(0, 8)
          : '',
        customer_name: cct.customer_name ?? booking?.customer_name ?? '—',
        customer_email: cct.customer_email ?? booking?.customer_email ?? '—',
        product_name: booking?.product_name ?? '—',
        sku: booking?.product_sku ?? '—',
        ticket_class: booking?.ticket_class_name ?? '—',
        addons: formatAddons(booking?.addon_names),
        business_unit: booking?.product_business_unit_name ?? '—',
        quantity: Number(booking?.quantity ?? 0),
        sold_price: unitPrice,
        discount_name: booking?.voucher_name ?? '—',
        discount_type: booking?.voucher_type ?? '—',
        discount_amount: discountAmount,
        gross_amount: grossAmount,
        tax_amount: taxAmount,
        addon_amount: addonAmount,
        net_price: netPrice,
        mode_of_payment: booking?.payment_mode_name ?? cct.payment_method ?? '—',
        source: booking?.source ?? 'DIRECT',
        terminal_name: booking?.terminal_name ?? '—',
        cashier_name: cashierName,
        payment_notes: cct.notes ?? booking?.payment_notes ?? '—',
        transaction_status: String(booking?.payment_status ?? cct.status ?? 'UNKNOWN'),
      };
    });

    if (query.search) {
      const search = query.search.trim().toLowerCase();
      rows = rows.filter((row) => (
        row.customer_name.toLowerCase().includes(search)
        || row.customer_email.toLowerCase().includes(search)
        || row.product_name.toLowerCase().includes(search)
        || row.sku.toLowerCase().includes(search)
        || row.giftcard_number.toLowerCase().includes(search)
      ));
    }

    if (postFetchSortKey) {
      const key = postFetchSortKey as keyof GiftCardRedeemReportRow;
      rows = rows.sort((a, b) => {
        const valA = a[key];
        const valB = b[key];

        if (valA == null && valB == null) return 0;
        if (valA == null) return postFetchSortDir === 'asc' ? -1 : 1;
        if (valB == null) return postFetchSortDir === 'asc' ? 1 : -1;

        if (typeof valA === 'number' && typeof valB === 'number') {
          return postFetchSortDir === 'asc' ? valA - valB : valB - valA;
        }

        return postFetchSortDir === 'asc'
          ? String(valA).localeCompare(String(valB))
          : String(valB).localeCompare(String(valA));
      });
    }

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
