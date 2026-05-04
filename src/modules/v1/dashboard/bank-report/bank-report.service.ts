import { prisma } from '@/config/prisma';
import { BankReportQuery } from './bank-report.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';

export class BankReportService {
  async getBankReport(query: BankReportQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;
    const searchQuery = typeof query.search === 'string' ? query.search.trim() : '';
    const numericTransactionId = searchQuery !== '' && !Number.isNaN(Number(searchQuery))
      ? Number(searchQuery)
      : null;
    const viewType = query.view_type === 'single' ? 'single' : 'consolidated';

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
        { key: 'bank_id', field: 'bank_id', type: 'number' },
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
          { det_status: { contains: searchQuery, mode: 'insensitive' } },
          { customer_name: { contains: searchQuery, mode: 'insensitive' } },
          { customer_email: { contains: searchQuery, mode: 'insensitive' } },
          ...(numericTransactionId !== null ? [{ transaction_id: numericTransactionId }] : []),
        ],
      });
    }

    const baseWhere: any = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere).length ? [queryWhere] : [])),
        ...additionalConditions,
        {voucher_type: "BANK_OFFER"},
        { is_deleted: false },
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
        bank_id: true,
        bank_name: true,
        amount_collectable_from_bank: true,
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

    /* ---------------- TRANSFORM TO ROWS (SINGLE VIEW) -------- */
    let rows: any[] = [];
    let tableHeader: any[] = [];

    if (viewType === 'consolidated') {
      // Group by bank and count vouchers
      const bankMap = new Map<string, { total: number; vouchersCount: number }>();

      records.forEach(record => {
        if (!record.payment_date) return;
        const bankName = record.bank_name ?? '—';

        if (!bankMap.has(bankName)) {
          bankMap.set(bankName, { total: 0, vouchersCount: 0 });
        }

        const entry = bankMap.get(bankName)!;
        entry.total += Number(record.amount_collectable_from_bank ?? 0);
        entry.vouchersCount++;
      });

      rows = Array.from(bankMap.entries()).map(([bankName, data]) => ({
        bank_name: bankName,
        total_amount_collectable: Number(data.total.toFixed(2)),
        voucher_count: data.vouchersCount,
      }));

      tableHeader = [
        { key: 'bank_name', title: 'Bank Name', sortable: true },
        { key: 'total_amount_collectable', title: 'Total Amount Collectable', sortable: true },
        { key: 'voucher_count', title: 'No. of Vouchers Claimed', sortable: true },
      ];

      // Sort by bank name
      rows.sort((a, b) => a.bank_name.localeCompare(b.bank_name));
    } else {
      // SINGLE VIEW: Transform to detailed rows
      rows = records
        .filter(record => record.payment_date)
        .map(record => {
          const txnDate = record.payment_date!;
          const agg = aggMap.get(record.transaction_id);

          return {
            bank_name: record.bank_name ?? '—',
            amount_collectable_from_bank: Number(record.amount_collectable_from_bank ?? 0),
            transaction_id: record.transaction_id ?? record.id,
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

      /* -------- SORTING FOR SINGLE VIEW -------- */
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

      tableHeader = [
        { key: 'bank_name', title: 'Bank Name', sortable: true },
        { key: 'amount_collectable_from_bank', title: 'Amount Collectable', sortable: true },
        { key: 'transaction_id', title: 'Transaction ID', sortable: true },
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
    }

    /* -------- PAGINATION -------- */
    const total = rows.length;
    const limit = query.limit ? Number(query.limit) : 10;
    const isAll = String(query.is_all).toLocaleLowerCase() === 'true';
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
    const banks = await prisma.bank.findMany({
      where: {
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

    /* ---------------- TABLE HEADERS (Already set above) -------- */

    return {
      rows: {
        pageHeader: {
          title: 'Bank Report',
          key: 'bank-report',
          showSearch: true,
          showAdd: false,
          showActionColumn: false,
          showBulkDelete: false,
          showDateRangeFilter: true,
          showExportExcel: true,
          filterBy: [
            {
              key: 'bank_id',
              label: 'Bank',
              type: 'select',
              options: banks.map(b => ({
                label: b.name,
                value: b.id,
              })),
            },
            {
              key: 'view_type',
              label: 'Consolidated',
              type: 'select',
              options: [
                { label: 'Single View', value: 'single' },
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
    rows: any[],
    options?: {
      title?: string;
      businessUnitId?: number;
      bankId?: number;
      userId?: number;
      search?: string;
      fromDate?: string;
      toDate?: string;
      viewType?: string;
    },
  ): Promise<void> {
    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
      stream: stream as any,
      useStyles: true,
      useSharedStrings: true,
    });

    const sheet = workbook.addWorksheet('Bank Report');

    let currentRow = 1;

    /* -------- TITLE -------- */
    sheet.mergeCells(`A${currentRow}:O${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = options?.title ?? 'Bank Report';
    sheet.getCell(`A${currentRow}`).font = { size: 16, bold: true };
    currentRow += 2;

    /* -------- FILTERS -------- */
    const filters: string[] = [];
    if (options?.viewType) filters.push(`View Type: ${options.viewType}`);
    if (options?.bankId) filters.push(`Bank ID: ${options.bankId}`);
    if (options?.businessUnitId) filters.push(`Business Unit ID: ${options.businessUnitId}`);
    if (options?.userId) filters.push(`User ID: ${options.userId}`);
    if (options?.search) filters.push(`Search: ${options.search}`)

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

    /* -------- HEADERS & DATA (CONSOLIDATED vs SINGLE) -------- */
    const isConsolidated = options?.viewType === 'consolidated';
    let headers: string[] = [];
    let columnWidths: any[] = [];

    if (isConsolidated) {
      headers = ['Bank Name', 'Total Amount Collectable', 'No. of Vouchers Claimed'];
      columnWidths = [
        { width: 25 }, // Bank Name
        { width: 28 }, // Total Amount Collectable
        { width: 25 }, // No. of Vouchers Claimed
      ];
    } else {
      headers = [
        'Bank Name',
        'Amount Collectable from Bank',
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
      columnWidths = [
        { width: 20 }, // Bank Name
        { width: 26 }, // Amount Collectable from Bank
        { width: 16 }, // Transaction ID
        { width: 14 }, // Transaction Date
        { width: 14 }, // Transaction Time
        { width: 14 }, // Visit Date
        { width: 14 }, // Visit Time
        { width: 22 }, // Customer Name
        { width: 28 }, // Customer Email
        { width: 26 }, // Discount Name
        { width: 16 }, // Discount Type
        { width: 12 }, // Sub Total
        { width: 14 }, // Tax Amount
        { width: 16 }, // Addon Amount
        { width: 16 }, // Discount Amount
        { width: 16 }, // Gross Amount
        { width: 16 }, // Payment Mode
        { width: 14 }, // Source
        { width: 18 }, // Terminal
        { width: 18 }, // Cashier
        { width: 20 }, // Business Unit
        { width: 18 }, // Location
        { width: 20 }, // Sub-Location
        { width: 16 }, // Status
      ];
    }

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

    /* -------- DATA ROWS -------- */
    for (const row of rows) {
      if (isConsolidated) {
        sheet.addRow([
          row.bank_name,
          row.total_amount_collectable,
          row.voucher_count,
        ]);
      } else {
        sheet.addRow([
          row.bank_name,
          row.amount_collectable_from_bank,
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
    }

    /* -------- SET COLUMN WIDTHS -------- */
    sheet.columns = columnWidths;

    /* -------- COMMIT AND FINALIZE -------- */
    await workbook.commit();
  }
}
