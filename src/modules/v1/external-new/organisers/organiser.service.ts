import { config } from '@/config/env';
import { prisma } from '@/config/prisma';
import { logger, secureLogger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import type { ExternalRequest } from '@/middleware/externalAuth';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import moment from 'moment';
import { Prisma } from '@prisma/client';

const ORGANISER_ANALYTICS_DATE_FORMAT = 'DD-MM-YYYY';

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

type OrganiserLogContext = {
  operation: string;
  distributorId?: number;
  organiserId?: number;
  productId?: number;
  identifier?: string;
};

function logOrganiserFetched(ctx: OrganiserLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'external_organiser_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.organiserId != null ? { organiserId: ctx.organiserId } : {}),
      ...(ctx.productId != null ? { productId: ctx.productId } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'External organiser fetched',
  );
}

function logOrganiserFailed(ctx: OrganiserLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_organiser_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.organiserId != null ? { organiserId: ctx.organiserId } : {}),
      ...(ctx.productId != null ? { productId: ctx.productId } : {}),
      err: error,
    },
    'External organiser failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'organiser.service',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.organiserId != null ? { organiserId: ctx.organiserId } : {}),
    ...(ctx.productId != null ? { productId: ctx.productId } : {}),
  });
}

export class OrganiserService {
  async loginOrganiser(req: ExternalRequest) {
    const { username } = req.body as { username: string; password: string };
    const ctx: OrganiserLogContext = {
      operation: 'loginOrganiser',
      distributorId: req.distributor?.id,
      identifier: String(username ?? '').trim().toLowerCase() || undefined,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { password } = req.body as { username: string; password: string };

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
    if (roleName !== 'organiser') {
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

    secureLogger.info(
      {
        type: 'auth_login_success',
        module: 'external',
        operation: 'loginOrganiser',
        distributorId: ctx.distributorId,
        userId: user.id,
        role: user.role?.name,
      },
      'Login successful',
    );

    return { token, user: transformedUser };
    } catch (error) {
      secureLogger.warn(
        {
          type: 'auth_login_failed',
          module: 'external',
          operation: 'loginOrganiser',
          distributorId: ctx.distributorId,
          identifier: ctx.identifier,
        },
        'Login failed',
      );
      void capturePosthogException(error, {
        module: 'external',
        source: 'organiser.service',
        operation: 'loginOrganiser',
        distributorId: ctx.distributorId,
        identifier: ctx.identifier,
      });
      throw error;
    }
  }

  async getOrganiserProducts(req: ExternalRequest) {
    const ctx: OrganiserLogContext = {
      operation: 'getOrganiserProducts',
      distributorId: req.distributor?.id,
      organiserId: req.organiser?.id,
    };

    try {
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
      status: 'PUBLISHED' as const,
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

    const result = {
      page: safePage,
      limit: safeLimit,
      sort: sortOrder,
      total,
      total_pages: Math.ceil(total / safeLimit),
      data: events,
    };

    logOrganiserFetched(ctx, events.length);
    return result;
    } catch (error) {
      logOrganiserFailed(ctx, error);
      throw error;
    }
  }

  async getOrganiserAnalytics(req: ExternalRequest, productId: number) {
    const ctx: OrganiserLogContext = {
      operation: 'getOrganiserAnalytics',
      distributorId: req.distributor?.id,
      organiserId: req.organiser?.id,
      productId,
    };

    try {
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

    const limitNum = limit != null && limit !== '' ? Number(limit) : 10;
    const pageNum = page != null && page !== '' ? Number(page) : 1;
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
        status: 'PUBLISHED',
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

    const safeLimit = Math.min(
      100,
      Math.max(1, Number.isFinite(limitNum) && limitNum > 0 ? limitNum : 10),
    );
    const safePage = Math.max(1, Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1);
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
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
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

    const result = {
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
      page: safePage,
      limit: safeLimit,
      sort: sortOrder,
      total,
      data,
    };

    logOrganiserFetched(ctx, data.length);
    return result;
    } catch (error) {
      logOrganiserFailed(ctx, error);
      throw error;
    }
  }
}
