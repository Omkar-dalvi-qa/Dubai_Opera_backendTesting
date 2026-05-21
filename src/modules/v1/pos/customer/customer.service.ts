import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { newCustomerId } from '@/utils/entity-id';
import { Prisma } from '@prisma/client';

export class CustomerService {
  async searchCustomers(
    _user: AuthenticatedRequest['user'],
    query: { mobile?: string; email?: string; page?: number; limit?: number },
  ) {
    const { mobile, email } = query;
    const page = Number(query.page ?? 1);
    const limit = Math.min(Number(query.limit ?? 10), 50);

    if (!mobile && !email) {
      throw new Error('Mobile or email is required');
    }

    const where: any = {
      is_deleted: false,
      is_active: true,
    };

    if (mobile && email) {
      where.OR = [
        { phone: { startsWith: mobile } },
        { email: { startsWith: email } },
      ];
    } else if (mobile) {
      where.phone = { startsWith: mobile };
    } else if (email) {
      where.email = { startsWith: email };
    }

    const customers = await prisma.customer.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        country: true,
        countryCode: true,
        dateOfBirth: true,
      },
      take: limit,
      skip: (page - 1) * limit,
      orderBy: { created_at: 'desc' },
    });

    return customers;
  }

  async createCustomer(
    _user: AuthenticatedRequest['user'],
    payload: {
      name: string;
      email: string;
      phone: string;
      country?: string | null;
      countryCode?: string | null;
      dateOfBirth?: string | null;
      /** When set, syncs `reservation.customer_name`, `email`, and `phone` for this hold (same POS user). */
      reservation_id?: string | null;
    },
  ) {
    const data = {
      name: payload.name,
      email: payload.email || null,
      phone: payload.phone || null,
      country: payload.country?.trim() ? payload.country.trim() : null,
      countryCode: payload.countryCode?.trim() ? payload.countryCode.trim() : null,
      nationality: payload.countryCode?.trim() ? payload.countryCode.trim() : null,
      dateOfBirth: payload.dateOfBirth?.trim() ? payload.dateOfBirth.trim() : null,
    };

    const reservationId =
      payload.reservation_id != null && String(payload.reservation_id).trim() !== ''
        ? String(payload.reservation_id).trim()
        : null;
    const syncReservation = reservationId != null && reservationId.length > 0;

    const customerSelect = {
      id: true,
      name: true,
      email: true,
      phone: true,
      country: true,
      countryCode: true,
      dateOfBirth: true,
    } satisfies Prisma.customerSelect;

    return prisma.$transaction(async tx => {
      if (syncReservation) {
        const hold = await tx.reservation.findFirst({
          where: {
            id: reservationId!,
            user_id: _user.id,
            is_deleted: false,
          },
          select: { id: true },
        });
        if (!hold) {
          throw new Error('Reservation not found or you do not have access to update it');
        }
      }

      const existingCustomer = await tx.customer.findFirst({
        where: {
          email: payload.email,
          phone: payload.phone,
          is_deleted: false,
          is_active: true,
        },
      });

      let customerRow;
      if (existingCustomer) {
        customerRow = await tx.customer.update({
          where: { id: existingCustomer.id },
          data,
          select: customerSelect,
        });
      } else {
        customerRow = await tx.customer.create({
          data: { ...data, id: newCustomerId() },
          select: customerSelect,
        });
      }

      if (syncReservation) {
        await tx.reservation.update({
          where: { id: reservationId },
          data: {
            customer_name: payload.name?.trim() ? payload.name.trim() : null,
            email: data.email,
            phone: data.phone,
          },
        });
      }

      return customerRow;
    });
  }
}
