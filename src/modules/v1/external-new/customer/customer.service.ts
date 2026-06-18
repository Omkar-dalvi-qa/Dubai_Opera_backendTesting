import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { generateUuidV7 } from '@/utils/entity-id';
import moment from 'moment-timezone';
import { Prisma, product_status, product_type } from '@prisma/client';
import type {
  CustomerBookingHistoryItem,
  CustomerBookingHistoryRecord,
  CustomerBookingHistoryResponse,
} from './customer.types';
import { resolveTranslationLanguageId } from '../utils/common';

const bookingService = new BookingService();
const BOOKING_HISTORY_TIMEZONE = 'Asia/Dubai';

type CustomerLogContext = {
  operation: string;
  distributorId?: number;
};

function logCustomerSuccess(
  ctx: CustomerLogContext,
  type: 'external_customer_fetched' | 'external_customer_updated',
  resultCount?: number,
): void {
  logger.info(
    {
      type,
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(resultCount != null ? { resultCount } : {}),
    },
    type === 'external_customer_updated' ? 'External customer updated' : 'External customer fetched',
  );
}

function logCustomerFailed(ctx: CustomerLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_customer_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      err: error,
    },
    'External customer failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'customer.service',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
  });
}

function getBookingGroupKey(record: CustomerBookingHistoryRecord): string {
  return record.order_number?.trim() || record.reservation_id;
}

function formatBookingDateTime(scheduleStart: Date | null): string {
  if (!scheduleStart) {
    return '—';
  }
  return moment(scheduleStart).tz(BOOKING_HISTORY_TIMEZONE).format('MMMM D, YYYY • h:mm A');
}

function formatSeatsGroup(records: CustomerBookingHistoryRecord[]): string {
  const byClass = new Map<string, string[]>();

  for (const record of records) {
    const klass = String(record.ticket_class_name ?? 'Regular').trim() || 'Regular';
    const seatLabel =
      `${String(record.seat_name ?? '').trim()}${String(record.seat_number ?? '').trim()}`.trim();
    if (!seatLabel) continue;

    const existing = byClass.get(klass);
    if (existing) existing.push(seatLabel);
    else byClass.set(klass, [seatLabel]);
  }

  if (byClass.size === 0) {
    return '—';
  }

  return [...byClass.entries()].map(([klass, seats]) => `${klass} - ${seats.join(',')}`).join('\n');
}

function groupBookingHistoryRecords(
  records: CustomerBookingHistoryRecord[],
): CustomerBookingHistoryItem[] {
  const grouped = new Map<string, CustomerBookingHistoryRecord[]>();

  for (const record of records) {
    const key = getBookingGroupKey(record);
    const existing = grouped.get(key);
    if (existing) {
      existing.push(record);
    } else {
      grouped.set(key, [record]);
    }
  }

  return [...grouped.values()]
    .map(groupRecords => {
      const first = groupRecords[0];
      if (!first) {
        return null;
      }
      const totalPrice = groupRecords.reduce(
        (sum, record) => sum + Number(record.total_price ?? 0),
        0,
      );
      const currencySymbol = first.currency_symbol ?? first.currency_code ?? 'AED';
      const seatNumbers = groupRecords
        .map(record => {
          const klass = String(record.ticket_class_name ?? 'Regular').trim() || 'Regular';
          const seatLabel =
            `${String(record.seat_name ?? '').trim()}${String(record.seat_number ?? '').trim()}`.trim();
          if (!seatLabel) return '';
          return `${klass}-${seatLabel}`;
        })
        .filter(Boolean);

      return {
        order_number: first.order_number,
        reservation_id: first.reservation_id,
        transaction_id: first.transaction_id,
        event_title: first.product_name,
        date_time: formatBookingDateTime(first.schedule_start),
        schedule_start: first.schedule_start?.toISOString() ?? null,
        schedule_end: first.schedule_end?.toISOString() ?? null,
        seats: formatSeatsGroup(groupRecords),
        seat_numbers: seatNumbers,
        total_price: totalPrice,
        currency_code: first.currency_code,
        currency_symbol: first.currency_symbol,
        price_label: `${currencySymbol} ${totalPrice.toLocaleString('en-US', {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        })}`,
        booking_status: first.booking_status,
        ticket_count: groupRecords.length,
        booking_ids: groupRecords.map(record => record.id),
        event_thumbnail_url: first.event_thumbnail_url,
        venue: first.screen_name,
      };
    })
    .filter((booking): booking is CustomerBookingHistoryItem => booking != null);
}

