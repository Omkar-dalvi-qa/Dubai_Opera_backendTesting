import { prisma } from '@/config/prisma';
import {
  TransactionReportOperaConfig,
  TransactionReportQuery,
  TransactionReportRow,
} from './transaction-report-opera.types';
import ExcelJS from 'exceljs';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isOrganizationUser } from '@/utils/commonFunctions';

const formatDateTime = (value: Date | null | undefined): string => {
  if (!value) return '—';

  const day = String(value.getUTCDate()).padStart(2, '0');
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const year = value.getUTCFullYear();
  const hour = String(value.getUTCHours()).padStart(2, '0');
  const minute = String(value.getUTCMinutes()).padStart(2, '0');

  return `${day}-${month}-${year} ${hour}:${minute}`;
};

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] ?? '';
  const lastName  = parts.length > 1 ? parts[parts.length - 1] ?? '' : '';
  return { firstName, lastName };
}

export type TicketStatusReason = 'Available' | 'Used' | 'Expired' | 'Refunded';

const PAYMENT_STATUS_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: 'INITIATED', label: 'Initiated' },
  { value: 'PAID', label: 'Paid' },
  { value: 'REFUNDED', label: 'Refunded' },
  { value: 'VOID', label: 'Void' },
  { value: 'FAILED', label: 'Failed' },
];

/**
 * Per-line sub_total — same rules as reservation upsert in POS booking
 * (tax-inclusive base excludes tax; tax-exclusive base is pre-tax + addons).
 */
function resolveLineSubTotal(record: {
  quantity: number;
  unit_price: { toString(): string } | number;
  addon_amount: { toString(): string } | number | null;
  tax_amount: { toString(): string } | number | null;
  is_tax_exclusive: boolean;
}): number {
  const base =
    Number(record.unit_price) * Number(record.quantity) +
    Number(record.addon_amount ?? 0);
  return record.is_tax_exclusive
    ? base
    : base - Number(record.tax_amount ?? 0);
}

function resolveTicketStatusReason(input: {
  is_redeemed: boolean;
  schedule_end: Date | null;
  is_refunded: boolean;
  now?: Date;
}): TicketStatusReason {
  if (input.is_refunded) {
    return 'Refunded';
  }
  if (input.is_redeemed) {
    return 'Used';
  }
  const now = input.now ?? new Date();
  if (input.schedule_end && input.schedule_end.getTime() < now.getTime()) {
    return 'Expired';
  }
  return 'Available';
}

/** 1-based Excel column index for Status Reason (matches export column order). */
const STATUS_REASON_EXCEL_COLUMN = 24;

const STATUS_REASON_EXCEL_STYLE: Record<
  TicketStatusReason,
  { fill: string; font: string; border?: string }
> = {
  Available: { fill: 'FFFFFFFF', font: 'FF1F2937', border: 'FFD4D4D8' },
  Used: { fill: 'FF18181B', font: 'FFFAFAFA' },
  Expired: { fill: 'FFF4F4F5', font: 'FF52525B' },
  Refunded: { fill: 'FFFEE2E2', font: 'FFB91C1C' },
};

function applyStatusReasonExcelCellStyle(cell: ExcelJS.Cell, status: string): void {
  const style = STATUS_REASON_EXCEL_STYLE[status as TicketStatusReason];
  if (!style) return;

  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: style.fill },
  };
  cell.font = { bold: true, color: { argb: style.font } };
  cell.alignment = { horizontal: 'center', vertical: 'middle' };

  if (style.border) {
    const borderColor = { argb: style.border };
    cell.border = {
      top: { style: 'thin', color: borderColor },
      left: { style: 'thin', color: borderColor },
      bottom: { style: 'thin', color: borderColor },
      right: { style: 'thin', color: borderColor },
    };
  }
}

export class TransactionReportService {
  constructor(private readonly config: TransactionReportOperaConfig = {}) {}

  async getTransactionReport(query: TransactionReportQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('No organization is assigned to the user');
    }

