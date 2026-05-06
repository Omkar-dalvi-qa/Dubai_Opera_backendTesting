import { prisma } from '@/config/prisma';
import { GiftCardRedeemReportQuery, GiftCardRedeemReportRow } from './giftcard-redeem-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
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
          { product_sku:    { contains: s, mode: 'insensitive' } },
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

    /* ---------------- STEP 0: RESERVATIONS WITH GIFT CARD APPLIED ---------------- */
    const giftCardReservations = await prisma.reservation.findMany({
      where: {
        gift_card_applied: true,
        is_deleted:        false,
      },
      select: { id: true },
    });

    const giftCardReservationIds = giftCardReservations.map(r => r.id);

    /* ---------------- FILTER OPTIONS (always needed for UI) ---------------- */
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
      { key: 'transaction_id',          title: 'Transaction ID',   sortable: true  },
      { key: 'reservation_id',          title: 'Reservation ID',   sortable: true  },
      { key: 'giftcard_number',         title: 'Card Number',      sortable: true  },
      { key: 'giftcard_balance_before', title: 'Balance Before',   sortable: true  },
      { key: 'amount_applied',          title: 'Amount Applied',   sortable: true  },
      { key: 'giftcard_balance',        title: 'Balance After',    sortable: true  },
      { key: 'transaction_date',        title: 'Transaction Date', sortable: true  },
      { key: 'transaction_time',        title: 'Transaction Time', sortable: false },
      { key: 'visit_date',              title: 'Visit Date',       sortable: true  },
      { key: 'visit_time',              title: 'Visit Time',       sortable: false },
      { key: 'customer_name',           title: 'Customer Name',    sortable: true  },
      { key: 'customer_email',          title: 'Customer Email',   sortable: false },
      { key: 'product_name',            title: 'Product Name',     sortable: true  },
      { key: 'sku',                     title: 'SKU',              sortable: true  },
      { key: 'ticket_class',            title: 'Ticket Class',     sortable: true  },
      { key: 'addons',                  title: 'AddOns',           sortable: false },
      { key: 'quantity',                title: 'Quantity',         sortable: true  },
      { key: 'sold_price',              title: 'Sold Price',       sortable: true  },
      { key: 'discount_name',           title: 'Discount Name',    sortable: false },
      { key: 'discount_type',           title: 'Discount Type',    sortable: false },
      { key: 'discount_amount',         title: 'Discount Amount',  sortable: true  },
      { key: 'gross_amount',            title: 'Gross Amount',     sortable: true  },
      { key: 'tax_amount',              title: 'Tax Amount',       sortable: true  },
      { key: 'addon_amount',            title: 'Addon Amount',     sortable: true  },
      { key: 'net_price',               title: 'Net Amount',       sortable: true  },
      { key: 'mode_of_payment',         title: 'Payment Mode',     sortable: true  },
      { key: 'source',                  title: 'Source',           sortable: true  },
      { key: 'terminal_name',           title: 'Terminal',         sortable: false },
      { key: 'cashier_name',            title: 'Cashier',          sortable: true  },
      { key: 'business_unit',           title: 'Business Unit',    sortable: true  },
      { key: 'location',                title: 'Location',         sortable: true  },
      { key: 'sub_location',            title: 'Sub-Location',     sortable: true  },
      { key: 'transaction_status',      title: 'Status',           sortable: true  },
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
      rows: {
        pageHeader: buildPageHeader(),
        tableHeader,
        data: [],
      },
      total: 0,
    };

    // early return if no reservations with gift card found
    if (giftCardReservationIds.length === 0) return emptyResponse;

    /* ---------------- BUILD WHERE ---------------- */
    const bookingWhere: any = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere).length ? [queryWhere] : [])),
        ...additionalConditions,
        ...searchConditions,
        ...buConditions,
        { is_deleted:     false                          },
        { booking_status: 'CONVERTED'                    },
        { reservation_id: { in: giftCardReservationIds } },
      ],
    };

    /* ---------------- STEP 1: FETCH BOOKING RECORDS ---------------- */
    const bookingRecords = await prisma.booking_record.findMany({
      where: bookingWhere,
      select: {
        id:                         true,
        reservation_id:             true,
        transaction_id:             true,
        product_name:               true,
        product_sku:                true,
        customer_name:              true,
        customer_email:             true,
        user_name:                  true,
        terminal_name:              true,
        payment_mode_name:          true,
        payment_date:               true,
        payment_status:             true,
        payment_notes:              true,
        source:                     true,
        tax_amount:                 true,
        discount_amount:            true,
        addon_amount:               true,
        voucher_name:               true,
        voucher_type:               true,
        ticket_class_name:          true,
        quantity:                   true,
        unit_price:                 true,
        total_price:                true,
        schedule_date:              true,
        schedule_start:             true,
        addon_names:                true,
        product_business_unit_name: true,
        product_location_name:      true,
        product_sub_location_name:  true,
      },
      orderBy: { payment_date: 'desc' },
    });

    if (bookingRecords.length === 0) return emptyResponse;

    /* ---------------- STEP 2: FETCH CASH CARD TRANSACTIONS (DEBIT) ---------------- */
    const reservationIds = [
      ...new Set(
        bookingRecords
          .map(r => r.reservation_id)
          .filter((id): id is number => id !== null),
      ),
    ];

    const cashCardTxns = reservationIds.length
      ? await prisma.cash_card_transaction.findMany({
          where: {
            reservation_id:   { in: reservationIds },
            transaction_type: 'DEBIT',
            is_deleted:       false,
          },
          select: {
            reservation_id: true,
            amount:         true,
            balance_before: true,
            balance_after:  true,
            cash_card: {
              select: {
                card_number: true,
                card_type:   true,
                balance:     true,
              },
            },
          },
        })
      : [];

    // group by reservation_id → deduplicated (one entry per unique card_number per reservation)
    const cashCardMap = new Map<
      number,
      Array<{
        amount:         any;
        balance_before: any;
        balance_after:  any;
        cash_card: { card_number: string | null; card_type: string; balance: any };
      }>
    >();

    for (const t of cashCardTxns) {
      if (t.reservation_id === null) continue;

      if (!cashCardMap.has(t.reservation_id)) cashCardMap.set(t.reservation_id, []);

      const existing = cashCardMap.get(t.reservation_id)!;

      // ✅ deduplicate: skip if same card_number already added for this reservation
      const alreadyAdded = existing.some(
        e => e.cash_card.card_number === t.cash_card.card_number,
      );
      if (!alreadyAdded) existing.push(t);
    }

    /* ---------------- TRANSFORM TO ROWS ---------------- */
    // track reservations whose gift card rows have already been emitted
    const emittedReservations = new Set<number>();

    const rows: GiftCardRedeemReportRow[] = bookingRecords
      .filter(record => record.payment_date)
      .flatMap(record => {
        const txnDate    = record.payment_date!;
        const addonNames = record.addon_names?.length ? record.addon_names.join(', ') : '-';

        const amount         = Number(record.unit_price      ?? 0);
        const taxAmount      = Number(record.tax_amount      ?? 0);
        const discountAmount = Number(record.discount_amount ?? 0);
        const addonAmount    = Number(record.addon_amount    ?? 0);
        const grossAmount    = Number((amount - discountAmount).toFixed(2));
        const netPrice       = Number((grossAmount + taxAmount + addonAmount).toFixed(2));

        const baseRow = {
          reservation_id:     record.reservation_id,
          transaction_date:   txnDate.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
          transaction_time:   txnDate.toTimeString().slice(0, 8),
          visit_date:         record.schedule_date?.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
          visit_time:         record.schedule_start?.toTimeString().slice(0, 8),
          customer_name:      record.customer_name              ?? '—',
          customer_email:     record.customer_email             ?? '—',
          product_name:       record.product_name               ?? '—',
          sku:                record.product_sku                ?? '—',
          ticket_class:       record.ticket_class_name          ?? '—',
          addons:             addonNames,
          business_unit:      record.product_business_unit_name ?? '—',
          location:           record.product_location_name      ?? '—',
          sub_location:       record.product_sub_location_name  ?? '—',
          quantity:           record.quantity,
          sold_price:         amount,
          discount_name:      record.voucher_name               ?? '—',
          discount_type:      record.voucher_type               ?? '—',
          discount_amount:    discountAmount,
          gross_amount:       grossAmount,
          tax_amount:         taxAmount,
          addon_amount:       addonAmount,
          net_price:          netPrice,
          mode_of_payment:    record.payment_mode_name          ?? '—',
          source:             record.source                     ?? 'DIRECT',
          terminal_name:      record.terminal_name              ?? '—',
          cashier_name:       record.user_name                  ?? '—',
          payment_notes:      record.payment_notes              ?? '—',
          transaction_status: record.payment_status             ?? 'UNKNOWN',
        };

        const resId = record.reservation_id;

        // skip entirely if this reservation was already processed
        const isFirstForReservation = resId != null && !emittedReservations.has(resId);
        if (resId != null) emittedReservations.add(resId);

        // completely skip subsequent booking records of the same reservation
        if (!isFirstForReservation) return [];

        const cashCardTxnsForRes = cashCardMap.get(resId!) ?? [];

        if (cashCardTxnsForRes.length === 0) {
          return [{
            transaction_id:          record.transaction_id ?? record.id,
            giftcard_name:           '—',
            giftcard_number:         '—',
            giftcard_balance:        0,
            giftcard_balance_before: 0,
            amount_applied:          0,
            ...baseRow,
          }];
        }

        return cashCardTxnsForRes.map(ct => ({
          transaction_id:          record.transaction_id ?? record.id,
          giftcard_name:           record.product_name      ?? '—',
          giftcard_number:         ct.cash_card.card_number ?? '—',
          giftcard_balance:        Number(ct.balance_after  ?? ct.cash_card.balance ?? 0),
          giftcard_balance_before: Number(ct.balance_before ?? 0),
          amount_applied:          Number(ct.amount         ?? 0),
          ...baseRow,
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

    /* ---------------- RESPONSE ---------------- */
    return {
      rows: {
        pageHeader: buildPageHeader(),
        tableHeader,
        data: paginatedRows,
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
      'Gift Card Name',      // C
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
      'Location',            // AF
      'Sub-Location',        // AG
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
        row.giftcard_name,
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
        row.location,
        row.sub_location,
        row.transaction_status,
      ]);
    }

    /* ---------------- SET COLUMN WIDTHS ---------------- */
    sheet.columns = [
      { width: 16 }, // Transaction ID
      { width: 16 }, // Reservation ID
      { width: 24 }, // Gift Card Name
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
      { width: 18 }, // Location
      { width: 20 }, // Sub-Location
      { width: 16 }, // Status
    ];

    /* ---------------- COMMIT AND FINALIZE ---------------- */
    await workbook.commit();
  }
}
