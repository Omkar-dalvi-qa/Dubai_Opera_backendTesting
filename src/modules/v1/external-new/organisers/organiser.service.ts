import { config } from '@/config/env';
import { prisma } from '@/config/prisma';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { EXTERNAL_ORGANISER_ROLES } from '@/middleware/externalOrganiserAuth';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import moment from 'moment';
import { Prisma, product_status } from '@prisma/client';

const ORGANISER_ANALYTICS_DATE_FORMAT = 'DD-MM-YYYY';

const ORGANISER_EVENT_PRODUCT_STATUSES: product_status[] = [
  product_status.PUBLISHED,
  product_status.OPEN_TO_SALE,
  product_status.PRIVATE,
  product_status.ARCHIVED,
];

function parseOrganiserAnalyticsBoundaryDate(
  raw: string,
  boundary: 'start' | 'end',
): Date | null {
  const parsed = moment.utc(raw, ORGANISER_ANALYTICS_DATE_FORMAT, true);
  if (!parsed.isValid()) return null;
  return boundary === 'start' ? parsed.startOf('day').toDate() : parsed.endOf('day').toDate();
}

type TicketStatusReason = 'Available' | 'Used' | 'Expired' | 'Refunded';

function resolveTicketStatusReason(input: {
  is_redeemed: boolean;
  schedule_end: Date | null;
  is_refunded: boolean;
  now?: Date;
}): TicketStatusReason {
  if (input.is_refunded) return 'Refunded';
  if (input.is_redeemed) return 'Used';

  const now = input.now ?? new Date();
  if (input.schedule_end && input.schedule_end.getTime() < now.getTime()) {
    return 'Expired';
  }

  return 'Available';
}

function calcOccupancyPercent(sold: number, capacity: number): number {
  if (capacity <= 0) return 0;
  return Number(((sold / capacity) * 100).toFixed(2));
}

