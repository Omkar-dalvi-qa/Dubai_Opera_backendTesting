import { prisma } from '@/config/prisma';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';
import { VoucherReportQuery, VoucherReportRow } from './voucher-report.types';

export class VoucherReportService {
  async getVoucherReport(query: VoucherReportQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) throw new Error('No organization is assigned to the user');

    /* ---------------- BUILD QUERY ---------------- */
    const { where: queryWhere } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'product_name' },
        { field: 'voucher_name' },
        { field: 'voucher_code' },
        { field: 'customer_name' },
      ],
      filterFields: [
        { key: 'business_unit_id', field: 'product_business_unit_id', type: 'number' },
        { key: 'user_id', field: 'user_id', type: 'number' },
        { key: 'created_at_min', field: 'booking_date', type: 'date' },
        { key: 'created_at_max', field: 'booking_date', type: 'date' },
      ],
      defaultSort: { key: 'booking_date', sortOrder: 'desc' },
      modelWhereType: prisma.booking_record,
    });

    /* ---------------- DATA SCOPE ---------------- */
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
        { booking_status: 'CONVERTED' },
        { voucher_id: { not: null } },
      ],
    };

    /* ---------------- FETCH DATA ---------------- */
    const records = await prisma.booking_record.findMany({
      where,
      select: {
        id: true,
        transaction_id: true,
        booking_date: true,
        schedule_date: true,
        schedule_start: true,
        customer_name: true,
        customer_email: true,
        customer_phone: true,
        user_name: true,
        quantity: true,
        ticket_class_name: true,
        seat_name: true,
        seat_number: true,
        discount_amount: true,
        sub_total: true,
        tax_amount: true,
        total_price: true,
        source: true,
        voucher_name: true,
        voucher_code: true,
        product_name: true,
        product_location_name: true,
        screen_name: true,
        payment_notes: true,
      },
      orderBy: { booking_date: 'desc' },
    });

    /* ---------------- TRANSFORM (GROUPED) ---------------- */

    // 🔥 group by transaction_id (or fallback to id)
    const grouped = new Map<number, any[]>();

    for (const r of records) {
      const key = r.transaction_id ?? r.id;

      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(r);
    }

    const formatDateTime = (value?: Date | string | null): string => {
      if (!value) return '';

      const d = new Date(value);
      if (isNaN(d.getTime())) return '';

      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();

      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');

      return `${day}-${month}-${year} ${hours}:${minutes}`;
    };

    const rows: VoucherReportRow[] = Array.from(grouped.entries()).map(
      ([groupId, items]) => {
        const first = items[0];

        /* -------- AMOUNT PAID -------- */
        const amtPaid = items.reduce(
          (sum, i) => sum + Number(i.total_price || 0),
          0,
        );

        /* -------- TICKET DESCRIPTION -------- */
        const ticketMap = new Map<string, number>();

        for (const item of items) {
          const key = item.ticket_class_name || '';
          const qty = Number(item.quantity || 0);

          if (!key || !qty) continue;

          ticketMap.set(key, (ticketMap.get(key) || 0) + qty);
        }

        const ticket_description = Array.from(ticketMap.entries())
          .map(([k, v]) => `${v} x ${k}`)
          .join(', ');

        /* -------- SEATS -------- */
        const seats = items
          .map(i => {
            const num = i.seat_number ?? '';
            const name = i.seat_name ?? '';
            return `${num}${name}`;
          })
          .filter(Boolean)
          .join(', ');

        /* -------- TOTAL TICKETS -------- */
        const totalTickets = items.reduce(
          (sum, i) => sum + Number(i.quantity || 0),
          0,
        );

        /* -------- TRANSACTION AMOUNT -------- */
        const totalAmount = items.reduce(
          (sum, i) => sum + Number(i.sub_total || 0) + Number(i.tax_amount || 0),
          0,
        );

        const voucherAmount = items.reduce(
          (sum, i) => sum + Number(i.discount_amount || 0),
          0,
        );

        return {
          voucher_name: first.voucher_name ?? '',
          voucher_code: first.voucher_code ?? '',
          booking_id: groupId,

          event_name: first.product_name ?? '',
          event_location: first.screen_name ?? '',
          event_date: first.schedule_date?.toISOString().split('T')[0]?.split('-').reverse().join('-') ?? '',
          event_time: first.schedule_start?.toTimeString().slice(0, 5) ?? '',

          customer_name: first.customer_name ?? '',
          customer_email: first.customer_email ?? '',
          customer_mobile: first.customer_phone ?? '',

          operator: first.user_name ?? '',

          no_of_tickets: totalTickets,
          ticket_description,

          seats,

          transaction_amt: totalAmount.toFixed(2),
          voucher_amt: voucherAmount.toFixed(2),
          amt_paid: amtPaid.toFixed(2),

          channels: first.source ?? '',

          // 🔥 FIX: remarks from booking_record
          remarks: first.payment_notes ?? '',

          booking_datetime: formatDateTime(first.booking_date),
        };
      },
    );
    /* ---------------- SORT ---------------- */
    if (query.sort) {
      const [key, order] = query.sort.split(':');
      const isDesc = order === 'desc';

      const typedKey = key as keyof VoucherReportRow;

      rows.sort((a: VoucherReportRow, b: VoucherReportRow) => {
        const valA = a[typedKey];
        const valB = b[typedKey];

        if (typeof valA === 'string' && typeof valB === 'string') {
          return isDesc
            ? valB.localeCompare(valA)
            : valA.localeCompare(valB);
        }

        return isDesc
          ? Number(valB) - Number(valA)
          : Number(valA) - Number(valB);
      });
    }

    /* ---------------- PAGINATION ---------------- */
    const total = rows.length;
    const limit = Number(query['limit'] ?? 10);
    const isAll = String(query.is_all).toLowerCase() === 'true';
    const page = Number(query['page'] ?? 1);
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

    /* ---------------- TABLE HEADER ---------------- */
    const tableHeader = [
      { key: 'voucher_name', title: 'Voucher Name', sortable: true },
      { key: 'voucher_code', title: 'Voucher Code', sortable: true },
      { key: 'booking_id', title: 'Booking ID', sortable: true },

      { key: 'event_name', title: 'Event Name', sortable: true },
      { key: 'event_location', title: 'Event Location', sortable: true },
      { key: 'event_date', title: 'Event Date', sortable: true },
      { key: 'event_time', title: 'Event Time', sortable: true },

      { key: 'customer_name', title: 'Customer Name', sortable: true },
      { key: 'customer_email', title: 'Email', sortable: false },
      { key: 'customer_mobile', title: 'Mobile', sortable: false },

      { key: 'operator', title: 'Operator', sortable: true },

      { key: 'no_of_tickets', title: 'No. of Tickets', sortable: true },
      { key: 'ticket_description', title: 'Ticket Description', sortable: false },
      { key: 'seats', title: 'Seats', sortable: false },

      { key: 'transaction_amt', title: 'Transaction Amount', sortable: true },
      { key: 'voucher_amt', title: 'Voucher Amount', sortable: true },
      { key: 'amt_paid', title: 'Amount Paid', sortable: true },

      { key: 'channels', title: 'Channel', sortable: true },
      { key: 'remarks', title: 'Remarks', sortable: false },

      { key: 'booking_datetime', title: 'Booking DateTime', sortable: true },
    ];

    return {
      rows: {
        pageHeader: {
          title: 'Voucher Report',
          key: 'voucher-report',
          showSearch: true,
          showExportExcel: true,
          showDateRangeFilter: true,
          showActionColumn: false,
          showBulkDelete: false,
          filterBy: [
            {
              key: 'business_unit_id',
              label: 'Business Unit',
              type: 'select',
              options: businessUnits.map(b => ({ label: b.name, value: b.id })),
            },
            {
              key: 'user_id',
              label: 'Operator',
              type: 'select',
              options: posUsers.map(u => ({
                label: `${u.first_name ?? ''} ${u.last_name ?? ''}`,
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

  /* ===================================================== */
  /* ================= EXCEL GENERATION =================== */
  /* ===================================================== */

  async generateVoucherReportExcel(
    stream: any,
    rows: any[],
    options?: {
      title?: string;
      businessUnitId?: number;
      userId?: number;
      search?: string;
      fromDate?: string;
      toDate?: string;
    },
  ) {
    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
      stream: stream as any,
      useStyles: true,
      useSharedStrings: true,
    });

    const sheet = workbook.addWorksheet('Voucher Report');

    let currentRow = 1;

    /* ---------------- TITLE ---------------- */
    sheet.mergeCells(`A${currentRow}:S${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = options?.title ?? 'Voucher Report';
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
      'Voucher Name',
      'Voucher Code',
      'Booking ID',
      'Event Name',
      'Location',
      'Event Date',
      'Event Time',
      'Customer Name',
      'Email',
      'Mobile',
      'Operator',
      'Tickets',
      'Ticket Type',
      'Seats',
      'Transaction Amount',
      'Voucher Amount',
      'Amount Paid',
      'Channel',
      'Booking DateTime',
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
    for (const r of rows) {
      sheet.addRow([
        r.voucher_name,
        r.voucher_code,
        r.booking_id,
        r.event_name,
        r.event_location,
        r.event_date,
        r.event_time,
        r.customer_name,
        r.customer_email,
        r.customer_mobile,
        r.operator,
        r.no_of_tickets,
        r.ticket_description,
        r.seats,
        r.transaction_amt,
        r.voucher_amt,
        r.amt_paid,
        r.channels,
        r.booking_datetime,
      ]);
    }

    /* ---------------- SET COLUMN WIDTHS ---------------- */
    sheet.columns = [
      { width: 20 }, // Voucher Name
      { width: 18 }, // Voucher Code
      { width: 14 }, // Booking ID
      { width: 26 }, // Event Name
      { width: 20 }, // Location
      { width: 14 }, // Event Date
      { width: 14 }, // Event Time
      { width: 22 }, // Customer Name
      { width: 28 }, // Email
      { width: 16 }, // Mobile
      { width: 18 }, // Operator
      { width: 12 }, // Tickets
      { width: 30 }, // Ticket Type
      { width: 20 }, // Seats
      { width: 18 }, // Transaction Amount
      { width: 18 }, // Voucher Amount
      { width: 16 }, // Amount Paid
      { width: 14 }, // Channel
      { width: 20 }, // Booking DateTime
    ];

    /* ---------------- COMMIT AND FINALIZE ---------------- */
    await workbook.commit();
  }
}

export default VoucherReportService;