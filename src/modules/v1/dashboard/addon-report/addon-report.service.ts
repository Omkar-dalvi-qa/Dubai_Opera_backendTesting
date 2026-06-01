import { prisma } from '@/config/prisma';
import { AddonReportQuery, AddonReportRow } from './addon-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';

export class AddonReportService {
  async getAddonReport(query: AddonReportQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('No organization is assigned to the user');
    }

    /* ---------------- BUILD SEARCH / FILTER / SORT ---------------- */
    const { where: queryWhere } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'product_name' },
        { field: 'product_sku' },
        { field: 'customer_name' },
        { field: 'customer_email' },
      ],
      filterFields: [
        { key: 'business_unit_id', field: 'product_business_unit_id', type: 'number' },
        { key: 'user_id',          field: 'user_id',                  type: 'number' },
        { key: 'created_at_min',   field: 'payment_date',             type: 'date'   },
        { key: 'created_at_max',   field: 'payment_date',             type: 'date'   },
      ],
      defaultSort: { key: 'payment_date', sortOrder: 'desc' },
      modelWhereType: prisma.booking_record,
    });

    /* ---------------- DATA SCOPE CONDITIONS ---------------- */
    const additionalConditions: any[] = [];

    if (isBusinessUnitUser(user.data_scope)) {
      additionalConditions.push({ product_business_unit_id: { in: business_unit } });
    }

    if (isOrganizationUser(user.data_scope)) {
      additionalConditions.push({ organization_id: organization });
    }

    const where: any = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere).length ? [queryWhere] : [])),
        ...additionalConditions,
        { is_deleted: false },
        { booking_status: 'CONVERTED' },
        // Only fetch records that actually have addons
        { addon_names: { isEmpty: false } },
      ],
    };

    /* ---------------- FETCH BOOKING RECORDS ---------------- */
    const records = await prisma.booking_record.findMany({
      where,
      select: {
        id: true,
        transaction_id: true,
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
        total_price: true,
        tax_amount: true,
        discount_amount: true,
        voucher_name: true,
        voucher_type: true,
        addon_names: true,
        addon_amount: true,
        schedule_date: true,
        schedule_start: true,
        product_business_unit_name: true,
        product_location_name: true,
        product_sub_location_name: true,
        payment_notes: true,
      },
      orderBy: { payment_date: 'desc' },
    });

    /* ---------------- TRANSFORM → EXPLODE PER ADDON ---------------- */
    const rows: AddonReportRow[] = records
      .filter(record => record.payment_date && record.addon_names && Array.isArray(record.addon_names) && record.addon_names.length > 0)
      .flatMap(record => {
        const txnDate = record.payment_date!;

        // addon_names is String[] in Prisma (array field)
        // If stored as comma-separated string, use: String(record.addon_names).split(',').map(s => s.trim())
        const addonNames: string[] = Array.isArray(record.addon_names)
          ? record.addon_names.filter((name): name is string => typeof name === 'string' && name.trim() !== '')
          : String(record.addon_names ?? '').split(',').map(s => s.trim()).filter(Boolean);

        if (addonNames.length === 0) return [];

        // Split total addon_amount equally across each addon
        const totalAddonAmount = Number(record.addon_amount ?? 0);
        const perAddonAmount = addonNames.length > 0
          ? Number((totalAddonAmount / addonNames.length).toFixed(2))
          : 0;

        const unitPrice      = Number(record.unit_price ?? 0);
        const taxAmount      = Number(record.tax_amount ?? 0);
        const discountAmount = Number(record.discount_amount ?? 0);
        const soldPrice      = Number((unitPrice + taxAmount).toFixed(2));
        const grossAmount    = Number((unitPrice + taxAmount - discountAmount).toFixed(2));

        return addonNames.map((addonName) => ({
          transaction_id:     record.transaction_id ?? record.id,
          addon_name:         addonName || '—',
          addon_quantity:     1,
          addon_amount:       perAddonAmount,
          transaction_date:   txnDate.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
          transaction_time:   txnDate.toTimeString().slice(0, 8),
          visit_date:         record.schedule_date?.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '—',
          visit_time:         record.schedule_start?.toTimeString().slice(0, 8) ?? '—',
          customer_name:      record.customer_name ?? '—',
          customer_email:     record.customer_email ?? '—',
          product_name:       record.product_name ?? '—',
          sku:                record.product_sku ?? '—',
          ticket_class:       record.ticket_class_name ?? '—',
          business_unit:      record.product_business_unit_name ?? '—',
          location:           record.product_location_name ?? '—',
          sub_location:       record.product_sub_location_name ?? '—',
          quantity:           record.quantity ?? 1,
          sold_price:         soldPrice,
          discount_name:      record.voucher_name ?? '—',
          discount_type:      record.voucher_type ?? '—',
          discount_amount:    discountAmount,
          gross_amount:       grossAmount,
          tax_amount:         taxAmount,
          net_price:          Number((grossAmount + perAddonAmount).toFixed(2)),
          mode_of_payment:    record.payment_mode_name ?? '—',
          source:             record.source ?? 'DIRECT',
          terminal_name:      record.terminal_name ?? '—',
          cashier_name:       record.user_name ?? '—',
          payment_notes:      record.payment_notes ?? '—',
          transaction_status: record.payment_status ?? 'UNKNOWN',
        }));
      });

    /* ---------------- SORTING ---------------- */
    if (query.sort) {
      const [sortKey, sortOrder] = query.sort.split(':');
      const isDesc = sortOrder === 'desc';

      if (sortKey) {
        rows.sort((a: any, b: any) => {
          const valA = a[sortKey];
          const valB = b[sortKey];

          if (valA == null && valB == null) return 0;
          if (valA == null) return isDesc ? 1 : -1;
          if (valB == null) return isDesc ? -1 : 1;

          if (typeof valA === 'string' && typeof valB === 'string') {
            return isDesc ? valB.localeCompare(valA) : valA.localeCompare(valB);
          }

          return isDesc ? valB - valA : valA - valB;
        });
      }
    }

    /* ---------------- PAGINATION ---------------- */
    const total   = rows.length;
    const isAll   = String(query.is_all).toLowerCase() === 'true';
    const limit   = query.limit ? Number(query.limit) : 10;
    const page    = query.page  ? Number(query.page)  : 1;
    const offset  = (page - 1) * limit;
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
      { key: 'transaction_id',     title: 'Transaction ID',   sortable: true  },
      { key: 'addon_name',         title: 'Addon Name',       sortable: true  },
      { key: 'addon_quantity',     title: 'Addon Quantity',   sortable: true  },
      { key: 'addon_amount',       title: 'Addon Amount',     sortable: true  },
      { key: 'transaction_date',   title: 'Transaction Date', sortable: true  },
      { key: 'transaction_time',   title: 'Transaction Time', sortable: false },
      { key: 'visit_date',         title: 'Visit Date',       sortable: true  },
      { key: 'visit_time',         title: 'Visit Time',       sortable: false },
      { key: 'customer_name',      title: 'Customer Name',    sortable: true  },
      { key: 'customer_email',     title: 'Customer Email',   sortable: false },
      { key: 'product_name',       title: 'Product Name',     sortable: true  },
      { key: 'sku',                title: 'SKU',              sortable: true  },
      { key: 'ticket_class',       title: 'Ticket Class',     sortable: true  },
      { key: 'quantity',           title: 'Quantity',         sortable: true  },
      { key: 'sold_price',         title: 'Sold Price',       sortable: true  },
      { key: 'discount_name',      title: 'Discount Name',    sortable: false },
      { key: 'discount_type',      title: 'Discount Type',    sortable: false },
      { key: 'discount_amount',    title: 'Discount Amount',  sortable: true  },
      { key: 'gross_amount',       title: 'Gross Amount',     sortable: true  },
      { key: 'tax_amount',         title: 'Tax Amount',       sortable: true  },
      { key: 'net_price',          title: 'Net Amount',       sortable: true  },
      { key: 'mode_of_payment',    title: 'Payment Mode',     sortable: true  },
      { key: 'source',             title: 'Source',           sortable: true  },
      { key: 'terminal_name',      title: 'Terminal',         sortable: true  },
      { key: 'cashier_name',       title: 'Cashier',          sortable: true  },
      { key: 'business_unit',      title: 'Business Unit',    sortable: true  },
      { key: 'location',           title: 'Location',         sortable: true  },
      { key: 'sub_location',       title: 'Sub-Location',     sortable: true  },
      { key: 'payment_notes',      title: 'Payment Notes',    sortable: false },
      { key: 'transaction_status', title: 'Status',           sortable: true  },
    ];

    return {
      rows: {
        pageHeader: {
          title: 'Addon Report',
          key: 'addon-report',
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
              options: businessUnits.map(bu => ({ label: bu.name, value: bu.id })),
            },
            {
              key: 'user_id',
              label: 'Cashier',
              type: 'select',
              options: posUsers.map(u => ({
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
      'Transaction ID',    // A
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
      'Source',            // W
      'Terminal',          // X
      'Cashier',           // Y
      'Business Unit',     // Z
      'Location',          // AA
      'Sub-Location',      // AB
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
        row.transaction_id,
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
      { width: 18 },  // X  Terminal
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
