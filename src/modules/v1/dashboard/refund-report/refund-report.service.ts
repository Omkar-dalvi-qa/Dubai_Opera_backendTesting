import { prisma } from '@/config/prisma';
import { RefundReportQuery, RefundReportRow } from './refund-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';

export class RefundReportService {
  async getRefundReport(query: RefundReportQuery, user: AuthenticatedRequest['user']) {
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

    const where: any = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere).length ? [queryWhere] : [])),
        ...additionalConditions,
        { is_deleted: false },
        { payment_status: 'VOID' },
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
        business_unit_name: true,
        location_name: true,
        sub_location_name: true,
        product_id: true,
        product_name: true,
        product_sku: true,
        voucher_name: true,
        voucher_type: true,
        discount_amount: true,
        ticket_class_name: true,
        quantity: true,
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
      },
      orderBy: {
        payment_date: 'desc',
      },
    });

    const transactionIds = records
      .map(record => record.transaction_id)
      .filter((transactionId): transactionId is number => typeof transactionId === 'number');

    const refundTransactions = transactionIds.length
      ? await prisma.transaction_master.findMany({
          where: {
            id: { in: transactionIds },
            is_deleted: false,
            is_refunded: true,
          },
          select: {
            id: true,
            refunded_amount: true,
            reason: true,
            void_datetime: true,
            refund_approved_by_user: {
              select: {
                first_name: true,
                last_name: true,
              },
            },
          },
        })
      : [];

    const refundTransactionMap = new Map<number, (typeof refundTransactions)[number]>();
    refundTransactions.forEach(refundTransaction => {
      refundTransactionMap.set(refundTransaction.id, refundTransaction);
    });

    /* ---------------- TRANSFORM TO ROWS ---------------- */
    const rows: RefundReportRow[] = records
      .filter(record => record.payment_date && record.transaction_id && refundTransactionMap.has(record.transaction_id))
      .map(record => {
        const refundTransaction = refundTransactionMap.get(record.transaction_id!);
        const txnDate = record.payment_date!;
        const addonNames = Array.isArray(record.addon_names) ? record.addon_names.join(', ') : '-';
        const approvedBy = refundTransaction?.refund_approved_by_user
          ? `${refundTransaction.refund_approved_by_user.first_name} ${refundTransaction.refund_approved_by_user.last_name}`
          : '-';

        return {
          transaction_id: record.transaction_id ?? record.id,
          refund_amount: Number(refundTransaction?.refunded_amount ?? 0),
          refund_reason: refundTransaction?.reason ?? '-',
          approved_by: approvedBy,
          refund_date: refundTransaction?.void_datetime?.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
          refund_time: refundTransaction?.void_datetime?.toTimeString().slice(0, 8) ?? '',
          transaction_date: txnDate.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
          transaction_time: txnDate.toTimeString().slice(0, 8),
          visit_date: record.schedule_date?.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
          visit_time: record.schedule_start?.toTimeString().slice(0, 8),
          customer_name: record.customer_name ?? '—',
          customer_email: record.customer_email ?? '—',
          product_name: record.product_name,
          sku: record.product_sku ?? '—',
          ticket_class: record.ticket_class_name ?? '—',
          addons: addonNames,
          business_unit: record.product_business_unit_name ?? '—',
          location: record.product_location_name ?? '—',
          sub_location: record.product_sub_location_name ?? '—',
          quantity: record.quantity,
          discount_name: record.voucher_name ?? '—',
          discount_type: record.voucher_type ?? '—',
          discount_amount: Number(record.discount_amount ?? 0),
          tax_amount: Number(record.tax_amount ?? 0),
          addon_amount: Number(record.addon_amount ?? 0),
          sold_price: Number((Number(record.unit_price ?? 0) + Number(record.tax_amount ?? 0)).toFixed(2)),
          gross_amount: Number((Number(record.unit_price ?? 0) + Number(record.tax_amount ?? 0) - Number(record.discount_amount ?? 0)).toFixed(2)),
          net_price: Number(
            (Number(record.unit_price ?? 0) + Number(record.tax_amount ?? 0) - Number(record.discount_amount ?? 0) + Number(record.addon_amount ?? 0)
          ).toFixed(2)),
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
      { key: 'transaction_id', title: 'Transaction ID', sortable: true },
      { key: 'refund_amount', title: 'Refund Amount', sortable: true },
      { key: 'refund_reason', title: 'Refund Reason', sortable: true },
      { key: 'approved_by', title: 'Approved By', sortable: true },
      { key: 'refund_date', title: 'Refund Date', sortable: true },
      { key: 'refund_time', title: 'Refund Time', sortable: true },
      { key: 'transaction_date', title: 'Transaction Date', sortable: true },
      { key: 'transaction_time', title: 'Transaction Time', sortable: false },
      { key: 'visit_date', title: 'Visit Date', sortable: true },
      { key: 'visit_time', title: 'Visit Time', sortable: false },
      { key: 'customer_name', title: 'Customer Name', sortable: true },
      { key: 'customer_email', title: 'Customer Email', sortable: false },
      { key: 'product_name', title: 'Product Name', sortable: true },
      { key: 'sku', title: 'SKU', sortable: true },
      { key: 'ticket_class', title: 'Ticket Class', sortable: true },
      { key: 'addons', title: 'AddOns', sortable: false },
      { key: 'quantity', title: 'Quantity', sortable: true },
      { key: 'sold_price', title: 'Sold Price', sortable: true },
      { key: 'discount_name', title: 'Discount Name', sortable: false },
      { key: 'discount_type', title: 'Discount Type', sortable: false },
      { key: 'discount_amount', title: 'Discount Amount', sortable: true },
      { key: 'gross_amount', title: 'Gross Amount', sortable: true },
      { key: 'tax_amount', title: 'Tax Amount', sortable: true },
      { key: 'addon_amount', title: 'Addon Amount', sortable: true },
      { key: 'net_price', title: 'Net Amount', sortable: true },
      { key: 'mode_of_payment', title: 'Payment Mode', sortable: true },
      { key: 'source', title: 'Source', sortable: true },
      { key: 'terminal_name', title: 'Terminal', sortable: true },
      { key: 'cashier_name', title: 'Cashier', sortable: true },
      { key: 'business_unit', title: 'Business Unit', sortable: true },
      { key: 'location', title: 'Location', sortable: true },
      { key: 'sub_location', title: 'Sub-Location', sortable: true },
      { key: 'transaction_status', title: 'Status', sortable: true },
    ];

    return {
      rows: {
        pageHeader: {
          title: 'Refund Report',
          key: 'refund-report',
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

  async generateRefundReportExcel(
    stream: any,
    rows: RefundReportRow[],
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

    const sheet = workbook.addWorksheet('Refund Report');

    let currentRow = 1;

    /* ---------------- TITLE ---------------- */
    sheet.mergeCells(`A${currentRow}:AF${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = options?.title ?? 'Refund Report';
    sheet.getCell(`A${currentRow}`).font = { size: 16, bold: true };
    currentRow += 2;

    /* ---------------- FILTERS ---------------- */
    const filters: string[] = [];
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
      'Transaction ID',
      'Refund Amount',
      'Refund Reason',
      'Approved By',
      'Refund Date',
      'Refund Time',
      'Transaction Date',
      'Transaction Time',
      'Visit Date',
      'Visit Time',
      'Customer Name',
      'Customer Email',
      'Product Name',
      'SKU',
      'Ticket Class',
      'AddOns',
      'Quantity',
      'Sold Price',
      'Discount Name',
      'Discount Type',
      'Discount Amount',
      'Gross Amount',
      'Tax Amount',
      'Addon Amount',
      'Net Amount',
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
        row.transaction_id,
        row.refund_amount,
        row.refund_reason,
        row.approved_by,
        row.refund_date,
        row.refund_time,
        row.transaction_date,
        row.transaction_time,
        row.visit_date ?? '-',
        row.visit_time ?? '-',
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
      { width: 14 }, // Refund Amount
      { width: 22 }, // Refund Reason
      { width: 20 }, // Approved By
      { width: 18 }, // Refund Date
      { width: 14 }, // Refund Time
      { width: 14 }, // Transaction Date
      { width: 14 }, // Transaction Time
      { width: 14 }, // Visit Date
      { width: 14 }, // Visit Time
      { width: 22 }, // Customer Name
      { width: 28 }, // Customer Email
      { width: 26 }, // Product Name
      { width: 16 }, // SKU
      { width: 16 }, // Ticket Class
      { width: 30 }, // AddOns
      { width: 12 }, // Quantity
      { width: 14 }, // Sold Price
      { width: 20 }, // Discount Name
      { width: 16 }, // Discount Type
      { width: 16 }, // Discount Amount
      { width: 16 }, // Gross Amount
      { width: 14 }, // Tax Amount
      { width: 16 }, // Addon Amount
      { width: 16 }, // Net Amount
      { width: 16 }, // Payment Mode
      { width: 14 }, // Source
      { width: 18 }, // Terminal
      { width: 18 }, // Cashier
      { width: 20 }, // Business Unit
      { width: 18 }, // Location
      { width: 20 }, // Sub-Location
      { width: 16 }, // Status
    ];

    /* ---------------- COMMIT AND FINALIZE ---------------- */
    await workbook.commit();
  }
}
