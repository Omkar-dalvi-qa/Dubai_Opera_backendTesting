import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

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
        { phone: { startsWith: mobile, mode: 'insensitive' } },
        { email: { startsWith: email, mode: 'insensitive' } },
      ];
    } else if (mobile) {
      where.phone = { startsWith: mobile, mode: 'insensitive' };
    } else if (email) {
      where.email = { startsWith: email, mode: 'insensitive' };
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

    const existingCustomer = await prisma.customer.findFirst({
      where: {
        email: payload.email,
        phone: payload.phone,
        is_deleted: false,
        is_active: true,
      },
    });
    if (existingCustomer) {
      const updatedCustomer = await prisma.customer.update({
        where: { id: existingCustomer.id },
        data,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          country: true,
          countryCode: true,
          dateOfBirth: true,
        },
      });
      return updatedCustomer;
    }
    const newCustomer = await prisma.customer.create({
      data,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        country: true,
        countryCode: true,
        dateOfBirth: true,
      },
    });
    return newCustomer;
  }
}
