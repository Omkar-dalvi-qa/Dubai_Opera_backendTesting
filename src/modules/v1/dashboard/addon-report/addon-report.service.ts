import { prisma } from '@/config/prisma';
import { OfferBookingStatus, Prisma } from '@prisma/client';
import { AddonReportQuery, AddonReportRow, AddonReportDbRow } from './addon-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';

function formatReportDate(date: Date): string {
  return date.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '';
}

function normalizeReportDateRange(
  min?: string,
  max?: string,
): { gte?: Date; lte?: Date } {
  const range: { gte?: Date; lte?: Date } = {};

  if (min != null && String(min).trim() !== '') {
    const d = new Date(min);
    if (!Number.isNaN(d.getTime())) {
      d.setUTCHours(0, 0, 0, 0);
      range.gte = d;
    }
  }

  if (max != null && String(max).trim() !== '') {
    const d = new Date(max);
    if (!Number.isNaN(d.getTime())) {
      d.setUTCHours(23, 59, 59, 999);
      range.lte = d;
    }
  }

  return range;
}

function formatAddonRedeemStatus(quantity: number, redeemedQuantity: number): string | number {
  const qty = Number(quantity ?? 0);
  const redeemed = Number(redeemedQuantity ?? 0);

  if (redeemed <= 0) {
    return 'Available';
  }

  if (redeemed === qty) {
    return 'Used';
  }

  return redeemed;
}

export class AddonReportService {
  private getAddonReportSelect(
    paidTransactionFilter: Prisma.transaction_masterWhereInput,
  ): Prisma.reservation_item_addonsSelect {
    return {
      id: true,
      addon_barcode: true,
      quantity: true,
      total_price: true,
      redeemed_quantity: true,
      addon: {
        select: {
          name: true,
        },
      },
      product: {
        select: {
          name: true,
          sku: true,
          business_unit: {
            select: { name: true },
          },
          location: {
            select: { name: true },
          },
          sub_location: {
            select: { name: true },
          },
        },
      },
      reservation_item: {
        select: {
          quantity: true,
          unit_price: true,
          tax_amount: true,
          product_id: true,
          date: true,
          start_time: true,
          ticket_class: {
            select: { name: true },
          },
          schedule: {
            select: {
              start_datetime: true,
              product_time_slot: {
                select: {
                  time_slot_range: {
                    select: { start_time: true },
                  },
                },
              },
              eventConfigs: {
                where: { is_deleted: false, is_active: true },
                take: 1,
                select: { start_datetime: true },
              },
            },
          },
        },
      },
      reservation: {
        select: {
          order_number: true,
          customer_name: true,
          email: true,
          source: true,
          user: {
            select: {
              first_name: true,
              last_name: true,
            },
          },
          terminal: {
            select: { name: true },
          },
          offers_logs: {
            where: {
              is_deleted: false,
              booking_status: {
                in: [OfferBookingStatus.APPLIED, OfferBookingStatus.COMPLETED],
              },
            },
            orderBy: { created_at: 'desc' },
            select: {
              offer_name: true,
              value_type: true,
              discount_amount: true,
              product_id: true,
            },
          },
          transactions: {
            where: paidTransactionFilter,
            orderBy: { payment_date: 'desc' },
            take: 1,
            select: {
              payment_date: true,
              payment_status: true,
              payment_notes: true,
              payment_mode: {
                select: { name: true },
              },
              user: {
                select: {
                  first_name: true,
                  last_name: true,
                },
              },
              terminal: {
                select: { name: true },
              },
            },
          },
        },
      },
    };
  }

  private readonly transactionSortKeys = new Set(['transaction_date', 'payment_mode', 'status']);