    /* ---------------- DATE RANGE NORMALIZATION ---------------- */
    const queryForPrisma: TransactionReportQuery = { ...query };
    const minRaw = queryForPrisma.created_at_min;
    if (minRaw !== undefined && minRaw !== null && String(minRaw).trim() !== '') {
      const d = new Date(minRaw);
      if (!Number.isNaN(d.getTime())) {
        d.setUTCHours(0, 0, 0, 0);
        queryForPrisma.created_at_min = d;
      }
    }
    const maxRaw = queryForPrisma.created_at_max;
    if (maxRaw !== undefined && maxRaw !== null && String(maxRaw).trim() !== '') {
      const d = new Date(maxRaw);
      if (!Number.isNaN(d.getTime())) {
        d.setUTCHours(23, 59, 59, 999);
        queryForPrisma.created_at_max = d;
      }
    }

    const dateRangeField =
      this.config.dateRangeField ?? 'booking_created_at';
    const isEventReport = this.config.eventReportFilters === true;

    const operaFilterFields = [
      { key: 'user_id', field: 'user_id', type: 'number' as const },
      { key: 'payment_mode_id', field: 'payment_mode_id', type: 'number' as const },
      { key: 'sale_channel_id', field: 'sale_channel_id', type: 'number' as const },
      { key: 'external_distributor_id', field: 'external_distributor_id', type: 'number' as const },
      { key: 'payment_status', field: 'payment_status', type: 'string' as const },
      { key: 'created_at_min', field: dateRangeField, type: 'date' as const },
      { key: 'created_at_max', field: dateRangeField, type: 'date' as const },
    ];

    const eventFilterFields = [
      { key: 'product_id', field: 'product_id', type: 'number' as const },
      { key: 'schedule_id', field: 'schedule_id', type: 'number' as const },
      { key: 'sale_channel_id', field: 'sale_channel_id', type: 'number' as const },
      { key: 'external_distributor_id', field: 'external_distributor_id', type: 'number' as const },
      { key: 'payment_status', field: 'payment_status', type: 'string' as const },
      { key: 'created_at_min', field: dateRangeField, type: 'date' as const },
      { key: 'created_at_max', field: dateRangeField, type: 'date' as const },
    ];

    /* ---------------- BUILD SEARCH / FILTER / SORT ---------------- */
    const { where: queryWhere } = buildPrismaQuery({
      query: queryForPrisma,
      searchFields: [
        { field: 'product_name' },
        { field: 'customer_name' },
        { field: 'customer_email' },
        { field: 'user_name' },
        { field: 'user_username' },
        { field: 'user_email' },
        { field: 'product_sku' },
        { field: 'voucher_name' },
        { field: 'voucher_code' },
      ],
      filterFields: isEventReport ? eventFilterFields : operaFilterFields,
      defaultSort: { key: dateRangeField, sortOrder: 'desc' },
      modelWhereType: prisma.booking_record,
    });

