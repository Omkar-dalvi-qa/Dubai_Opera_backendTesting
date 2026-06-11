import { prisma } from '@/config/prisma';
import { DETReportQuery, DETReportRow } from './det-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';
import { bookingEventType } from '@prisma/client';

export class DETReportService {
  async getBankReport(query: DETReportQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;
    const searchQuery = typeof query.search === 'string' ? query.search.trim() : '';
    const numericTransactionId = searchQuery !== '' && !Number.isNaN(Number(searchQuery))
      ? Number(searchQuery)
      : null;
    const detStatusFilter = typeof query.det_status === 'string'
      ? query.det_status.trim().toUpperCase()
      : undefined;

    if (!organization) {
      throw new Error('No organization is assigned to the user');
    }

    /* ---------------- BUILD SEARCH / FILTER / SORT ---------------- */
    const { where: queryWhere } = buildPrismaQuery({
      query,
      searchFields: [],
      filterFields: [
        { key: 'business_unit_id', field: 'product_business_unit_id', type: 'number' },
        { key: 'user_id', field: 'user_id', type: 'number' },
        { key: 'created_at_min', field: 'payment_date', type: 'date' },
        { key: 'created_at_max', field: 'payment_date', type: 'date' },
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

    if (searchQuery) {
      additionalConditions.push({
        OR: [
          { customer_name: { contains: searchQuery } },
          { customer_email: { contains: searchQuery } },
          ...(numericTransactionId !== null ? [{ transaction_id: numericTransactionId }] : []),
        ],
      });
    }

    if (detStatusFilter === 'PENDING') {
      additionalConditions.push({
        det_status: bookingEventType.DET,
      });
    }

    if (detStatusFilter === 'PROGRESS') {
      additionalConditions.push({
        det_status: bookingEventType.DET_PROGRESS,
      });
    }

    if (detStatusFilter === 'SUCCESS') {
      additionalConditions.push({
        det_status: bookingEventType.DET_COMPLETED,
      });
    }

    if (detStatusFilter === 'FAILED') {
      additionalConditions.push({
        det_status: bookingEventType.DET_CANCELLED,
      });
    }

    const baseWhere: any = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere).length ? [queryWhere] : [])),
        ...additionalConditions,
        { is_deleted: false, det_status: { not: bookingEventType.NON_DET } },
        { booking_status: 'CONVERTED' },
      ],
    };

    /* ---------------- FETCH BOOKING RECORDS ---------------- */
    const grouped = await prisma.booking_record.groupBy({
      by: ['transaction_id'],
      where: baseWhere,
      _sum: {
        sub_total: true,
        tax_amount: true,
        addon_amount: true,
      },
      _max: {
        payment_date: true, // for sorting later
      },
    });

    const aggMap = new Map(
      grouped.map(g => [g.transaction_id, g])
    );

    const records = await prisma.booking_record.findMany({
      where: {
        ...baseWhere,
        transaction_id: {
          in: grouped.map(g => g.transaction_id),
        },
      },
      distinct: ['transaction_id'],
      select: {
        id: true,
        transaction_id: true,
        payment_date: true,
        payment_status: true,
        order_number: true,
        payment_mode_name: true,
        user_name: true,
        terminal_name: true,
        source: true,
        customer_name: true,
        customer_email: true,
        business_unit_name: true,
        location_name: true,
        sub_location_name: true,
        product_id: true,
        product_name: true,
        product_sku: true,
        voucher_name: true,
        voucher_type: true,
        amount_collectable_from_bank: true,
        discount_amount: true,
        ticket_class_name: true,
        unit_price: true,
        total_price: true,
        tax_amount: true,
        addon_amount: true,
        schedule_date: true,
        schedule_start: true,
        addon_names: true,
        product_business_unit_name: true,
        product_location_name: true,
        product_sub_location_name: true,
        det_status: true,
        det_order_id: true,
        det_barcode: true,
        det_section_code: true,
      },
      orderBy: {
        payment_date: 'desc',
      },
    });

    /* ---------------- TRANSFORM TO ROWS ---------------- */
    const rows: DETReportRow[] = records
      .filter(record => record.payment_date)
      .map(record => {
        const txnDate = record.payment_date!;
        const agg = aggMap.get(record.transaction_id);
        let detStatus: 'PENDING' | 'PROGRESS' | 'SUCCESS' | 'FAILED';

        switch (record.det_status) {
          case bookingEventType.DET:
            detStatus = 'PENDING';
            break;

          case bookingEventType.DET_PROGRESS:
            detStatus = 'PROGRESS';
            break;

          case bookingEventType.DET_COMPLETED:
            detStatus = 'SUCCESS';
            break;

          case bookingEventType.DET_CANCELLED:
            detStatus = 'FAILED';
            break;

          default: detStatus = 'PENDING';
        }
        
        const detOrderId = (detStatus === 'SUCCESS') ? String(record.det_order_id) : '—';
        const detBarcode = (detStatus === 'SUCCESS') ? (record.det_barcode ?? '—') : '—';

        return {
          det_status: detStatus,
          det_order_id: detOrderId,
          det_barcode: detBarcode,
          det_section_code: record.det_section_code ?? '—',
          transaction_id: record.transaction_id ?? record.id,
          order_number: record.order_number ?? '—',
          transaction_date: txnDate.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
          transaction_time: txnDate.toTimeString().slice(0, 8),
          visit_date: record.schedule_date?.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
          visit_time: record.schedule_start?.toTimeString().slice(0, 8),
          customer_name: record.customer_name ?? '—',
          customer_email: record.customer_email ?? '—',
          business_unit: record.business_unit_name ?? '—',
          location: record.location_name ?? '—',
          sub_location: record.sub_location_name ?? '—',
          discount_name: record.voucher_name ?? '—',
          discount_type: record.voucher_type ?? '—',
          discount_amount: Number(record.discount_amount ?? 0),
          sub_total: Number(agg?._sum.sub_total ?? 0),
          tax_amount: Number(agg?._sum.tax_amount ?? 0),
          addon_amount: Number(agg?._sum.addon_amount ?? 0),
          gross_amount: Number(
            (Number(agg?._sum.sub_total ?? 0) + Number(agg?._sum.tax_amount ?? 0) + Number(agg?._sum.addon_amount ?? 0) - Number(record.discount_amount ?? 0)).toFixed(2),
          ),
          mode_of_payment: record.payment_mode_name ?? '—',
          source: record.source ?? 'DIRECT',
          terminal_name: record.terminal_name ?? '—',
          cashier_name: record.user_name ?? '—',
          payment_notes: '—',
          transaction_status: record.payment_status ?? 'UNKNOWN',
        };
      });

    /* ---------------- SORTING ---------------- */
    if (query.sort) {
      const parts = query.sort.split(':');
      const sortKey = parts[0];
      const sortOrder = parts[1];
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
    const total = rows.length;
    const isAll = String(query.is_all).toLowerCase() === 'true';
    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const offset = (page - 1) * limit;
    const paginatedRows = isAll ? rows : rows.slice(offset, offset + limit);

    /* ---------------- FILTER OPTIONS ---------------- */
    const businessUnits = await prisma.business_unit.findMany({
      where: {
        organization_id: organization,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true, name: true },
    });

    const posUsers = await prisma.users.findMany({
      where: {
        organization_id: organization,
        is_deleted: false,
        is_active: true,
        is_pos_user: true,
      },
      select: { id: true, first_name: true, last_name: true },
    });

    /* ---------------- TABLE HEADERS ---------------- */
    const tableHeader = [
      { key: 'det_status', title: 'DET Status', sortable: false },
      { key: 'det_order_id', title: 'DET Order ID', sortable: false },
      { key: 'det_barcode', title: 'DET Barcode', sortable: false },
      { key: 'det_section_code', title: 'DET Section Code', sortable: false },
      { key: 'order_number', title: 'Order Number', sortable: true },
      { key: 'transaction_date', title: 'Transaction Date', sortable: true },
      { key: 'transaction_time', title: 'Transaction Time', sortable: false },
      { key: 'visit_date', title: 'Visit Date', sortable: false },
      { key: 'visit_time', title: 'Visit Time', sortable: false },
      { key: 'customer_name', title: 'Customer Name', sortable: true },
      { key: 'customer_email', title: 'Customer Email', sortable: false },
      { key: 'discount_name', title: 'Discount Name', sortable: false },
      { key: 'discount_type', title: 'Discount Type', sortable: false },
      { key: 'sub_total', title: 'Sub Total', sortable: true },
      { key: 'tax_amount', title: 'Tax Amount', sortable: true },
      { key: 'addon_amount', title: 'Addon Amount', sortable: true },
      { key: 'discount_amount', title: 'Discount Amount', sortable: true },
      { key: 'gross_amount', title: 'Gross Amount', sortable: true },
      { key: 'mode_of_payment', title: 'Payment Mode', sortable: false },
      { key: 'source', title: 'Source', sortable: false },
      { key: 'terminal_name', title: 'Terminal', sortable: true },
      { key: 'cashier_name', title: 'Cashier', sortable: true },
      { key: 'business_unit', title: 'Business Unit', sortable: true },
      { key: 'location', title: 'Location', sortable: true },
      { key: 'sub_location', title: 'Sub-Location', sortable: true },
      { key: 'transaction_status', title: 'Status', sortable: false },
    ];

    return {
      rows: {
        pageHeader: {
          title: 'DET Report',
          key: 'det-report',
          showSearch: true,
          showAdd: false,
          showActionColumn: false,
          showBulkDelete: false,
          showDateRangeFilter: true,
          showExportExcel: true,
          filterBy: [
            {
              key: 'det_status',
              label: 'DET Status',
              type: 'select',
              options: [
                { label: 'Pending', value: 'PENDING' },
                { label: 'Progress', value: 'PROGRESS' },
                { label: 'Success', value: 'SUCCESS' },
                { label: 'Failed', value: 'FAILED' },
              ],
            },
            {
              key: 'business_unit_id',
              label: 'Business Unit',
              type: 'select',
              options: businessUnits.map(bu => ({
                label: bu.name,
                value: bu.id,
              })),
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

  async generateBankReportExcel(
    stream: any,
    rows: DETReportRow[],
    options?: {
      title?: string;
      businessUnitId?: number;
      detStatus?: string;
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

    const sheet = workbook.addWorksheet('DET Report');

    let currentRow = 1;

    /* ---------------- TITLE ---------------- */
    sheet.mergeCells(`A${currentRow}:O${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = options?.title ?? 'DET Report';
    sheet.getCell(`A${currentRow}`).font = { size: 16, bold: true };
    currentRow += 2;

    /* ---------------- FILTERS ---------------- */
    const filters: string[] = [];
    if (options?.detStatus) filters.push(`DET Status: ${options.detStatus}`);
    if (options?.businessUnitId) filters.push(`Business Unit ID: ${options.businessUnitId}`);
    if (options?.userId) filters.push(`User ID: ${options.userId}`);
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

    /* ---------------- HEADERS ---------------- */
    const headers = [
      'DET Status',
      'DET Order ID',
      'DET Barcode',
      'DET Section Code',
      'Transaction ID',
      'Transaction Date',
      'Transaction Time',
      'Visit Date',
      'Visit Time',
      'Customer Name',
      'Customer Email',
      'Discount Name',
      'Discount Type',
      'Sub Total',
      'Tax Amount',
      'Addon Amount',
      'Discount Amount',
      'Gross Amount',
      'Payment Mode',
      'Source',
      'Terminal',
      'Cashier',
      'Business Unit',
      'Location',
      'Sub-Location',
      'Status',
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
        row.det_status,
        row.det_order_id,
        row.det_barcode,
        row.det_section_code,
        row.transaction_id,
        row.transaction_date,
        row.transaction_time,
        row.visit_date ?? '-',
        row.visit_time ?? '-',
        row.customer_name,
        row.customer_email,
        row.discount_name,
        row.discount_type,
        row.sub_total,
        row.tax_amount,
        row.addon_amount,
        row.discount_amount,
        row.gross_amount,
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
      { width: 15 }, // DET Status
      { width: 25 }, // DET Order ID
      { width: 25 }, // DET Barcode
      { width: 20 }, // DET Section Code
      { width: 18 }, // Transaction ID
      { width: 15 }, // Transaction Date
      { width: 15 }, // Transaction Time
      { width: 15 }, // Visit Date
      { width: 15 }, // Visit Time
      { width: 25 }, // Customer Name
      { width: 30 }, // Customer Email
      { width: 20 }, // Discount Name
      { width: 15 }, // Discount Type
      { width: 15 }, // Sub Total
      { width: 15 }, // Tax Amount
      { width: 15 }, // Addon Amount
      { width: 15 }, // Discount Amount
      { width: 15 }, // Gross Amount
      { width: 18 }, // Payment Mode
      { width: 15 }, // Source
      { width: 18 }, // Terminal
      { width: 18 }, // Cashier
      { width: 20 }, // Business Unit
      { width: 20 }, // Location
      { width: 20 }, // Sub-Location
      { width: 15 }, // Status
    ];

    /* ---------------- COMMIT AND FINALIZE ---------------- */
    await workbook.commit();
  }
}