  private async fetchAddonReportRows(
    where: Prisma.reservation_item_addonsWhereInput,
    paidTransactionFilter: Prisma.transaction_masterWhereInput,
    sortKey: string | undefined,
    sortOrder: 'asc' | 'desc',
    addonOrderBy: Prisma.reservation_item_addonsOrderByWithRelationInput[],
    skip?: number,
    take?: number,
  ): Promise<AddonReportDbRow[]> {
    const effectiveSortKey = sortKey || 'transaction_date';

    if (!this.transactionSortKeys.has(effectiveSortKey)) {
      return prisma.reservation_item_addons.findMany({
        where,
        select: this.getAddonReportSelect(paidTransactionFilter),
        orderBy: addonOrderBy,
        ...(skip !== undefined && take !== undefined ? { skip, take } : {}),
      }) as unknown as Promise<AddonReportDbRow[]>;
    }

    const matchingIds = await prisma.reservation_item_addons.findMany({
      where,
      select: { id: true },
    });

    if (!matchingIds.length) {
      return [];
    }

    const idList = matchingIds.map((row) => row.id);
    const orderColumn =
      effectiveSortKey === 'payment_mode'
        ? 'pm.name'
        : effectiveSortKey === 'status'
          ? 'latest_tm.payment_status'
          : 'latest_tm.payment_date';
    const orderDirection = sortOrder === 'asc' ? 'ASC' : 'DESC';
    const paginationSql =
      skip !== undefined && take !== undefined
        ? Prisma.sql`LIMIT ${take} OFFSET ${skip}`
        : Prisma.empty;

    const orderedIds = await prisma.$queryRaw<{ id: number }[]>(Prisma.sql`
      SELECT ria.id
      FROM reservation_item_addons ria
      INNER JOIN reservation r ON r.id = ria.reservation_id
      INNER JOIN (
        SELECT tm.reservation_id, tm.payment_date, tm.payment_status, tm.payment_mode_id
        FROM transaction_master tm
        INNER JOIN (
          SELECT reservation_id, MAX(payment_date) AS max_payment_date
          FROM transaction_master
          WHERE is_deleted = 0 AND payment_status = 'PAID'
          GROUP BY reservation_id
        ) grouped ON grouped.reservation_id = tm.reservation_id
          AND grouped.max_payment_date = tm.payment_date
        WHERE tm.is_deleted = 0 AND tm.payment_status = 'PAID'
      ) latest_tm ON latest_tm.reservation_id = r.id
      LEFT JOIN payment_mode pm ON pm.id = latest_tm.payment_mode_id
      WHERE ria.id IN (${Prisma.join(idList)})
      ORDER BY ${Prisma.raw(orderColumn)} ${Prisma.raw(orderDirection)}, ria.id DESC
      ${paginationSql}
    `);

    if (!orderedIds.length) {
      return [];
    }

    const ids = orderedIds.map((row) => row.id);
    const rows = await prisma.reservation_item_addons.findMany({
      where: { id: { in: ids } },
      select: this.getAddonReportSelect(paidTransactionFilter),
    });
    const rowById = new Map(rows.map((row) => [row.id, row]));

    return ids
      .map((id) => rowById.get(id))
      .filter((row): row is NonNullable<typeof row> => row != null) as unknown as AddonReportDbRow[];
  }