    // Numeric search — also match id / reservation_id / transaction_id
    const searchTrimmed = String(query.search ?? '').trim();
    if (searchTrimmed.length > 0 && /^\d+$/.test(searchTrimmed)) {
      const n = parseInt(searchTrimmed, 10);
      if (!Number.isNaN(n)) {
        const andArr = queryWhere?.AND;
        if (Array.isArray(andArr)) {
          const searchBlock = andArr.find(
            (item: { OR?: unknown[] }) => item?.OR && Array.isArray(item.OR),
          ) as { OR: Record<string, unknown>[] } | undefined;
          if (searchBlock) {
            searchBlock.OR.push(
              { id: n },
              { reservation_id: n },
              { transaction_id: n },
            );
          }
        }
      }
    }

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
        ...(this.config.fixedWhereConditions ?? []),
      ],
    };

    /* ---------------- FETCH BOOKING RECORDS ---------------- */
    const records = await prisma.booking_record.findMany({
      where,
      select: {
        id:                          true,
        transaction_id:              true,
        reservation_id:              true,
        payment_date:                true,
        payment_status:              true,
        payment_mode_name:           true,
        payment_reference_numbers:   true,
        payment_gateway_names:       true,
        user_name:                   true,
        terminal_name:               true,
        terminal_type:               true,
        source:                      true,
        customer_name:               true,
        customer_email:              true,
        business_unit_name:          true,
        location_name:               true,
        sub_location_name:           true,
        product_id:                  true,
        product_name:                true,
        product_sku:                 true,
        voucher_name:                true,
        voucher_type:                true,
        quantity:                    true,
        unit_price:                  true,
        addon_amount:                true,
        is_tax_exclusive:            true,
        sub_total:                   true,
        discount_amount:             true,
        tax_amount:                  true,
        total_price:                 true,
        ticket_class_name:           true,
        schedule_date:               true,
        schedule_start:              true,
        schedule_end:                true,
        seat_name:                   true,
        seat_number:                 true,
        zone_name:                   true,
        gate_name:                   true,
        addon_names:                 true,
        product_business_unit_name:  true,
        product_location_name:       true,
        product_sub_location_name:   true,
        booking_created_at:          true,
        booking_status:              true,
        is_redeemed:                 true,
        reservation_item_id:         true,
      },
      orderBy: { payment_date: 'desc' },
    });

    const reservationItemIds = [
      ...new Set(
        records
          .map(r => r.reservation_item_id)
          .filter((id): id is number => typeof id === 'number' && id > 0),
      ),
    ];

    const refundedReservationItemIds = new Set<number>();
    const reservationItemPricingMap = new Map<
      number,
      {
        quantity: number;
        unit_price: { toString(): string } | number;
        addon_amount: { toString(): string } | number | null;
        tax_amount: { toString(): string } | number | null;
        is_tax_exclusive: boolean;
      }
    >();

    if (reservationItemIds.length > 0) {
      const [refundRows, reservationItems] = await Promise.all([
        prisma.refund_transaction.findMany({
          where: {
            reservation_item_id: { in: reservationItemIds },
            is_deleted: false,
            is_active: true,
          },
          select: { reservation_item_id: true },
        }),
        prisma.reservation_item.findMany({
          where: { id: { in: reservationItemIds } },
          select: {
            id: true,
            quantity: true,
            unit_price: true,
            addon_amount: true,
            tax_amount: true,
            is_tax_exclusive: true,
          },
        }),
      ]);

      for (const row of refundRows) {
        refundedReservationItemIds.add(row.reservation_item_id);
      }
      for (const item of reservationItems) {
        reservationItemPricingMap.set(item.id, item);
      }
    }

    const now = new Date();

    /* ---------------- BATCH FETCH CUSTOMERS (single query) ---------------- */
    const customerEmails = [
      ...new Set(
        records
          .map(r => r.customer_email)
          .filter((e): e is string => typeof e === 'string' && e.length > 0),
      ),
    ];

    const customers = customerEmails.length
      ? await prisma.customer.findMany({
          where:  { email: { in: customerEmails } },
          select: { email: true, nationality: true, dateOfBirth: true, country: true },
        })
      : [];

    const customerMap = new Map(customers.map(c => [c.email, c]));

    /* ---------------- FETCH POS USERS ---------------- */
    const distributorWhere: {
      is_deleted: boolean;
      is_active: boolean;
      organization_id: number;
      distributorBusinessUnits?: { some: { business_unit_id: { in: number[] } } };
    } = {
      is_deleted: false,
      is_active: true,
      organization_id: organization,
    };

    if (isBusinessUnitUser(user.data_scope) && business_unit.length > 0) {
      distributorWhere.distributorBusinessUnits = {
        some: { business_unit_id: { in: business_unit } },
      };
    }

    const showCashierFilter =
      !isEventReport && this.config.showCashierFilter !== false;
    const showPaymentModeFilter =
      !isEventReport && this.config.showPaymentModeFilter !== false;
    const showSaleChannelFilter = this.config.showSaleChannelFilter !== false;

    const eventProductWhere: {
      organization_id: number;
      product_type: 'EVENT';
      is_deleted: boolean;
      business_unit_id?: { in: number[] };
    } = {
      organization_id: organization,
      product_type: 'EVENT',
      is_deleted: false,
    };
    if (isBusinessUnitUser(user.data_scope) && business_unit.length > 0) {
      eventProductWhere.business_unit_id = { in: business_unit };
    }

    const eventScheduleWhere: {
      is_deleted: boolean;
      product: {
        product_type: 'EVENT';
        organization_id: number;
        is_deleted: boolean;
        business_unit_id?: { in: number[] };
      };
      business_unit_id?: { in: number[] };
    } = {
      is_deleted: false,
      product: {
        product_type: 'EVENT',
        organization_id: organization,
        is_deleted: false,
        ...(isBusinessUnitUser(user.data_scope) && business_unit.length > 0
          ? { business_unit_id: { in: business_unit } }
          : {}),
      },
      ...(isBusinessUnitUser(user.data_scope) && business_unit.length > 0
        ? { business_unit_id: { in: business_unit } }
        : {}),
    };

    const [
      posUsers,
      paymentModes,
      saleChannels,
      externalDistributors,
      eventProducts,
      eventSchedules,
    ] = await Promise.all([
      showCashierFilter
        ? prisma.users.findMany({
            where: {
              organization_id: organization,
              is_deleted: false,
              is_active: true,
              is_pos_user: true,
            },
            select: { id: true, first_name: true, last_name: true },
          })
        : Promise.resolve([]),
      showPaymentModeFilter
        ? prisma.payment_mode.findMany({
            where: {
              is_deleted: false,
              is_active: true,
            },
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
          })
        : Promise.resolve([]),
      showSaleChannelFilter
        ? prisma.sale_channel.findMany({
            where: {
              is_deleted: false,
              is_active: true,
            },
            select: { id: true, name: true, code: true },
            orderBy: { name: 'asc' },
          })
        : Promise.resolve([]),
      prisma.distributor.findMany({
        where: distributorWhere,
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      isEventReport
        ? prisma.product.findMany({
            where: eventProductWhere,
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
          })
        : Promise.resolve([]),
      isEventReport
        ? prisma.schedule.findMany({
            where: eventScheduleWhere,
            select: {
              id: true,
              name: true,
              start_datetime: true,
              product_id: true,
              product: { select: { name: true } },
            },
            orderBy: [{ start_datetime: 'desc' }, { id: 'desc' }],
          })
        : Promise.resolve([]),
    ]);

    const formatEventScheduleLabel = (schedule: {
      id: number;
      name: string | null;
      start_datetime: Date | null;
      product: { name: string };
    }): string => {
      const title = schedule.name?.trim() || schedule.product.name;
      const when = schedule.start_datetime
        ? formatDateTime(schedule.start_datetime)
        : '';
      return when ? `${title} (${when})` : title;
    };

    /* ---------------- TRANSFORM TO ROWS (sync — no async needed) ---------------- */
    let rows: TransactionReportRow[] = records
      .filter(record => record.payment_date)
      .map(record => {
        const txnDate         = record.payment_date!;
        const customerDetails = customerMap.get(record.customer_email ?? '');
        const seatsLabel      =
          [record.zone_name, `${record.seat_name}${record.seat_number}`, record.gate_name]
            .filter(Boolean)
            .join(' - ') || '—';

        const lineItem =
          record.reservation_item_id != null
            ? reservationItemPricingMap.get(record.reservation_item_id)
            : undefined;
        const pricingLine = lineItem ?? record;

        return {
          ticket_no:   record.id,
          booking_id:  record.reservation_id,

          // Ticket Holder Info
          first_name:   splitFullName(record.customer_name ?? '').firstName || '—',
          last_name:    splitFullName(record.customer_name ?? '').lastName  || '—',
          full_name:    record.customer_name  || '—',
          nationality:  customerDetails?.nationality  || '—',
          dob:          customerDetails?.dateOfBirth?.split('-').reverse().join('-')  || '—',
          email:        record.customer_email,

          // Address
          address_1:    '—',
          address_2:    '—',
          city:         '—',
          country:      customerDetails?.country || '—',
          county:       '—',
          postal_code:  '—',

          // Product / Ticket Info
          product_name:     record.product_name,
          product_variant:  record.ticket_class_name,
          visitor_category: '—',

          // Pricing — sub_total/tax from reservation_item rules; discount/grand_total from booking_record
          sub_total: resolveLineSubTotal(pricingLine),
          discount_amount: Number(record.discount_amount),
          tax_amount: Number(pricingLine.tax_amount ?? 0),
          grand_total: Number(record.total_price),

          // Dates
          fulfillment_datetime: formatDateTime(txnDate),
          event_start_datetime: formatDateTime(record.schedule_start),
          event_end_datetime:   formatDateTime(record.schedule_end),

          // Status & Tracking
          status_reason: resolveTicketStatusReason({
            is_redeemed: record.is_redeemed,
            schedule_end: record.schedule_end,
            is_refunded:
              record.payment_status === 'REFUNDED' ||
              (record.reservation_item_id != null &&
                refundedReservationItemIds.has(record.reservation_item_id)),
            now,
          }),
          payment_status: record.payment_status ?? '—',
          booking_status: record.booking_status ?? '—',
          last_printed_on: '—',
          last_valid_scan: '—',

          // Metadata
          created_on:               formatDateTime(record.booking_created_at),
          ticket_generation_method: '—',
          partner:                  '—',
          sales_channel:            '—',
          external_ticket_no:       '—',
          payment_mode:             record.payment_mode_name ?? '—',
          wallet_type:              '—',
          card_number:              '—',
          offer_name:               record.voucher_name ?? '—',
          screen_type:              '—',
          zone_name:                record.zone_name ?? '—',
          gate_number:              record.gate_name ?? '—',
          seats:                    seatsLabel,
        };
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
          if (valA == null) return isDesc ? 1  : -1;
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
    const limit = query.limit ? Number(query.limit) : 10;
    const isAll = String(query.is_all).toLowerCase() === 'true';
    const page = query.page ? Number(query.page) : 1;
    const offset = (page - 1) * limit;
    const paginatedRows = isAll ? rows : rows.slice(offset, offset + limit);


    /* ---------------- RESPONSE ---------------- */
    return {
      rows: {
        pageHeader: {
          title:               this.config.pageHeaderTitle ?? 'Transaction Report Opera',
          key:                 this.config.pageHeaderKey ?? 'transaction-report-opera',
          showSearch:          true,
          showAdd:             false,
          showActionColumn:    false,
          showBulkDelete:      false,
          showDateRangeFilter: this.config.showDateRangeFilter ?? true,
          showExportExcel:     true,
          filterBy: isEventReport
            ? [
                {
                  key:     'product_id' as const,
                  label:   'Event',
                  type:    'multiSelect' as const,
                  options: eventProducts.map(p => ({
                    label: p.name,
                    value: p.id,
                  })),
                },
                {
                  key:       'schedule_id' as const,
                  label:     'Event Schedule',
                  type:      'multiSelect' as const,
                  dependsOn: 'product_id',
                  options: eventSchedules.map(s => ({
                    label:       formatEventScheduleLabel(s),
                    value:       s.id,
                    parentValue: s.product_id,
                  })),
                },
                ...(showSaleChannelFilter
                  ? [
                      {
                        key:     'sale_channel_id' as const,
                        label:   'Sale Channel',
                        type:    'multiSelect' as const,
                        options: saleChannels.map(sc => ({
                          label: sc.name || sc.code,
                          value: sc.id,
                        })),
                      },
                    ]
                  : []),
                {
                  key:     'external_distributor_id' as const,
                  label:   'Distributor',
                  type:    'multiSelect' as const,
                  options: externalDistributors.map(d => ({
                    label: d.name,
                    value: d.id,
                  })),
                },
                ...(this.config.showPaymentStatusFilter !== false
                  ? [
                      {
                        key:     'payment_status' as const,
                        label:   'Payment Status',
                        type:    'multiSelect' as const,
                        options: PAYMENT_STATUS_FILTER_OPTIONS,
                      },
                    ]
                  : []),
              ]
            : [
                ...(showCashierFilter
                  ? [
                      {
                        key:     'user_id' as const,
                        label:   'Cashier',
                        type:    'multiSelect' as const,
                        options: posUsers.map(u => ({
                          label: `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim() || 'N/A',
                          value: u.id,
                        })),
                      },
                    ]
                  : []),
                ...(showPaymentModeFilter
                  ? [
                      {
                        key:     'payment_mode_id' as const,
                        label:   'Payment Mode',
                        type:    'multiSelect' as const,
                        options: paymentModes.map(pm => ({
                          label: pm.name,
                          value: pm.id,
                        })),
                      },
                    ]
                  : []),
                ...(showSaleChannelFilter
                  ? [
                      {
                        key:     'sale_channel_id' as const,
                        label:   'Sale Channel',
                        type:    'multiSelect' as const,
                        options: saleChannels.map(sc => ({
                          label: sc.name || sc.code,
                          value: sc.id,
                        })),
                      },
                    ]
                  : []),
                {
                  key:     'external_distributor_id' as const,
                  label:   'Distributor',
                  type:    'multiSelect' as const,
                  options: externalDistributors.map(d => ({
                    label: d.name,
                    value: d.id,
                  })),
                },
                ...(this.config.showPaymentStatusFilter !== false
                  ? [
                      {
                        key:     'payment_status' as const,
                        label:   'Payment Status',
                        type:    'multiSelect' as const,
                        options: PAYMENT_STATUS_FILTER_OPTIONS,
                      },
                    ]
                  : []),
              ],
        },
        tableHeader: [
          { key: 'ticket_no',               title: 'Ticket No',                                    sortable: true  },
          { key: 'booking_id',              title: 'Booking ID',                                   sortable: true  },
          { key: 'first_name',              title: 'First Name (Ticket Holder)',                   sortable: true  },
          { key: 'last_name',               title: 'Last Name (Ticket Holder)',                    sortable: true  },
          { key: 'nationality',             title: 'Nationality (Ticket Holder)',                  sortable: true  },
          { key: 'dob',                     title: 'D.O.B (Ticket Holder)',                        sortable: false },
          { key: 'address_1',               title: 'Address 1 (Ticket Holder)',                   sortable: false },
          { key: 'address_2',               title: 'Address 2 (Ticket Holder)',                   sortable: false },
          { key: 'city',                    title: 'Address 1: City (Ticket Holder)',              sortable: true  },
          { key: 'country',                 title: 'Address 1: Country (Ticket Holder)',           sortable: true  },
          { key: 'county',                  title: 'Address 1: County (Ticket Holder)',            sortable: false },
          { key: 'postal_code',             title: 'Address 1: ZIP/Postal Code (Ticket Holder)',   sortable: true  },
          { key: 'email',                   title: 'Email (Ticket Holder)',                        sortable: false },
          { key: 'product_name',            title: 'Product',                                      sortable: true  },
          { key: 'product_variant',         title: 'Product Variant',                              sortable: true  },
          { key: 'sub_total',         title: 'Sub Total',         type: 'number', sortable: true },
          { key: 'discount_amount',   title: 'Discount Amount',   type: 'number', sortable: true },
          { key: 'tax_amount',        title: 'Tax Amount',        type: 'number', sortable: true },
          { key: 'grand_total',       title: 'Grand Total',       type: 'number', sortable: true },
          { key: 'fulfillment_datetime',    title: 'Fulfillment Date (Booking)',                   sortable: true  },
          { key: 'full_name',               title: 'Ticket Holder',                                sortable: true  },
          { key: 'event_start_datetime',    title: 'Start Date',                                   sortable: true  },
          { key: 'event_end_datetime',      title: 'End Date',                                     sortable: true  },
          { key: 'status_reason',           title: 'Status Reason', type: 'badge', width: 120, sortable: true  },
          { key: 'payment_status',          title: 'Payment Status', type: 'badge', width: 120, sortable: true  },
          { key: 'booking_status',          title: 'Booking Status', type: 'badge', width: 120, sortable: true  },
          { key: 'last_printed_on',         title: 'Last Printed On',                              sortable: false },
          { key: 'last_valid_scan',         title: 'Last Valid Ticket Scan',                       sortable: false },
          { key: 'visitor_category',        title: 'Visitor Category',                             sortable: true  },
          { key: 'created_on',              title: 'Created On',                                   sortable: true  },
          { key: 'ticket_generation_method',title: 'Ticket Generation',                            sortable: true  },
          { key: 'partner',                 title: 'Partner (Booking)',                            sortable: true  },
          { key: 'sales_channel',           title: 'Created By Ticket Channel',                    sortable: true  },
          { key: 'external_ticket_no',      title: 'External Ticket No',                           sortable: false },
          { key: 'payment_mode',            title: 'Payment mode',                                 sortable: true  },
          { key: 'wallet_type',             title: 'Wallet type',                                  sortable: true  },
          { key: 'card_number',             title: 'Card Number',                                  sortable: false },
          { key: 'offer_name',              title: 'Offer Name',                                   sortable: true  },
          { key: 'screen_type',             title: 'Screen Type',                                  sortable: true  },
          { key: 'zone_name',               title: 'Zone Name',                                    sortable: true  },
          { key: 'gate_number',             title: 'Gate Number',                                  sortable: true  },
          { key: 'seats',                   title: 'Seats',                                        sortable: false },
        ],
        data: paginatedRows,
      },
      total,
    };
  }

  async generateTransactionReportExcel(
    stream: any,
    rows: TransactionReportRow[],
    options?: {
      title?: string;
      userId?: string | number;
      paymentModeId?: string | number;
      productId?: string | number;
      scheduleId?: string | number;
      saleChannelId?: string | number;
      externalDistributorId?: string | number;
      paymentStatus?: string;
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

    const defaultExcelTitle =
      this.config.excelTitle ?? this.config.pageHeaderTitle ?? 'Transaction Report Opera';
    const sheet = workbook.addWorksheet(defaultExcelTitle);

    let currentRow = 1;

    /* ---------------- TITLE ---------------- */
    sheet.mergeCells(`A${currentRow}:AP${currentRow}`);
    sheet.getCell(`A${currentRow}`).value = options?.title ?? defaultExcelTitle;
    sheet.getCell(`A${currentRow}`).font = { size: 16, bold: true };
    currentRow += 2;

    /* ---------------- FILTERS ---------------- */
    const filters: string[] = [];
    if (options?.userId) filters.push(`Cashier ID(s): ${options.userId}`);
    if (options?.paymentModeId) {
      filters.push(`Payment Mode ID(s): ${options.paymentModeId}`);
    }
    if (options?.productId) filters.push(`Event ID(s): ${options.productId}`);
    if (options?.scheduleId) filters.push(`Schedule ID(s): ${options.scheduleId}`);
    if (options?.saleChannelId) {
      filters.push(`Sale Channel ID(s): ${options.saleChannelId}`);
    }
    if (options?.externalDistributorId) {
      filters.push(`External Distributor ID(s): ${options.externalDistributorId}`);
    }
    if (options?.paymentStatus) {
      filters.push(`Payment Status: ${options.paymentStatus}`);
    }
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
      'Ticket No',
      'Booking ID',
      'First Name (Ticket Holder)',
      'Last Name (Ticket Holder)',
      'Nationality (Ticket Holder)',
      'D.O.B (Ticket Holder)',
      'Address 1 (Ticket Holder)',
      'Address 2 (Ticket Holder)',
      'Address 1: City (Ticket Holder)',
      'Address 1: Country (Ticket Holder)',
      'Address 1: County (Ticket Holder)',
      'Address 1: ZIP/Postal Code (Ticket Holder)',
      'Email (Ticket Holder)',
      'Product',
      'Product Variant',
      'Sub Total',
      'Discount Amount',
      'Tax Amount',
      'Grand Total',
      'Fulfillment Date (Booking)',
      'Ticket Holder',
      'Start Date',
      'End Date',
      'Status Reason',
      'Payment Status',
      'Booking Status',
      'Last Printed On',
      'Last Valid Ticket Scan',
      'Visitor Category',
      'Created On',
      'Ticket Generation',
      'Partner (Booking)',
      'Created By Ticket Channel',
      'External Ticket No',
      'Payment mode',
      'Wallet type',
      'Card Number',
      'Offer Name',
      'Screen Type',
      'Zone Name',
      'Gate Number',
      'Seats',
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
      const dataRow = sheet.addRow([
        row.ticket_no,
        row.booking_id,
        row.first_name,
        row.last_name,
        row.nationality,
        row.dob,
        row.address_1,
        row.address_2,
        row.city,
        row.country,
        row.county,
        row.postal_code,
        row.email,
        row.product_name,
        row.product_variant,
        row.sub_total,
        row.discount_amount,
        row.tax_amount,
        row.grand_total,
        row.fulfillment_datetime,
        row.full_name,
        row.event_start_datetime,
        row.event_end_datetime,
        row.status_reason,
        row.payment_status,
        row.booking_status,
        row.last_printed_on,
        row.last_valid_scan,
        row.visitor_category,
        row.created_on,
        row.ticket_generation_method,
        row.partner,
        row.sales_channel,
        row.external_ticket_no,
        row.payment_mode,
        row.wallet_type,
        row.card_number,
        row.offer_name,
        row.screen_type,
        row.zone_name,
        row.gate_number,
        row.seats,
      ]);

      applyStatusReasonExcelCellStyle(
        dataRow.getCell(STATUS_REASON_EXCEL_COLUMN),
        row.status_reason,
      );
      dataRow.commit?.();
    }

    /* ---------------- COLUMN WIDTHS ---------------- */
    sheet.columns = headers.map(() => ({ width: 20 }));

    /* ---------------- FINALIZE ---------------- */
    await workbook.commit();
  }
}
