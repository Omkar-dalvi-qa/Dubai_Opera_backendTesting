import { prisma } from '@/config/prisma';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { generateUuidV7 } from '@/utils/entity-id';

const bookingService = new BookingService();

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
  ): Promise<any> {
    const { emaar_id, email, type } = q ?? {};
    if (!emaar_id && !email) {
      throw new Error('emaar_id or email is required');
    }

    const now = new Date();

    const customerFilter =
      emaar_id && email
        ? { OR: [{ customer_id: emaar_id }, { customer_email: email }] }
        : emaar_id
          ? { customer_id: emaar_id }
          : { customer_email: email };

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
        ...customerFilter,
        ...dateFilter,
      },
      orderBy: type === 'upcoming' ? { schedule_start: 'asc' } : { schedule_start: 'desc' },
    });

    return { type: type ?? 'all', records };
  }
}