  async getAddonReport(
    query: AddonReportQuery,
    user: AuthenticatedRequest['user'],
    options?: { posOnly?: boolean },
  ) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('No organization is assigned to the user');
    }

    const { where: queryWhere } = buildPrismaQuery({
      query,
      searchFields: [
        { model: 'reservation', field: 'order_number' },
        { model: 'product', field: 'name' },
        { model: 'product', field: 'sku' },
        { model: 'reservation', field: 'customer_name' },
        { model: 'reservation', field: 'email' },
      ],
      filterFields: [
        { key: 'business_unit_id', model: 'product', field: 'business_unit_id', type: 'number' },
        { key: 'user_id', model: 'reservation', field: 'user_id', type: 'number' },
      ],
      modelWhereType: prisma.reservation_item_addons,
    });

    const paymentDateFilter = normalizeReportDateRange(
      query.created_at_min,
      query.created_at_max,
    );

    const paidTransactionFilter: Prisma.transaction_masterWhereInput = {
      is_deleted: false,
      payment_status: 'PAID',
      ...(paymentDateFilter.gte || paymentDateFilter.lte
        ? { payment_date: paymentDateFilter }
        : {}),
    };

    const additionalConditions: any[] = [
      { is_deleted: false },
      {
        reservation: {
          status: 'CONVERTED',
          is_deleted: false,
          transactions: {
            some: paidTransactionFilter,
          },
        },
      },
    ];

    if (isBusinessUnitUser(user.data_scope)) {
      additionalConditions.push({ product: { business_unit_id: { in: business_unit } } });
    }

    if (isOrganizationUser(user.data_scope)) {
      additionalConditions.push({ product: { organization_id: organization } });
    }

    if (options?.posOnly) {
      additionalConditions.push({
        reservation: {
          user_id: user.id,
          terminal_id: user.terminal_id,
          sale_channel: { code: 'POS' },
        },
      });
    }
  
    const where: any = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere).length ? [queryWhere] : [])),
        ...additionalConditions,
      ],
    };
  
    /* ---------------- DYNAMIC DB SORTING FOR ADDON QUERY ---------------- */
    const [sortKeyRaw, sortOrderRaw] =
      typeof query.sort === 'string' ? query.sort.split(':') : [];
  
    const sortOrder: 'asc' | 'desc' = sortOrderRaw === 'asc' ? 'asc' : 'desc';
  
    const addonOrderByMap: Record<string, Prisma.reservation_item_addonsOrderByWithRelationInput[]> = {
      order_number: [{ reservation: { order_number: sortOrder } }],
      addon_name: [{ addon: { name: sortOrder } }],
      addon_barcode: [{ addon_barcode: sortOrder }],
      addon_quantity: [{ quantity: sortOrder }],
      addon_amount: [{ total_price: sortOrder }],
      customer_name: [{ reservation: { customer_name: sortOrder } }],
      customer_email: [{ reservation: { email: sortOrder } }],
      product_name: [{ product: { name: sortOrder } }],
      sku: [{ product: { sku: sortOrder } }],
      visit_date: [{ reservation_item: { schedule: { start_datetime: sortOrder } } }],
      ticket_class: [{ reservation_item: { ticket_class: { name: sortOrder } } }],
      quantity: [{ reservation_item: { quantity: sortOrder } }],
      sold_price: [{ reservation_item: { unit_price: sortOrder } }],
      sub_total: [{ reservation_item: { unit_price: sortOrder } }],
      tax_amount: [{ reservation_item: { tax_amount: sortOrder } }],
      discount_amount: [{ reservation: { discount_amount: sortOrder } }],
      gross_amount: [{ reservation_item: { unit_price: sortOrder } }],
      net_amount: [{ total_price: sortOrder }],
      terminal_name: [{ reservation: { terminal: { name: sortOrder } } }],
      business_unit: [{ product: { business_unit: { name: sortOrder } } }],
      location: [{ product: { location: { name: sortOrder } } }],
      sub_location: [{ product: { sub_location: { name: sortOrder } } }],
      cashier_name: [{ reservation: { user: { first_name: sortOrder } } }],
      status_reason: [{ redeemed_quantity: sortOrder }],
    };

    const addonOrderBy =
      sortKeyRaw && addonOrderByMap[sortKeyRaw]
        ? [...addonOrderByMap[sortKeyRaw], { id: 'desc' as const }]
        : [{ id: 'desc' as const }];

    const isAll = String(query.is_all).toLowerCase() === 'true';
    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const offset = (page - 1) * limit;

    const [total, addonRows] = await Promise.all([
      prisma.reservation_item_addons.count({ where }),
      this.fetchAddonReportRows(
        where,
        paidTransactionFilter,
        sortKeyRaw,
        sortOrder,
        addonOrderBy,
        isAll ? undefined : offset,
        isAll ? undefined : limit,
      ),
    ]);

    const rows: AddonReportRow[] = addonRows.map((addon) => {
      const transaction = addon.reservation.transactions[0];
      const txnDate = transaction?.payment_date ?? new Date();
      const itemProductId = addon.reservation_item.product_id;
      const appliedOffer =
        addon.reservation.offers_logs.find(
          (offer) => !offer.product_id || offer.product_id === itemProductId,
        ) ?? addon.reservation.offers_logs[0];

      const unitPrice = Number(addon.reservation_item.unit_price ?? 0);
      const taxAmount = Number(addon.reservation_item.tax_amount ?? 0);
      const discountAmount = Number(appliedOffer?.discount_amount ?? 0);
      const soldPrice = Number((unitPrice + taxAmount).toFixed(2));
      const grossAmount = Number((unitPrice + taxAmount - discountAmount).toFixed(2));
      const addonAmount = Number(addon.total_price ?? 0);

      const eventConfig = addon.reservation_item.schedule?.eventConfigs?.[0];
      const scheduleDate =
        addon.reservation_item.date ??
        eventConfig?.start_datetime ??
        addon.reservation_item.schedule?.start_datetime ??
        null;
      const scheduleStart =
        addon.reservation_item.start_time ??
        addon.reservation_item.schedule?.product_time_slot?.time_slot_range?.start_time ??
        addon.reservation_item.schedule?.start_datetime ??
        null;

      const transactionCashier = transaction?.user
        ? `${transaction.user.first_name ?? ''} ${transaction.user.last_name ?? ''}`.trim()
        : '';
      const reservationCashier = addon.reservation.user
        ? `${addon.reservation.user.first_name ?? ''} ${addon.reservation.user.last_name ?? ''}`.trim()
        : '';
      const cashierName = transactionCashier || reservationCashier;

      return {
        order_number: addon.reservation.order_number ?? '—',
        addon_barcode: addon.addon_barcode ?? '—',
        addon_name: addon.addon.name ?? '—',
        addon_quantity: addon.quantity ?? 1,
        status_reason: formatAddonRedeemStatus(addon.quantity ?? 0, addon.redeemed_quantity ?? 0),
        addon_amount: addonAmount,
        transaction_date: formatReportDate(txnDate),
        transaction_time: txnDate.toTimeString().slice(0, 8),
        visit_date: scheduleDate ? formatReportDate(scheduleDate) : '—',
        visit_time: scheduleStart ? scheduleStart.toTimeString().slice(0, 8) : '—',
        customer_name: addon.reservation.customer_name ?? '—',
        customer_email: addon.reservation.email ?? '—',
        product_name: addon.product.name ?? '—',
        sku: addon.product.sku ?? '—',
        ticket_class: addon.reservation_item.ticket_class?.name ?? '—',
        business_unit: addon.product.business_unit?.name ?? '—',
        location: addon.product.location?.name ?? '—',
        sub_location: addon.product.sub_location?.name ?? '—',
        quantity: addon.reservation_item.quantity ?? 1,
        sold_price: soldPrice,
        discount_name: appliedOffer?.offer_name ?? '—',
        discount_type: appliedOffer?.value_type ?? '—',
        discount_amount: discountAmount,
        gross_amount: grossAmount,
        tax_amount: taxAmount,
        net_price: Number((grossAmount + addonAmount).toFixed(2)),
        mode_of_payment: transaction?.payment_mode?.name ?? '—',
        source: addon.reservation.source ?? 'DIRECT',
        terminal_name: transaction?.terminal?.name ?? addon.reservation.terminal?.name ?? '—',
        cashier_name: cashierName || '—',
        payment_notes: transaction?.payment_notes ?? '—',
        transaction_status: transaction?.payment_status ?? 'UNKNOWN',
      };
    });

    /* ---------------- FILTER OPTIONS ---------------- */
    const [businessUnits, posUsers] = await Promise.all([
      prisma.business_unit.findMany({
        where: { organization_id: organization, is_deleted: false, is_active: true },
        select: { id: true, name: true },
      }),
      prisma.users.findMany({
        where: { organization_id: organization, is_deleted: false, is_active: true, is_pos_user: true },
        select: { id: true, first_name: true, last_name: true },
      }),
    ]);
  
    /* ---------------- TABLE HEADERS ---------------- */
    const tableHeader = [
      { key: 'order_number', title: 'Order Number', sortable: true },
      { key: 'addon_barcode', title: 'Addon Barcode', sortable: true },
      { key: 'addon_name', title: 'Addon Name', sortable: true },
      { key: 'addon_quantity', title: 'Addon Quantity', sortable: true },
      { key: 'addon_amount', title: 'Addon Amount', sortable: true },
      { key: 'transaction_date', title: 'Transaction Date', sortable: false },
      { key: 'transaction_time', title: 'Transaction Time', sortable: false },
      { key: 'visit_date', title: 'Visit Date', sortable: false },
      { key: 'visit_time', title: 'Visit Time', sortable: false },
      { key: 'customer_name', title: 'Customer Name', sortable: true },
      { key: 'customer_email', title: 'Customer Email', sortable: true },
      { key: 'product_name', title: 'Product Name', sortable: true },
      { key: 'sku', title: 'SKU', sortable: true },
      { key: 'ticket_class', title: 'Ticket Class', sortable: false },
      { key: 'quantity', title: 'Quantity', sortable: false },
      { key: 'sold_price', title: 'Sold Price', sortable: false },
      { key: 'discount_name', title: 'Discount Name', sortable: false },
      { key: 'discount_type', title: 'Discount Type', sortable: false },
      { key: 'discount_amount', title: 'Discount Amount', sortable: false },
      { key: 'gross_amount', title: 'Gross Amount', sortable: false },
      { key: 'tax_amount', title: 'Tax Amount', sortable: false },
      { key: 'net_price', title: 'Net Amount', sortable: false },
      { key: 'mode_of_payment', title: 'Payment Mode', sortable: false },
      { key: 'status_reason', title: 'Status Reason', sortable: true, type: 'badge', width: 120 },
      { key: 'source', title: 'Source', sortable: false },
      { key: 'terminal_name', title: 'Terminal', sortable: false },
      { key: 'cashier_name', title: 'Cashier', sortable: false },
      { key: 'business_unit', title: 'Business Unit', sortable: true },
      { key: 'location', title: 'Location', sortable: true },
      { key: 'sub_location', title: 'Sub-Location', sortable: true },
      { key: 'payment_notes', title: 'Payment Notes', sortable: false },
      { key: 'transaction_status', title: 'Status', sortable: false },
    ];
  
    return {
      rows: {
        pageHeader: {
          title: options?.posOnly ? 'Addons Transactions Report' : 'Addon Report',
          key: options?.posOnly ? 'pos-addon-transactions' : 'addon-report',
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
              options: businessUnits.map((bu) => ({ label: bu.name, value: bu.id })),
            },
            {
              key: 'user_id',
              label: 'Cashier',
              type: 'select',
              options: posUsers.map((u) => ({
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

  async generateAddonReportExcel(
    stream: any,
    rows: AddonReportRow[],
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

    const sheet = workbook.addWorksheet('Addon Report');

    let currentRow = 1;

    /* ---------------- TITLE ---------------- */
    sheet.mergeCells(`A${currentRow}:AF${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = options?.title ?? 'Addon Report';
    sheet.getCell(`A${currentRow}`).font = { size: 16, bold: true };
    currentRow += 2;

    /* ---------------- FILTERS ---------------- */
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

    /* ---------------- HEADERS ---------------- */
    const headers = [
      'Order Number',      // A
      'Addon Barcode',     // B
      'Addon Name',        // C
      'Addon Quantity',    // D
      'Addon Amount',      // E
      'Transaction Date',  // F
      'Transaction Time',  // G
      'Visit Date',        // H
      'Visit Time',        // I
      'Customer Name',     // J
      'Customer Email',    // K
      'Product Name',      // L
      'SKU',               // M
      'Ticket Class',      // N
      'Quantity',          // O
      'Sold Price',        // P
      'Discount Name',     // Q
      'Discount Type',     // R
      'Discount Amount',   // S
      'Gross Amount',      // T
      'Tax Amount',        // U
      'Net Amount',        // V
      'Payment Mode',      // W
      'Status Reason',     // X
      'Source',            // Y
      'Terminal',          // Z
      'Cashier',           // AA
      'Business Unit',     // AB
      'Location',          // AC
      'Sub-Location',      // AD
      'Payment Notes',     // AE
      'Status',            // AF
    ];

    sheet.addRow(headers);

    const headerRow = sheet.lastRow!;
    headerRow.font = { bold: true };

    headerRow.eachCell((cell: any) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFEB3B' },
      };
      cell.alignment = { vertical: 'middle' };
    });

    /* ---------------- DATA ROWS ---------------- */
    for (const row of rows) {
      sheet.addRow([
        row.order_number,
        row.addon_barcode,
        row.addon_name,
        row.addon_quantity,
        row.addon_amount,
        row.transaction_date,
        row.transaction_time,
        row.visit_date  ?? '-',
        row.visit_time  ?? '-',
        row.customer_name,
        row.customer_email,
        row.product_name,
        row.sku,
        row.ticket_class,
        row.quantity,
        row.sold_price,
        row.discount_name,
        row.discount_type,
        row.discount_amount,
        row.gross_amount,
        row.tax_amount,
        row.net_price,
        row.mode_of_payment,
        row.status_reason,
        row.source,
        row.terminal_name,
        row.cashier_name,
        row.business_unit,
        row.location,
        row.sub_location,
        row.payment_notes,
        row.transaction_status,
      ]);
    }

    /* ---------------- SET COLUMN WIDTHS ---------------- */
    sheet.columns = [
      { width: 16 },  // A  Order Number
      { width: 38 },  // B  Addon Barcode
      { width: 24 },  // C  Addon Name
      { width: 14 },  // D  Addon Quantity
      { width: 14 },  // E  Addon Amount
      { width: 16 },  // F  Transaction Date
      { width: 14 },  // G  Transaction Time
      { width: 14 },  // H  Visit Date
      { width: 14 },  // I  Visit Time
      { width: 22 },  // J  Customer Name
      { width: 28 },  // K  Customer Email
      { width: 26 },  // L  Product Name
      { width: 16 },  // M  SKU
      { width: 16 },  // N  Ticket Class
      { width: 12 },  // O  Quantity
      { width: 14 },  // P  Sold Price
      { width: 20 },  // Q  Discount Name
      { width: 16 },  // R  Discount Type
      { width: 16 },  // S  Discount Amount
      { width: 16 },  // T  Gross Amount
      { width: 14 },  // U  Tax Amount
      { width: 16 },  // V  Net Amount
      { width: 16 },  // W  Payment Mode
      { width: 14 },  // X  Status Reason
      { width: 14 },  // Y  Source
      { width: 18 },  // Z  Terminal
      { width: 18 },  // AA Cashier
      { width: 20 },  // AB Business Unit
      { width: 18 },  // AC Location
      { width: 20 },  // AD Sub-Location
      { width: 24 },  // AE Payment Notes
      { width: 16 },  // AF Status
    ];

    /* ---------------- COMMIT AND FINALIZE ---------------- */
    await workbook.commit();
  }
}