export class CustomerService {
  async upsertCustomer(
    req: ExternalRequest,
    payload: {
      first_name: string;
      last_name: string;
      mobile: string;
      email: string;
      emaar_id: string;
    },
  ): Promise<{ customer_id: string; emaar_pass_auth_id: number }> {
    const ctx: CustomerLogContext = {
      operation: 'upsertCustomer',
      distributorId: req.distributor?.id,
    };

    try {
    const email = String(payload.email ?? '')
      .trim()
      .toLowerCase();
    const firstName = String(payload.first_name ?? '').trim();
    const lastName = String(payload.last_name ?? '').trim();
    const mobile = String(payload.mobile ?? '').trim();
    const emaarId = String(payload.emaar_id ?? '').trim();

    if (!email) {
      throw new Error('Email is required');
    }

    const name = `${firstName} ${lastName}`.trim() || email || mobile || 'Customer';

    const result = await prisma.$transaction(async tx => {
      let customer = await tx.customer.findFirst({
        where: { email: { equals: email }, is_deleted: false },
        select: { id: true },
        orderBy: { id: 'asc' },
      });

      if (!customer) {
        customer = await tx.customer.create({
          data: {
            id: generateUuidV7(),
            name,
            email,
            phone: mobile || null,
            is_active: true,
            is_deleted: false,
          },
          select: { id: true },
        });
      }

      const auth = await tx.emaar_pass_auth.upsert({
        where: { customer_id: customer.id },
        create: {
          customer_id: customer.id,
          emaar_pass_global_id: emaarId,
          email: email || null,
          phone_number: mobile || null,
          first_name: firstName || null,
          last_name: lastName || null,
          access_token: '',
          refresh_token: null,
          id_token: null,
          token_type: null,
          expires_in: null,
          expires_at: null,
          is_active: true,
          is_deleted: false,
        },
        update: {
          emaar_pass_global_id: emaarId,
          email: email || null,
          phone_number: mobile || null,
          first_name: firstName || null,
          last_name: lastName || null,
          is_active: true,
          is_deleted: false,
        },
        select: { id: true },
      });

      return { customer_id: customer.id, emaar_pass_auth_id: auth.id };
    });

    logCustomerSuccess(ctx, 'external_customer_updated');
    return result;
    } catch (error) {
      logCustomerFailed(ctx, error);
      throw error;
    }
  }

  private async resolveCustomerIdByEmaarIdentity(q: {
    emaar_id?: string;
    email?: string;
  }): Promise<string> {
    const emaarId = q.emaar_id != null ? String(q.emaar_id).trim() : '';
    const email = q.email != null ? String(q.email).trim().toLowerCase() : '';

    if (!emaarId && !email) {
      throw new Error('emaar_id or email is required');
    }

    const auth = await prisma.emaar_pass_auth.findFirst({
      where: {
        is_deleted: false,
        ...(emaarId ? { emaar_pass_global_id: emaarId } : { email: { equals: email } }),
      },
      select: { customer_id: true },
      orderBy: { id: 'asc' },
    });

    if (!auth?.customer_id) {
      throw new Error('Customer was not found for the given identity');
    }
    return auth.customer_id;
  }

  private async buildBookingHistoryCustomerFilter(
    q: { emaar_id?: string; email?: string },
    distributorId: number,
  ): Promise<Prisma.booking_recordWhereInput> {
    const emaarId = q.emaar_id != null ? String(q.emaar_id).trim() : '';
    const email = q.email != null ? String(q.email).trim() : '';

    if (!emaarId && !email) {
      throw new Error('emaar_id or email is required');
    }

    if (emaarId) {
      const reservations = await prisma.reservation.findMany({
        where: {
          external_user_id: emaarId,
          external_distributor_id: distributorId,
          is_deleted: false,
        },
        select: { id: true },
      });

      return {
        reservation_id: { in: reservations.map(r => r.id) },
      };
    }

    return { customer_email: email };
  }

