import { prisma } from '@/config/prisma';
import { AddonReportQuery, AddonReportRow } from './addon-report.types';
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

export class AddonReportService {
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

    const additionalConditions: any[] = [
      { is_deleted: false },
      {
        reservation: {
          status: 'CONVERTED',
          is_deleted: false,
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
  
    if (query.created_at_min || query.created_at_max) {
      const paymentDateFilter = normalizeReportDateRange(
        query.created_at_min,
        query.created_at_max,
      );

      if (paymentDateFilter.gte || paymentDateFilter.lte) {
        additionalConditions.push({
          reservation: {
            transactions: {
              some: {
                is_deleted: false,
                payment_date: paymentDateFilter,
              },
            },
          },
        });
      }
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
  
    const addonOrderByMap: Record<string, any[]> = {
      order_number: [{ reservation: { order_number: sortOrder } }],
      addon_name: [{ addon: { name: sortOrder } }],
      addon_quantity: [{ quantity: sortOrder }],
      addon_amount: [{ total_price: sortOrder }],
      customer_name: [{ reservation: { customer_name: sortOrder } }],
      customer_email: [{ reservation: { email: sortOrder } }],
      product_name: [{ product: { name: sortOrder } }],
      sku: [{ product: { sku: sortOrder } }],
      business_unit: [{ product: { business_unit: { name: sortOrder } } }],
      location: [{ product: { location: { name: sortOrder } } }],
      sub_location: [{ product: { sub_location: { name: sortOrder } } }],
      redeem_quantity: [{ redeemed_quantity: sortOrder }],
    };
  
    const addonOrderBy =
      sortKeyRaw && addonOrderByMap[sortKeyRaw]
        ? [
            ...addonOrderByMap[sortKeyRaw],
            { id: 'desc' as const },
          ]
        : [{ id: 'desc' as const }];
  
    const addonRows = await prisma.reservation_item_addons.findMany({
      where,
      select: {
        id: true,
        quantity: true,
        total_price: true,
        reservation_item_id: true,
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
            ticket_class: {
              select: { name: true },
            },
            schedule: {
              select: { start_datetime: true },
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
          },
        },
      },
      orderBy: addonOrderBy,
    });
  
    const reservationItemIds = [...new Set(addonRows.map((row) => row.reservation_item_id))];
  
    /* ---------------- BOOKING RECORD SORTING BY PAYMENT DATE AT DB LEVEL ---------------- */
    const bookingRecords = reservationItemIds.length
      ? await prisma.booking_record.findMany({
          where: {
            reservation_item_id: { in: reservationItemIds },
            is_deleted: false,
            booking_status: 'CONVERTED',
          },
          select: {
            reservation_item_id: true,
            payment_date: true,
            payment_status: true,
            payment_mode_name: true,
            user_name: true,
            terminal_name: true,
            source: true,
            customer_name: true,
            customer_email: true,
            product_name: true,
            product_sku: true,
            ticket_class_name: true,
            quantity: true,
            unit_price: true,
            tax_amount: true,
            discount_amount: true,
            voucher_name: true,
            voucher_type: true,
            schedule_date: true,
            schedule_start: true,
            product_business_unit_name: true,
            product_location_name: true,
            product_sub_location_name: true,
            payment_notes: true,
          },
          orderBy: [
            { payment_date: 'desc' },
            { reservation_item_id: 'desc' },
          ],
        })
      : [];
  
    const bookingByItemId = new Map(
      bookingRecords.map((record) => [record.reservation_item_id, record]),
    );
  
    const rows: AddonReportRow[] = [];
  
    for (const addon of addonRows) {
      const booking = bookingByItemId.get(addon.reservation_item_id);
      const txnDate = booking?.payment_date ?? null;
  
      if (!txnDate) {
        continue;
      }
  
      const unitPrice = Number(booking?.unit_price ?? addon.reservation_item.unit_price ?? 0);
      const taxAmount = Number(booking?.tax_amount ?? addon.reservation_item.tax_amount ?? 0);
      const discountAmount = Number(booking?.discount_amount ?? 0);
      const soldPrice = Number((unitPrice + taxAmount).toFixed(2));
      const grossAmount = Number((unitPrice + taxAmount - discountAmount).toFixed(2));
      const addonAmount = Number(addon.total_price ?? 0);
      const scheduleDate = booking?.schedule_date ?? addon.reservation_item.schedule?.start_datetime ?? null;
      const scheduleStart = booking?.schedule_start ?? addon.reservation_item.schedule?.start_datetime ?? null;
      const cashierName =
        booking?.user_name ??
        `${addon.reservation.user?.first_name ?? ''} ${addon.reservation.user?.last_name ?? ''}`.trim();
  
      rows.push({
        order_number: addon.reservation.order_number ?? '—',
        addon_name: addon.addon.name ?? '—',
        addon_quantity: addon.quantity ?? 1,
        redeem_quantity: addon.redeemed_quantity,
        addon_amount: addonAmount,
        transaction_date: formatReportDate(txnDate),
        transaction_time: txnDate.toTimeString().slice(0, 8),
        visit_date: scheduleDate ? formatReportDate(scheduleDate) : '—',
        visit_time: scheduleStart ? scheduleStart.toTimeString().slice(0, 8) : '—',
        customer_name: booking?.customer_name ?? addon.reservation.customer_name ?? '—',
        customer_email: booking?.customer_email ?? addon.reservation.email ?? '—',
        product_name: booking?.product_name ?? addon.product.name ?? '—',
        sku: booking?.product_sku ?? addon.product.sku ?? '—',
        ticket_class: booking?.ticket_class_name ?? addon.reservation_item.ticket_class?.name ?? '—',
        business_unit: booking?.product_business_unit_name ?? addon.product.business_unit?.name ?? '—',
        location: booking?.product_location_name ?? addon.product.location?.name ?? '—',
        sub_location: booking?.product_sub_location_name ?? addon.product.sub_location?.name ?? '—',
        quantity: booking?.quantity ?? addon.reservation_item.quantity ?? 1,
        sold_price: soldPrice,
        discount_name: booking?.voucher_name ?? '—',
        discount_type: booking?.voucher_type ?? '—',
        discount_amount: discountAmount,
        gross_amount: grossAmount,
        tax_amount: taxAmount,
        net_price: Number((grossAmount + addonAmount).toFixed(2)),
        mode_of_payment: booking?.payment_mode_name ?? '—',
        source: booking?.source ?? addon.reservation.source ?? 'DIRECT',
        terminal_name: booking?.terminal_name ?? addon.reservation.terminal?.name ?? '—',
        cashier_name: cashierName || '—',
        payment_notes: booking?.payment_notes ?? '—',
        transaction_status: booking?.payment_status ?? 'UNKNOWN',
      });
    }
  
    /* ---------------- PAGINATION ---------------- */
    const total = rows.length;
    const isAll = String(query.is_all).toLowerCase() === 'true';
    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const offset = (page - 1) * limit;
    const paginatedRows = isAll ? rows : rows.slice(offset, offset + limit);
  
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
      { key: 'redeem_quantity', title: 'Redeem Quantity', sortable: true },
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
        data: paginatedRows,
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
    sheet.mergeCells(`A${currentRow}:AD${currentRow}`);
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
      'Addon Name',        // B
      'Addon Quantity',    // C
      'Addon Amount',      // D
      'Transaction Date',  // E
      'Transaction Time',  // F
      'Visit Date',        // G
      'Visit Time',        // H
      'Customer Name',     // I
      'Customer Email',    // J
      'Product Name',      // K
      'SKU',               // L
      'Ticket Class',      // M
      'Quantity',          // N
      'Sold Price',        // O
      'Discount Name',     // P
      'Discount Type',     // Q
      'Discount Amount',   // R
      'Gross Amount',      // S
      'Tax Amount',        // T
      'Net Amount',        // U
      'Payment Mode',      // V
      'Redeem Quantity',   // W
      'Source',            // X
      'Terminal',          // Y
      'Cashier',           // Z
      'Business Unit',     // Z
      'Location',          // AA
      'Location',          // AB
      'Sub-Location',      // AC
      'Payment Notes',     // AC
      'Status',            // AD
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
        row.source,
        row.redeem_quantity,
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
      { width: 16 },  // A  Transaction ID
      { width: 24 },  // B  Addon Name
      { width: 14 },  // C  Addon Quantity
      { width: 14 },  // D  Addon Amount
      { width: 16 },  // E  Transaction Date
      { width: 14 },  // F  Transaction Time
      { width: 14 },  // G  Visit Date
      { width: 14 },  // H  Visit Time
      { width: 22 },  // I  Customer Name
      { width: 28 },  // J  Customer Email
      { width: 26 },  // K  Product Name
      { width: 16 },  // L  SKU
      { width: 16 },  // M  Ticket Class
      { width: 12 },  // N  Quantity
      { width: 14 },  // O  Sold Price
      { width: 20 },  // P  Discount Name
      { width: 16 },  // Q  Discount Type
      { width: 16 },  // R  Discount Amount
      { width: 16 },  // S  Gross Amount
      { width: 14 },  // T  Tax Amount
      { width: 16 },  // U  Net Amount
      { width: 16 },  // V  Payment Mode
      { width: 14 },  // W  Source
      { width: 18 },  // X  Redeem Quantity
      { width: 18 },  // Y  Terminal
      { width: 18 },  // Y  Cashier
      { width: 20 },  // Z  Business Unit
      { width: 18 },  // AA Location
      { width: 20 },  // AB Sub-Location
      { width: 24 },  // AC Payment Notes
      { width: 16 },  // AD Status
    ];

    /* ---------------- COMMIT AND FINALIZE ---------------- */
    await workbook.commit();
  }
}
