import { config } from '@/config/env';
import { prisma } from '@/config/prisma';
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
    const { date_from, date_to, limit, page, sort, search } = req.query as {
      date_from?: string;
      date_to?: string;
      limit: string;
      page: string;
      sort: 'asc' | 'desc';
      search?: string;
    };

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
      },
    });

    if (!event) {
      throw new Error('Event was not found for this organiser');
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
      organization_id: req.organiser.organization_id,
      payment_date: paymentDateFilter,
      ...(searchOrBranches.length > 0 ? { OR: searchOrBranches } : {}),
    };

    const orderBy = { payment_date: sortOrder } as const;

    const [total, records] = await Promise.all([
      prisma.booking_record.count({ where: recordWhere }),
      prisma.booking_record.findMany({
        where: recordWhere,
        select: {
          id: true,
          transaction_id: true,
          reservation_id: true,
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
          seat_name: true,
          seat_number: true,
          zone_name: true,
          gate_name: true,
          addon_names: true,
          product_business_unit_name: true,
          product_location_name: true,
          product_sub_location_name: true,
          booking_created_at: true,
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
        const seatsLabel =
          [
            record.zone_name,
            `${record.seat_name ?? ''}${record.seat_number ?? ''}`,
            record.gate_name,
          ]
            .filter(Boolean)
            .join(' - ') || '—';

        return {
          ticket_no: record.id,
          booking_id: record.reservation_id,
          first_name: '—',
          last_name: '—',
          full_name: record.customer_name,
          nationality: '—',
          dob: '—',
          email: record.customer_email,
          address_1: '—',
          address_2: '—',
          city: '—',
          country: '—',
          county: '—',
          postal_code: '—',
          product_name: record.product_name,
          product_variant: record.ticket_class_name,
          visitor_category: '—',
          ticket_price_base: Number(record.unit_price ?? 0),
          final_price: Number(record.total_price ?? 0),
          total_amount_booking: Number(record.total_price ?? 0),
          total_payment_base: Number(record.unit_price ?? 0),
          fulfillment_datetime: moment.utc(txnDate).format('DD-MM-YYYY HH:mm'),
          event_start_datetime: moment.utc(record.schedule_start).format('DD-MM-YYYY HH:mm'),
          event_end_datetime: moment.utc(record.schedule_end).format('DD-MM-YYYY HH:mm'),
          status_reason: '—',
          last_printed_on: '—',
          last_valid_scan: '—',
          created_on: moment.utc(record.booking_created_at).format('DD-MM-YYYY HH:mm'),
          ticket_generation_method: '—',
          partner: '—',
          sales_channel: '—',
          external_ticket_no: '—',
          payment_mode: record.payment_mode_name ?? '—',
          wallet_type: '—',
          card_number: '—',
          offer_name: record.voucher_name ?? '—',
          screen_type: '—',
          seats: seatsLabel,
        };
      });

    return {
      event: {
        id: event.id,
        name: event.name,
        sku: event.sku,
        slug: event.slug,
        business_unit_id: event.business_unit_id,
      },
      date_from,
      date_to,
      page: safePage,
      limit: safeLimit,
      sort: sortOrder,
      total,
      data,
    };
  }
}