  async getCart(req: ExternalRequest, q: { emaar_id?: string; email?: string }): Promise<any> {
    const ctx: CustomerLogContext = {
      operation: 'getCart',
      distributorId: req.distributor?.id,
    };

    try {
    const customerId = await this.resolveCustomerIdByEmaarIdentity(q);
    const now = new Date();
    const reservation = await prisma.reservation.findFirst({
      where: {
        customer_id: customerId,
        is_deleted: false,
        is_active: true,
        status: 'ACTIVE',
        expires_at: { gt: now },
      },
      select: { id: true },
      orderBy: { updated_at: 'desc' },
    });
    if (!reservation) {
      logCustomerSuccess(ctx, 'external_customer_fetched', 0);
      return null;
    }
    const cart = await bookingService.getReservationById(reservation.id);
    logCustomerSuccess(ctx, 'external_customer_fetched', 1);
    return cart;
    } catch (error) {
      logCustomerFailed(ctx, error);
      throw error;
    }
  }

  async getBookingHistory(
    req: ExternalRequest,
    q: { emaar_id?: string; email?: string; type?: 'past' | 'upcoming' },
  ): Promise<CustomerBookingHistoryResponse> {
    const ctx: CustomerLogContext = {
      operation: 'getBookingHistory',
      distributorId: req.distributor?.id,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);
    const { type } = q ?? {};
    const customerFilter = await this.buildBookingHistoryCustomerFilter(q, distributorId);

    const now = new Date();

    // Use schedule_start (actual event start time) so that an event on today
    // that hasn't started yet is correctly counted as upcoming, and one that
    // already started is correctly counted as past.
    // Exclude rows where schedule_start is null (non-scheduled products).
    const dateFilter =
      type === 'past'
        ? { schedule_start: { not: null, lt: now } }
        : type === 'upcoming'
          ? { schedule_start: { not: null, gte: now } }
          : {};

    const records = await prisma.booking_record.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        payment_status: 'PAID',
        product_type: { in: ['SINGLE', 'EVENT'] },
        external_distributor_id: distributorId,
        ...customerFilter,
        ...dateFilter,
      },
      select: {
        id: true,
        order_number: true,
        reservation_id: true,
        transaction_id: true,
        product_id: true,
        product_name: true,
        product_type: true,
        schedule_start: true,
        schedule_end: true,
        zone_name: true,
        seat_name: true,
        seat_number: true,
        ticket_class_name: true,
        total_price: true,
        currency_code: true,
        currency_symbol: true,
        booking_status: true,
        event_thumbnail_url: true,
        screen_name: true,
      },
      orderBy: type === 'upcoming' ? { schedule_start: 'asc' } : { schedule_start: 'desc' },
    });

    const bookings = groupBookingHistoryRecords(records as CustomerBookingHistoryRecord[]);

    const historyType: CustomerBookingHistoryResponse['type'] =
      type === 'past' || type === 'upcoming' ? type : 'all';
    const result: CustomerBookingHistoryResponse = { type: historyType, bookings };
    logCustomerSuccess(ctx, 'external_customer_fetched', bookings.length);
    return result;
    } catch (error) {
      logCustomerFailed(ctx, error);
      throw error;
    }
  }

  async getEventsByProductIdsForDistributor(req: ExternalRequest): Promise<{
    data: Array<Record<string, unknown>>;
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  }> {
    const ctx: CustomerLogContext = {
      operation: 'getEventsByProductIds',
      distributorId: req.distributor?.id,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { product_ids, locale } = req.query as {
      product_ids: string;
      locale?: string;
    };

    const translationLanguageId = await resolveTranslationLanguageId(locale);

    const requestedProductIds = String(product_ids ?? '')
      .split(',')
      .map(id => Number(id))
      .filter(id => Number.isFinite(id) && id > 0);

    if (!requestedProductIds.length) {
      throw new Error('product_ids must contain valid product IDs');
    }

    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const filteredProductIds = requestedProductIds.filter(id => allowedProductIds.includes(id));
    if (!filteredProductIds.length) {
      const emptyResult = {
        data: [],
        total: 0,
        page: 1,
        limit: 0,
        total_pages: 0,
      };
      logCustomerSuccess(ctx, 'external_customer_fetched', 0);
      return emptyResult;
    }

    const eventConfigWhere: Prisma.event_configWhereInput = {
      is_deleted: false,
      is_active: true,
    };

    const productWhere: Prisma.productWhereInput = {
      is_deleted: false,
      status: product_status.PUBLISHED,
      product_type: product_type.EVENT,
      id: { in: filteredProductIds },
      business_unit_id: { in: allowedBusinessUnitIds },
      eventConfigs: {
        some: eventConfigWhere,
      },
    };

    const productSelect: Prisma.productSelect = {
      id: true,
      name: true,
      slug: true,
      description: true,
      short_description: true,
      status: true,
      event_thumbnail_url: true,
      images: {
        select: {
          imageUrl: true,
          image_set: {
            select: {
              name: true,
              height: true,
              width: true,
            },
          },
        },
      },
      eventConfigs: {
        where: eventConfigWhere,
        select: {
          id: true,
          name: true,
          description: true,
          start_datetime: true,
          end_datetime: true,
          screen: {
            select: {
              id: true,
              name: true,
            },
          },
          layout: {
            select: {
              id: true,
              label: true,
            },
          },
        },
      },
      eventPricings: {
        where: {
          is_deleted: false,
          is_active: true,
        },
        select: { price: true },
        orderBy: { price: 'asc' },
        take: 1,
      },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    };

    if (translationLanguageId != null) {
      productSelect.productTranslations = {
        where: { language_id: translationLanguageId },
        take: 1,
        select: {
          name: true,
          description: true,
          short_description: true,
          event_thumbnail_url: true,
        },
      };
    }

    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where: productWhere,
        select: productSelect,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
      prisma.product.count({ where: productWhere }),
    ]);

    const now = new Date();

    const transformedRows = rows.map(row => {
      const eventDates = (row.eventConfigs || [])
        .map(ec => ec?.start_datetime)
        .filter((d): d is Date => d != null)
        .map(d => new Date(d))
        .filter(d => !Number.isNaN(d.getTime()));

      const isScheduleUpcoming = eventDates.some(d => d > now);

      const startDate =
        eventDates.length > 0
          ? new Date(Math.min(...eventDates.map(d => d.getTime()))).toISOString()
          : null;
      const endDate =
        eventDates.length > 0
          ? new Date(Math.max(...eventDates.map(d => d.getTime()))).toISOString()
          : null;

      const seasonLabel =
        eventDates.length > 0
          ? (() => {
              const firstEventDate = new Date(Math.min(...eventDates.map(d => d.getTime())));
              const month = firstEventDate.getUTCMonth();
              const year = firstEventDate.getUTCFullYear();
              const startYear = month >= 3 ? year : year - 1;
              const endYearShort = String(startYear + 1).slice(-2);
              return `${startYear}-${endYearShort}`;
            })()
          : null;

      const screens = Array.from(
        new Map(
          (row.eventConfigs || [])
            .map(ec => (ec as { screen?: { id: number; name: string | null } | null }).screen)
            .filter((s): s is { id: number; name: string | null } => s?.id != null)
            .map(s => [s.id, s.name ?? null]),
        ).values(),
      );

      const price = row.eventPricings?.[0]?.price ?? null;

      const tr = translationLanguageId != null ? row.productTranslations?.[0] : null;

      const name =
        tr?.name != null && String(tr.name).trim() !== '' ? String(tr.name).trim() : row.name;
      const description =
        tr?.description != null && String(tr.description).trim() !== ''
          ? tr.description
          : row.description;
      const short_description =
        tr?.short_description != null && String(tr.short_description).trim() !== ''
          ? tr.short_description
          : row.short_description;
      const thumbnail_url =
        tr?.event_thumbnail_url != null && String(tr.event_thumbnail_url).trim() !== ''
          ? tr.event_thumbnail_url
          : row.event_thumbnail_url;

      return {
        id: row.id,
        name,
        slug: row.slug,
        description,
        short_description,
        status: row.status,
        category: row.category,
        thumbnail_url,
        start_date: startDate,
        end_date: endDate,
        season_label: seasonLabel,
        is_schedule_upcoming: isScheduleUpcoming,
        screens,
        price,
        images: (row.images ?? []).map(image => {
          const imageSet = (
            image as {
              imageUrl: string;
              image_set?: {
                name?: string | null;
                height?: number | null;
                width?: number | null;
              } | null;
            }
          ).image_set;
          return {
            imageUrl: image.imageUrl,
            name: imageSet?.name ?? null,
            height: imageSet?.height ?? null,
            width: imageSet?.width ?? null,
          };
        }),
      };
    });

    const result = {
      data: transformedRows,
      total,
      page: 1,
      limit: transformedRows.length,
      total_pages: total > 0 ? 1 : 0,
    };

    logCustomerSuccess(ctx, 'external_customer_fetched', result.total);
    return result;
    } catch (error) {
      logCustomerFailed(ctx, error);
      throw error;
    }
  }
}