export class OrganiserService {
  async loginOrganiser(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { username, password } = req.body as { username: string; password: string };

    const user = await prisma.users.findFirst({
      where: {
        username: username.toLowerCase(),
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        username: true,
        email: true,
        mobile: true,
        first_name: true,
        last_name: true,
        password_hash: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!user) {
      throw new Error('User was not found');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      throw new Error('Invalid password');
    }

    const roleName = user.role?.name?.trim().toLowerCase() ?? '';
    if (!EXTERNAL_ORGANISER_ROLES.includes(roleName as (typeof EXTERNAL_ORGANISER_ROLES)[number])) {
      throw new Error('This account is not authorised for organiser login');
    }

    const token = jwt.sign({ id: user.id }, config.JWT.SECRET, {
      expiresIn: config.JWT.EXPIRES_IN + 'd',
    } as jwt.SignOptions);

    const transformedUser = {
      id: user.id,
      username: user.username,
      email: user.email,
      mobile: user.mobile,
      first_name: user.first_name,
      last_name: user.last_name,
      role: user.role,
    };

    return { token, user: transformedUser };
  }

  async getOrganiserProducts(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
    if (!req.organiser) {
      throw new Error('The organiser is not authenticated');
    }

    const { limit, page, sort, search } = req.query as {
      limit?: number;
      page?: number;
      sort?: 'asc' | 'desc';
      search?: string;
    };

    const limitNum = limit != null ? Number(limit) : 10;
    const pageNum = page != null ? Number(page) : 1;
    const searchTrimmed =
      typeof search === 'string' && search.trim() !== '' ? search.trim() : undefined;

    const safeLimit = Math.min(
      100,
      Math.max(1, Number.isFinite(limitNum) && limitNum > 0 ? limitNum : 10),
    );
    const safePage = Math.max(1, Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1);
    const sortOrder: 'asc' | 'desc' = sort === 'desc' ? 'desc' : 'asc';

    const listWhere: Record<string, unknown> = {
      is_deleted: false,
      product_type: 'EVENT' as const,
      status: { in: ORGANISER_EVENT_PRODUCT_STATUSES },
      organization_id: req.organiser.organization_id,
      eventOrganisers: {
        some: {
          organiser_id: req.organiser.id,
          is_deleted: false,
        },
      },
    };

    if (searchTrimmed) {
      (listWhere as { name?: { contains: string } }).name = {
        contains: searchTrimmed,
      };
    }

    const [total, events] = await Promise.all([
      prisma.product.count({ where: listWhere }),
      prisma.product.findMany({
        where: listWhere,
        select: {
          id: true,
          name: true,
          sku: true,
          status: true,
          product_type: true,
          business_unit_id: true,
          slug: true,
          updated_at: true,
        },
        orderBy: { name: sortOrder },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
    ]);

    return {
      page: safePage,
      limit: safeLimit,
      sort: sortOrder,
      total,
      total_pages: Math.ceil(total / safeLimit),
      data: events,
    };
  }

  async getOrganiserAnalytics(req: ExternalRequest, productId: number) {
    const { date_from, date_to, limit, page, sort, search, schedule_id } = req.query as {
      date_from?: string;
      date_to?: string;
      limit: string;
      page: string;
      sort: 'asc' | 'desc';
      search?: string;
      schedule_id?: string;
    };

    const scheduleId = schedule_id
      ? Number(schedule_id)
      : undefined;

    const hasPagination =
      (page != null && page !== '') || (limit != null && limit !== '');

    const limitNum = hasPagination && limit != null && limit !== '' ? Number(limit) : 10;
    const pageNum = hasPagination && page != null && page !== '' ? Number(page) : 1;
    const searchTrimmed =
      typeof search === 'string' && search.trim() !== '' ? search.trim() : undefined;

    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
    if (!req.organiser) {
      throw new Error('The organiser is not authenticated');
    }
    const organiserId = req.organiser.id;

    const event = await prisma.product.findFirst({
      where: {
        id: productId,
        is_deleted: false,
        product_type: 'EVENT',
        status: { in: ORGANISER_EVENT_PRODUCT_STATUSES },
        organization_id: req.organiser.organization_id,
        eventOrganisers: {
          some: {
            organiser_id: organiserId,
            is_deleted: false,
          },
        },
      },
      select: {
        id: true,
        name: true,
        sku: true,
        slug: true,
        business_unit_id: true,
        default_layout_id: true,
      },
    });

    if (!event) {
      throw new Error('Event was not found for this organiser');
    }

    let layoutId: number | null = event.default_layout_id ?? null;

    if (scheduleId != null) {
      const eventConfig = await prisma.event_config.findFirst({
        where: {
          product_id: productId,
          schedule_id: scheduleId,
          is_deleted: false,
        },
        select: {
          layout_id: true,
        },
      });

      if (eventConfig?.layout_id) {
        layoutId = eventConfig.layout_id;
      }
    }

    const fromRaw = date_from?.trim() ? String(date_from).trim() : '';
    const toRaw = date_to?.trim() ? String(date_to).trim() : '';
    const from = fromRaw ? parseOrganiserAnalyticsBoundaryDate(fromRaw, 'start') : null;
    const to = toRaw ? parseOrganiserAnalyticsBoundaryDate(toRaw, 'end') : null;
    if (fromRaw && !from) {
      throw new Error('date_from must be a valid calendar date in DD-MM-YYYY format');
    }
    if (toRaw && !to) {
      throw new Error('date_to must be a valid calendar date in DD-MM-YYYY format');
    }
    if (from && to && from > to) {
      throw new Error('date_from must be on or before date_to');
    }

    const safeLimit = hasPagination
      ? Math.min(
          100,
          Math.max(1, Number.isFinite(limitNum) && limitNum > 0 ? limitNum : 10),
        )
      : undefined;
    const safePage = hasPagination
      ? Math.max(1, Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1)
      : undefined;
    const sortOrder: 'asc' | 'desc' = sort === 'desc' ? 'desc' : 'asc';

    const paymentDateFilter: { not: null; gte?: Date; lte?: Date } = { not: null };
    if (from) paymentDateFilter.gte = from;
    if (to) paymentDateFilter.lte = to;

    const searchTerm = typeof searchTrimmed === 'string' ? searchTrimmed.trim() : '';
    const ilikePattern =
      searchTerm.length > 0
        ? `%${searchTerm.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_')}%`
        : '';

    let refNumberMatchIds: number[] = [];
    if (searchTerm.length > 0) {
      const refRows = await prisma.$queryRaw<{ id: number }[]>`
          SELECT id FROM booking_record
          WHERE is_deleted = false
            AND booking_status = 'CONVERTED'
            AND product_id = ${productId}
            AND organization_id = ${req.organiser.organization_id}
            AND payment_date IS NOT NULL
            ${from ? Prisma.sql`AND payment_date >= ${from}` : Prisma.empty}
            ${to ? Prisma.sql`AND payment_date <= ${to}` : Prisma.empty}
            AND array_to_string(payment_reference_numbers, ' ') ILIKE ${ilikePattern} ESCAPE '\\'
        `;
      refNumberMatchIds = refRows.map(r => r.id);
    }

    const bookingRecordSearchFields = [
      'customer_name',
      'customer_email',
      'customer_phone',
      'user_name',
      'user_email',
      'user_username',
      'terminal_name',
      'terminal_code',
      'product_name',
      'product_sku',
      'product_type',
      'product_category',
      'product_business_unit_name',
      'product_location_name',
      'product_sub_location_name',
      'ticket_class_name',
      'ticket_type_name',
      'payment_mode_name',
      'payment_mode_code',
      'currency_name',
      'currency_code',
      'voucher_code',
      'voucher_name',
      'external_distributor_name',
      'sale_channel_name',
      'sale_channel_code',
      'price_card_name',
    ] as const;

    const searchOrBranches: Prisma.booking_recordWhereInput[] =
      searchTerm.length > 0
        ? [
            ...bookingRecordSearchFields.map(field => ({
              [field]: { contains: searchTrimmed },
            })),
            ...(refNumberMatchIds.length > 0 ? [{ id: { in: refNumberMatchIds } }] : []),
          ]
        : [];

    const recordWhere: Prisma.booking_recordWhereInput = {
      is_deleted: false,
      booking_status: 'CONVERTED',
      product_id: productId,
      ...(scheduleId != null ? { schedule_id: scheduleId } : {}),
      organization_id: req.organiser.organization_id,
      payment_date: paymentDateFilter,
      ...(searchOrBranches.length > 0 ? { OR: searchOrBranches } : {}),
    };

    const redeemedWhere: Prisma.booking_recordWhereInput = {
      ...recordWhere,
      is_redeemed: true,
    };

    const orderBy = { payment_date: sortOrder } as const;

    const [total, totalScan, records] = await Promise.all([
      prisma.booking_record.count({ where: recordWhere }),
      prisma.booking_record.count({ where: redeemedWhere }),
      prisma.booking_record.findMany({
        where: recordWhere,
        select: {
          id: true,
          transaction_id: true,
          reservation_id: true,
          det_status: true,
          det_order_id: true,
          det_barcode: true,
          det_section_code: true,
          det_section: true,
          last_printed_at: true,
          is_redeemed: true,
          redeemed_at: true,
          payment_date: true,
          payment_status: true,
          payment_mode_name: true,
          payment_reference_numbers: true,
          payment_gateway_names: true,
          user_name: true,
          terminal_name: true,
          terminal_type: true,
          source: true,
          customer_name: true,
          customer_email: true,
          customer_phone: true,
          customer_dob: true,
          customer_nationality: true,
          customer_address: true,
          customer_city: true,
          customer_country: true,
          customer_zip: true,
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
          schedule_end: true,
          screen_name: true,
          seat_name: true,
          seat_number: true,
          zone_name: true,
          gate_name: true,
          addon_names: true,
          product_business_unit_name: true,
          product_location_name: true,
          product_sub_location_name: true,
          booking_created_at: true,
          sale_channel_id: true,
          sale_channel_code: true,
          sale_channel_name: true,
          external_distributor_id: true,
          external_distributor_name: true,
          gift_card_applied: true,
          seat_chart_id: true,
          voucher_id: true,
          voucher_code: true,
          offer_applied: true,
        },
        orderBy,
        ...(hasPagination && safePage != null && safeLimit != null
          ? { skip: (safePage - 1) * safeLimit, take: safeLimit }
          : {}),
      }),
    ]);

    const data = records
    .filter(record => record.payment_date)
    .map(record => {
      const txnDate = record.payment_date!;
      const seatsLabel =`${record.seat_name ?? ''}${record.seat_number ?? ''}`;
      const now = new Date();

        return {
          ticket_no: record.id,
          booking_id: record.reservation_id,
          full_name: record.customer_name,
          nationality: record.customer_nationality,
          dob: record.customer_dob,
          email: record.customer_email,
          address: record.customer_address,
          city: record.customer_city,
          country: record.customer_country,
          postal_code: record.customer_zip,
          product_name: record.product_name,
          product_variant: record.ticket_class_name,
          ticket_price_base: Number(record.unit_price ?? 0),
          final_price: Number(record.total_price ?? 0),
          total_amount_booking: Number(record.total_price ?? 0),
          total_payment_base: Number(record.unit_price ?? 0),
          fulfillment_datetime: moment.utc(txnDate).format('DD-MM-YYYY HH:mm'),
          event_start_datetime: moment.utc(record.schedule_start).format('DD-MM-YYYY HH:mm'),
          event_end_datetime: moment.utc(record.schedule_end).format('DD-MM-YYYY HH:mm'),
          status_reason: resolveTicketStatusReason({
            is_redeemed: record.is_redeemed,
            schedule_end: record.schedule_end,
            is_refunded: record.payment_status === 'REFUNDED',
            now,
          }),
          last_printed_on: record.last_printed_at,
          last_valid_scan: record.redeemed_at,
          created_on: moment.utc(record.booking_created_at).format('DD-MM-YYYY HH:mm'),
          partner: '—',
          sales_channel:
            record.sale_channel_code === 'POS'
              ? record.sale_channel_name
              : record.sale_channel_code === 'THIRD_PARTY'
                ? record.external_distributor_name ?? '—'
                : '—',
          external_ticket_no: record.det_barcode,
          det_section: record.det_section,
          payment_mode: record.payment_mode_name ?? '—',
          wallet_type: record.gift_card_applied ? 'Gift Card' : '—',
          card_number: '—',
          offer_name: record.voucher_name ?? '—',
          screen_type: record.screen_name,
          seats: seatsLabel,
          is_redeemed: record.is_redeemed,
          zone_name: record.zone_name,
          voucher_type: record.voucher_type,
          voucher_id: record.voucher_id,
          voucher_code: record.voucher_code,
          offer_applied: record.offer_applied
        };
      });

    if (!layoutId) {
      throw new Error('No screen layout is configured for analytics capacity lookup');
    }

    const baseCapacityWhere: Prisma.screen_layout_capacityWhereInput = {
      screen_layout_id: layoutId,
      is_deleted: false,
      is_active: true,
    };

    let capacityWhere: Prisma.screen_layout_capacityWhereInput;

    if (scheduleId != null) {
      const scheduleSpecificCount = await prisma.screen_layout_capacity.count({
        where: {
          ...baseCapacityWhere,
          schedule_id: scheduleId,
        },
      });

      capacityWhere =
        scheduleSpecificCount > 0
          ? {
              ...baseCapacityWhere,
              schedule_id: scheduleId,
            }
          : {
              ...baseCapacityWhere,
              schedule_id: null,
            };
    } else {
      capacityWhere = {
        ...baseCapacityWhere,
        schedule_id: null,
      };
    }

    const capacitySummary = await prisma.screen_layout_capacity.aggregate({
      where: capacityWhere,
      _sum: {
        capacity: true,
      },
    });

    const capacityByClass = await prisma.screen_layout_capacity.groupBy({
      by: ['ticket_class_id'],
      where: capacityWhere,
      _sum: {
        capacity: true,
      },
    });

    const scannedByClass = await prisma.booking_record.groupBy({
      by: ['ticket_class_name'],
      where: {
        ...recordWhere,
        is_redeemed: true,
      },
      _count: {
        _all: true,
      },
    });

    const ticketClassIds = capacityByClass.map(item => item.ticket_class_id);

    const ticketClasses = ticketClassIds.length
      ? await prisma.ticket_class.findMany({
          where: {
            id: { in: ticketClassIds },
          },
          select: {
            id: true,
            name: true,
          },
        })
      : [];

    const ticketClassNameMap = new Map(
      ticketClasses.map(item => [item.id, item.name]),
    );

    const scannedByClassMap = new Map(
      scannedByClass.map(item => [item.ticket_class_name ?? 'Unknown', item._count._all]),
    );

    const classSummary = capacityByClass.map(item => {
      const className = ticketClassNameMap.get(item.ticket_class_id) ?? 'Unknown';

      return {
        ticket_class_id: item.ticket_class_id,
        ticket_class_name: className,
        total_available: item._sum.capacity ?? 0,
        total_scanned: scannedByClassMap.get(className) ?? 0,
      };
    });

    return {
      event: {
        id: event.id,
        name: event.name,
        sku: event.sku,
        slug: event.slug,
        business_unit_id: event.business_unit_id,
        total_capacity: capacitySummary._sum.capacity ?? 0,
        total_scan: totalScan,
        class_summary: classSummary,
      },
      date_from,
      date_to,
      ...(hasPagination && safePage != null && safeLimit != null
        ? { page: safePage, limit: safeLimit }
        : {}),
      sort: sortOrder,
      total,
      data,
    };
  }

  async getOrganiserRevenue(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
    if (!req.organiser) {
      throw new Error('The organiser is not authenticated');
    }

    const { date_from, date_to } = req.query as {
      date_from: string;
      date_to: string;
    };

    const from = parseOrganiserAnalyticsBoundaryDate(String(date_from).trim(), 'start');
    const to = parseOrganiserAnalyticsBoundaryDate(String(date_to).trim(), 'end');
    if (!from) {
      throw new Error('date_from must be a valid calendar date in DD-MM-YYYY format');
    }
    if (!to) {
      throw new Error('date_to must be a valid calendar date in DD-MM-YYYY format');
    }
    if (from > to) {
      throw new Error('date_from must be on or before date_to');
    }

    type RevenueAggregateRow = {
      day: Date;
      orders_paid: bigint;
      ticket_totals: bigint;
      sales_aed: Prisma.Decimal | number | string;
    };

    const aggregateRows = await prisma.$queryRaw<RevenueAggregateRow[]>`
      SELECT
        (payment_date AT TIME ZONE 'UTC')::date AS day,
        COUNT(
          DISTINCT COALESCE(transaction_id::text, reservation_id)
        )::bigint AS orders_paid,
        COALESCE(SUM(quantity), 0)::bigint AS ticket_totals,
        COALESCE(SUM(total_price), 0) AS sales_aed
      FROM booking_record
      WHERE is_deleted = false
        AND booking_status = 'CONVERTED'
        AND payment_status = 'PAID'
        AND payment_date IS NOT NULL
        AND organization_id = ${req.organiser.organization_id}
        AND product_type = 'EVENT'
        AND payment_date >= ${from}
        AND payment_date <= ${to}
      GROUP BY (payment_date AT TIME ZONE 'UTC')::date
      ORDER BY day ASC
    `;

    const aggregateByDay = new Map(
      aggregateRows.map(row => {
        const dayKey = moment.utc(row.day).format('YYYY-MM-DD');
        return [
          dayKey,
          {
            orders_paid: Number(row.orders_paid),
            ticket_totals: Number(row.ticket_totals),
            sales_aed: Number(row.sales_aed),
          },
        ];
      }),
    );

    const data: Array<{
      date: string;
      orders_paid: number;
      ticket_totals: number;
      sales_aed: number;
      avg_ticket_rate: number;
      avg_transaction_rate: number;
      avg_tickets_per_transaction: number;
    }> = [];

    const cursor = moment.utc(from).startOf('day');
    const end = moment.utc(to).startOf('day');
    while (cursor.isSameOrBefore(end, 'day')) {
      const dayKey = cursor.format('YYYY-MM-DD');
      const metrics = aggregateByDay.get(dayKey) ?? {
        orders_paid: 0,
        ticket_totals: 0,
        sales_aed: 0,
      };

      const ordersPaid = metrics.orders_paid;
      const ticketTotals = metrics.ticket_totals;
      const salesAed = metrics.sales_aed;

      data.push({
        date: cursor.format(ORGANISER_ANALYTICS_DATE_FORMAT),
        orders_paid: ordersPaid,
        ticket_totals: ticketTotals,
        sales_aed: Number(salesAed.toFixed(2)),
        avg_ticket_rate:
          ticketTotals > 0 ? Number((salesAed / ticketTotals).toFixed(2)) : 0,
        avg_transaction_rate:
          ordersPaid > 0 ? Number((salesAed / ordersPaid).toFixed(2)) : 0,
        avg_tickets_per_transaction:
          ordersPaid > 0 ? Number((ticketTotals / ordersPaid).toFixed(2)) : 0,
      });

      cursor.add(1, 'day');
    }

    return {
      date_from,
      date_to,
      data,
    };
  }

  async getOrganiserSales(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
    if (!req.organiser) {
      throw new Error('The organiser is not authenticated');
    }

    const { type, date_from, date_to, product_id } = req.query as unknown as {
      type: 'ticket' | 'zone';
      date_from: string;
      date_to: string;
      product_id?: number | string;
    };

    const productId =
      product_id != null && String(product_id).trim() !== ''
        ? Number(product_id)
        : undefined;

    if (productId != null && (!Number.isInteger(productId) || productId <= 0)) {
      throw new Error('product_id must be a positive integer when provided');
    }

    const from = parseOrganiserAnalyticsBoundaryDate(String(date_from).trim(), 'start');
    const to = parseOrganiserAnalyticsBoundaryDate(String(date_to).trim(), 'end');
    if (!from) {
      throw new Error('date_from must be a valid calendar date in DD-MM-YYYY format');
    }
    if (!to) {
      throw new Error('date_to must be a valid calendar date in DD-MM-YYYY format');
    }
    if (from > to) {
      throw new Error('date_from must be on or before date_to');
    }

    let event: {
      id: number;
      name: string;
      sku: string | null;
      slug: string | null;
    } | null = null;

    if (productId != null) {
      const foundEvent = await prisma.product.findFirst({
        where: {
          id: productId,
          is_deleted: false,
          product_type: 'EVENT',
          status: { in: ORGANISER_EVENT_PRODUCT_STATUSES },
          organization_id: req.organiser.organization_id,
        },
        select: {
          id: true,
          name: true,
          sku: true,
          slug: true,
        },
      });

      if (!foundEvent) {
        throw new Error('Event was not found for this organization');
      }

      event = foundEvent;
    }

    const baseFilters = Prisma.sql`
      is_deleted = false
      AND booking_status = 'CONVERTED'
      AND payment_status = 'PAID'
      AND payment_date IS NOT NULL
      AND organization_id = ${req.organiser.organization_id}
      AND product_type = 'EVENT'
      AND payment_date >= ${from}
      AND payment_date <= ${to}
      ${productId != null ? Prisma.sql`AND product_id = ${productId}` : Prisma.empty}
    `;

    if (type === 'ticket') {
      type TicketSalesRow = {
        ticket_class: string;
        ticket_type: string;
        qty_sold: bigint;
        total_ticket_aed: Prisma.Decimal | number | string;
      };

      const rows = await prisma.$queryRaw<TicketSalesRow[]>`
        SELECT
          COALESCE(NULLIF(TRIM(ticket_class_name), ''), 'Unknown') AS ticket_class,
          COALESCE(NULLIF(TRIM(ticket_type_name), ''), 'Unknown') AS ticket_type,
          COALESCE(SUM(quantity), 0)::bigint AS qty_sold,
          COALESCE(SUM(total_price), 0) AS total_ticket_aed
        FROM booking_record
        WHERE ${baseFilters}
        GROUP BY
          COALESCE(NULLIF(TRIM(ticket_class_name), ''), 'Unknown'),
          COALESCE(NULLIF(TRIM(ticket_type_name), ''), 'Unknown')
        ORDER BY ticket_class ASC, ticket_type ASC
      `;

      const ticketClassMap = new Map<
        string,
        Array<{
          ticket_type: string;
          qty_sold: number;
          total_ticket_aed: number;
        }>
      >();

      for (const row of rows) {
        const ticketTypes = ticketClassMap.get(row.ticket_class) ?? [];
        ticketTypes.push({
          ticket_type: row.ticket_type,
          qty_sold: Number(row.qty_sold),
          total_ticket_aed: Number(Number(row.total_ticket_aed).toFixed(2)),
        });
        ticketClassMap.set(row.ticket_class, ticketTypes);
      }

      return {
        product: event,
        type,
        date_from,
        date_to,
        data: [...ticketClassMap.entries()].map(([ticket_class, ticket_types]) => ({
          ticket_class,
          ticket_types,
        })),
      };
    }

    type ZoneSalesRow = {
      zone: string;
      qty_sold: bigint;
      total_ticket_aed: Prisma.Decimal | number | string;
    };

    const rows = await prisma.$queryRaw<ZoneSalesRow[]>`
      SELECT
        COALESCE(NULLIF(TRIM(zone_name), ''), 'Unknown') AS zone,
        COALESCE(SUM(quantity), 0)::bigint AS qty_sold,
        COALESCE(SUM(total_price), 0) AS total_ticket_aed
      FROM booking_record
      WHERE ${baseFilters}
      GROUP BY COALESCE(NULLIF(TRIM(zone_name), ''), 'Unknown')
      ORDER BY zone ASC
    `;

    return {
      product: event,
      type,
      date_from,
      date_to,
      data: rows.map(row => ({
        zone: row.zone,
        qty_sold: Number(row.qty_sold),
        total_ticket_aed: Number(Number(row.total_ticket_aed).toFixed(2)),
      })),
    };
  }

  async getOrganiserChannels(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
    if (!req.organiser) {
      throw new Error('The organiser is not authenticated');
    }

    const { date_from, date_to, product_id } = req.query as unknown as {
      date_from: string;
      date_to: string;
      product_id?: number | string;
    };

    const productId =
      product_id != null && String(product_id).trim() !== ''
        ? Number(product_id)
        : undefined;

    if (productId != null && (!Number.isInteger(productId) || productId <= 0)) {
      throw new Error('product_id must be a positive integer when provided');
    }

    const from = parseOrganiserAnalyticsBoundaryDate(String(date_from).trim(), 'start');
    const to = parseOrganiserAnalyticsBoundaryDate(String(date_to).trim(), 'end');
    if (!from) {
      throw new Error('date_from must be a valid calendar date in DD-MM-YYYY format');
    }
    if (!to) {
      throw new Error('date_to must be a valid calendar date in DD-MM-YYYY format');
    }
    if (from > to) {
      throw new Error('date_from must be on or before date_to');
    }

    let event: {
      id: number;
      name: string;
      sku: string | null;
      slug: string | null;
    } | null = null;

    if (productId != null) {
      const foundEvent = await prisma.product.findFirst({
        where: {
          id: productId,
          is_deleted: false,
          product_type: 'EVENT',
          status: { in: ORGANISER_EVENT_PRODUCT_STATUSES },
          organization_id: req.organiser.organization_id,
        },
        select: {
          id: true,
          name: true,
          sku: true,
          slug: true,
        },
      });

      if (!foundEvent) {
        throw new Error('Event was not found for this organization');
      }

      event = foundEvent;
    }

    const baseFilters = Prisma.sql`
      is_deleted = false
      AND booking_status = 'CONVERTED'
      AND payment_status = 'PAID'
      AND payment_date IS NOT NULL
      AND organization_id = ${req.organiser.organization_id}
      AND product_type = 'EVENT'
      AND payment_date >= ${from}
      AND payment_date <= ${to}
      ${productId != null ? Prisma.sql`AND product_id = ${productId}` : Prisma.empty}
    `;

    type PosChannelRow = {
      qty_sold: bigint;
      total_ticket_aed: Prisma.Decimal | number | string;
    };

    type ThirdPartyChannelRow = {
      distributor: string;
      qty_sold: bigint;
      total_ticket_aed: Prisma.Decimal | number | string;
    };

    const [posRows, thirdPartyRows] = await Promise.all([
      prisma.$queryRaw<PosChannelRow[]>`
        SELECT
          COALESCE(SUM(quantity), 0)::bigint AS qty_sold,
          COALESCE(SUM(total_price), 0) AS total_ticket_aed
        FROM booking_record
        WHERE ${baseFilters}
          AND sale_channel_code = 'POS'
      `,
      prisma.$queryRaw<ThirdPartyChannelRow[]>`
        SELECT
          COALESCE(NULLIF(TRIM(external_distributor_name), ''), 'Unknown') AS distributor,
          COALESCE(SUM(quantity), 0)::bigint AS qty_sold,
          COALESCE(SUM(total_price), 0) AS total_ticket_aed
        FROM booking_record
        WHERE ${baseFilters}
          AND sale_channel_code = 'THIRD_PARTY'
        GROUP BY COALESCE(NULLIF(TRIM(external_distributor_name), ''), 'Unknown')
        ORDER BY distributor ASC
      `,
    ]);

    const posMetrics = posRows[0] ?? { qty_sold: 0n, total_ticket_aed: 0 };

    const data: Array<
      | {
          channel: 'POS';
          qty_sold: number;
          total_ticket_aed: number;
        }
      | {
          channel: 'Third Party';
          distributors: Array<{
            distributor: string;
            qty_sold: number;
            total_ticket_aed: number;
          }>;
        }
    > = [
      {
        channel: 'POS',
        qty_sold: Number(posMetrics.qty_sold),
        total_ticket_aed: Number(Number(posMetrics.total_ticket_aed).toFixed(2)),
      },
      {
        channel: 'Third Party',
        distributors: thirdPartyRows.map(row => ({
          distributor: row.distributor,
          qty_sold: Number(row.qty_sold),
          total_ticket_aed: Number(Number(row.total_ticket_aed).toFixed(2)),
        })),
      },
    ];

    return {
      product: event,
      date_from,
      date_to,
      data,
    };
  }

  async getOrganiserOccupancy(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }
    if (!req.organiser) {
      throw new Error('The organiser is not authenticated');
    }

    const { date_from, date_to, product_id, schedule_id } = req.query as unknown as {
      date_from: string;
      date_to: string;
      product_id?: number | string;
      schedule_id?: number | string;
    };

    const productId =
      product_id != null && String(product_id).trim() !== ''
        ? Number(product_id)
        : undefined;
    const scheduleId =
      schedule_id != null && String(schedule_id).trim() !== ''
        ? Number(schedule_id)
        : undefined;

    if (productId != null && (!Number.isInteger(productId) || productId <= 0)) {
      throw new Error('product_id must be a positive integer when provided');
    }
    if (scheduleId != null && (!Number.isInteger(scheduleId) || scheduleId <= 0)) {
      throw new Error('schedule_id must be a positive integer when provided');
    }

    const from = parseOrganiserAnalyticsBoundaryDate(String(date_from).trim(), 'start');
    const to = parseOrganiserAnalyticsBoundaryDate(String(date_to).trim(), 'end');
    if (!from) {
      throw new Error('date_from must be a valid calendar date in DD-MM-YYYY format');
    }
    if (!to) {
      throw new Error('date_to must be a valid calendar date in DD-MM-YYYY format');
    }
    if (from > to) {
      throw new Error('date_from must be on or before date_to');
    }

    let event: {
      id: number;
      name: string;
      sku: string | null;
      slug: string | null;
      default_layout_id: number | null;
    } | null = null;

    let layoutId: number | null = null;

    if (productId != null) {
      const foundEvent = await prisma.product.findFirst({
        where: {
          id: productId,
          is_deleted: false,
          product_type: 'EVENT',
          status: { in: ORGANISER_EVENT_PRODUCT_STATUSES },
          organization_id: req.organiser.organization_id,
        },
        select: {
          id: true,
          name: true,
          sku: true,
          slug: true,
          default_layout_id: true,
        },
      });

      if (!foundEvent) {
        throw new Error('Event was not found for this organization');
      }

      event = foundEvent;
      layoutId = foundEvent.default_layout_id ?? null;

      if (scheduleId != null) {
        const eventConfig = await prisma.event_config.findFirst({
          where: {
            product_id: productId,
            schedule_id: scheduleId,
            is_deleted: false,
          },
          select: {
            layout_id: true,
          },
        });

        if (eventConfig?.layout_id) {
          layoutId = eventConfig.layout_id;
        }
      }
    }

    const bookingFilters = Prisma.sql`
      is_deleted = false
      AND booking_status = 'CONVERTED'
      AND payment_date IS NOT NULL
      AND organization_id = ${req.organiser.organization_id}
      AND product_type = 'EVENT'
      AND payment_date >= ${from}
      AND payment_date <= ${to}
      ${productId != null ? Prisma.sql`AND product_id = ${productId}` : Prisma.empty}
      ${scheduleId != null ? Prisma.sql`AND schedule_id = ${scheduleId}` : Prisma.empty}
    `;

    type BookingZoneRow = {
      map_zone: string;
      tickets_sold: bigint;
      paid_ticket: bigint;
      complimentary_tickets: bigint;
      upsells_sold: bigint;
    };

    const bookingRows = await prisma.$queryRaw<BookingZoneRow[]>`
      SELECT
        COALESCE(
          NULLIF(TRIM(zone_name), ''),
          NULLIF(TRIM(ticket_class_name), ''),
          'Unknown'
        ) AS map_zone,
        COALESCE(SUM(quantity), 0)::bigint AS tickets_sold,
        COALESCE(
          SUM(
            CASE
              WHEN payment_status = 'PAID'
                AND COALESCE(payment_mode_code, '') <> 'COMPLIMENTARY'
              THEN quantity
              ELSE 0
            END
          ),
          0
        )::bigint AS paid_ticket,
        COALESCE(
          SUM(
            CASE
              WHEN payment_mode_code = 'COMPLIMENTARY'
                OR COALESCE(unit_price, 0) = 0
              THEN quantity
              ELSE 0
            END
          ),
          0
        )::bigint AS complimentary_tickets,
        COALESCE(
          SUM(
            CASE WHEN is_addon_purchased = true THEN quantity ELSE 0 END
          ),
          0
        )::bigint AS upsells_sold
      FROM booking_record
      WHERE ${bookingFilters}
      GROUP BY COALESCE(
        NULLIF(TRIM(zone_name), ''),
        NULLIF(TRIM(ticket_class_name), ''),
        'Unknown'
      )
    `;

    type ReservedZoneRow = {
      map_zone: string;
      reserved: bigint;
    };

    const reservedRows = await prisma.$queryRaw<ReservedZoneRow[]>`
      SELECT
        COALESCE(NULLIF(TRIM(ri.zone_name), ''), NULLIF(TRIM(tc.name), ''), 'Unknown') AS map_zone,
        COALESCE(SUM(ri.quantity), 0)::bigint AS reserved
      FROM reservation_item ri
      INNER JOIN reservation r ON r.id = ri.reservation_id
      INNER JOIN product p ON p.id = ri.product_id
      LEFT JOIN ticket_class tc ON tc.id = ri.ticket_class_id
      WHERE ri.is_deleted = false
        AND r.is_deleted = false
        AND r.status = 'ACTIVE'
        AND ri.product_type = 'EVENT'
        AND p.organization_id = ${req.organiser.organization_id}
        AND p.is_deleted = false
        ${productId != null ? Prisma.sql`AND ri.product_id = ${productId}` : Prisma.empty}
        ${scheduleId != null ? Prisma.sql`AND ri.schedule_id = ${scheduleId}` : Prisma.empty}
      GROUP BY COALESCE(NULLIF(TRIM(ri.zone_name), ''), NULLIF(TRIM(tc.name), ''), 'Unknown')
    `;

    const capacityMap = new Map<string, number>();

    if (layoutId != null) {
      const useScheduleSeats =
        scheduleId != null
          ? (await prisma.seats.count({
              where: {
                screen_layout_id: layoutId,
                is_deleted: false,
                schedule_id: scheduleId,
              },
            })) > 0
          : false;

      type SeatCapacityRow = { map_zone: string; capacity: bigint };

      const seatCapacityRows = await prisma.$queryRaw<SeatCapacityRow[]>`
        SELECT
          COALESCE(NULLIF(TRIM(zone_name), ''), 'Unknown') AS map_zone,
          COUNT(*)::bigint AS capacity
        FROM seats
        WHERE screen_layout_id = ${layoutId}
          AND is_deleted = false
          AND is_active = true
          AND zone_name IS NOT NULL
          AND TRIM(zone_name) <> ''
          ${
            scheduleId != null
              ? useScheduleSeats
                ? Prisma.sql`AND schedule_id = ${scheduleId}`
                : Prisma.sql`AND schedule_id IS NULL`
              : Prisma.sql`AND schedule_id IS NULL`
          }
        GROUP BY COALESCE(NULLIF(TRIM(zone_name), ''), 'Unknown')
      `;

      for (const row of seatCapacityRows) {
        capacityMap.set(row.map_zone, Number(row.capacity));
      }

      if (capacityMap.size === 0) {
        const baseCapacityWhere: Prisma.screen_layout_capacityWhereInput = {
          screen_layout_id: layoutId,
          is_deleted: false,
          is_active: true,
        };

        let capacityWhere: Prisma.screen_layout_capacityWhereInput = baseCapacityWhere;

        if (scheduleId != null) {
          const scheduleSpecificCount = await prisma.screen_layout_capacity.count({
            where: {
              ...baseCapacityWhere,
              schedule_id: scheduleId,
            },
          });

          capacityWhere =
            scheduleSpecificCount > 0
              ? { ...baseCapacityWhere, schedule_id: scheduleId }
              : { ...baseCapacityWhere, schedule_id: null };
        } else {
          capacityWhere = { ...baseCapacityWhere, schedule_id: null };
        }

        const capacityByClass = await prisma.screen_layout_capacity.groupBy({
          by: ['ticket_class_id'],
          where: capacityWhere,
          _sum: {
            capacity: true,
          },
        });

        const ticketClassIds = capacityByClass.map(item => item.ticket_class_id);
        const ticketClasses = ticketClassIds.length
          ? await prisma.ticket_class.findMany({
              where: { id: { in: ticketClassIds } },
              select: { id: true, name: true },
            })
          : [];

        const ticketClassNameMap = new Map(ticketClasses.map(item => [item.id, item.name]));

        for (const item of capacityByClass) {
          const mapZone = ticketClassNameMap.get(item.ticket_class_id) ?? 'Unknown';
          capacityMap.set(mapZone, item._sum.capacity ?? 0);
        }
      }
    }

    const reservedMap = new Map(
      reservedRows.map(row => [row.map_zone, Number(row.reserved)]),
    );

    const zoneKeys = new Set<string>([
      ...capacityMap.keys(),
      ...bookingRows.map(row => row.map_zone),
      ...reservedMap.keys(),
    ]);

    const rows = [...zoneKeys]
      .sort((a, b) => a.localeCompare(b))
      .map(mapZone => {
        const capacity = capacityMap.get(mapZone) ?? 0;
        const booking = bookingRows.find(row => row.map_zone === mapZone);
        const ticketsSold = Number(booking?.tickets_sold ?? 0);
        const paidTicket = Number(booking?.paid_ticket ?? 0);
        const complimentaryTickets = Number(booking?.complimentary_tickets ?? 0);
        const upsellsSold = Number(booking?.upsells_sold ?? 0);
        const reserved = reservedMap.get(mapZone) ?? 0;
        const availableSeats = Math.max(0, capacity - ticketsSold);

        return {
          map_zone: mapZone,
          capacity,
          tickets_sold: ticketsSold,
          available_seats: availableSeats,
          upsells_sold: upsellsSold,
          reserved,
          paid_ticket: paidTicket,
          complimentary_tickets: complimentaryTickets,
          occupancy_percent: calcOccupancyPercent(ticketsSold, capacity),
        };
      });

    const totalCapacity = rows.reduce((sum, row) => sum + row.capacity, 0);
    const totalTicketsSold = rows.reduce((sum, row) => sum + row.tickets_sold, 0);
    const totalAvailableSeats = rows.reduce((sum, row) => sum + row.available_seats, 0);
    const totalUpsellsSold = rows.reduce((sum, row) => sum + row.upsells_sold, 0);
    const totalReserved = rows.reduce((sum, row) => sum + row.reserved, 0);
    const totalPaidTicket = rows.reduce((sum, row) => sum + row.paid_ticket, 0);
    const totalComplimentaryTickets = rows.reduce(
      (sum, row) => sum + row.complimentary_tickets,
      0,
    );

    const data = [
      ...rows,
      {
        map_zone: 'Total',
        capacity: totalCapacity,
        tickets_sold: totalTicketsSold,
        available_seats: totalAvailableSeats,
        upsells_sold: totalUpsellsSold,
        reserved: totalReserved,
        paid_ticket: totalPaidTicket,
        complimentary_tickets: totalComplimentaryTickets,
        occupancy_percent: calcOccupancyPercent(totalTicketsSold, totalCapacity),
      },
    ];

    return {
      product: event
        ? {
            id: event.id,
            name: event.name,
            sku: event.sku,
            slug: event.slug,
          }
        : null,
      date_from,
      date_to,
      ...(scheduleId != null ? { schedule_id: scheduleId } : {}),
      data,
    };
  }
}
