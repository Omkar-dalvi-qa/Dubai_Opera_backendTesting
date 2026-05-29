import { prisma } from '@/config/prisma';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { generateUuidV7 } from '@/utils/entity-id';
import moment from 'moment-timezone';
import type { Prisma } from '@prisma/client';
import type {
  CustomerBookingHistoryItem,
  CustomerBookingHistoryRecord,
  CustomerBookingHistoryResponse,
} from './customer.types';

const bookingService = new BookingService();
const BOOKING_HISTORY_TIMEZONE = 'Asia/Dubai';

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
    const seatLabel = `${String(record.seat_name ?? '').trim()}${String(record.seat_number ?? '').trim()}`.trim();
    if (!seatLabel) continue;

    const existing = byClass.get(klass);
    if (existing) existing.push(seatLabel);
    else byClass.set(klass, [seatLabel]);
  }

  if (byClass.size === 0) {
    return '—';
  }

  return [...byClass.entries()]
    .map(([klass, seats]) => `${klass} - ${seats.join(',')}`)
    .join('\n');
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
          const seatLabel = `${String(record.seat_name ?? '').trim()}${String(record.seat_number ?? '').trim()}`.trim();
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
    _req: ExternalRequest,
    payload: {
      first_name: string;
      last_name: string;
      mobile: string;
      email: string;
      emaar_id: string;
    },
  ): Promise<{ customer_id: string; emaar_pass_auth_id: number }> {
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

    return result;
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

  private buildBookingHistoryCustomerFilter(q: {
    emaar_id?: string;
    email?: string;
  }): Prisma.booking_recordWhereInput {
    const emaarId = q.emaar_id != null ? String(q.emaar_id).trim() : '';
    const email = q.email != null ? String(q.email).trim() : '';

    if (!emaarId && !email) {
      throw new Error('emaar_id or email is required');
    }

    if (emaarId && email) {
      return {
        OR: [{ customer_id: emaarId }, { customer_email: email }],
      };
    }

    if (emaarId) {
      return { customer_id: emaarId };
    }

    return { customer_email: email };
  }

  async getCart(_req: ExternalRequest, q: { emaar_id?: string; email?: string }): Promise<any> {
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
      return null;
    }
    return await bookingService.getReservationById(reservation.id);
  }

  async getBookingHistory(
    _req: ExternalRequest,
    q: { emaar_id?: string; email?: string; type?: 'past' | 'upcoming' },
  ): Promise<CustomerBookingHistoryResponse> {
    const { type } = q ?? {};
    const customerFilter = this.buildBookingHistoryCustomerFilter(q);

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

    return { type: type ?? 'all', bookings };
  }
}
