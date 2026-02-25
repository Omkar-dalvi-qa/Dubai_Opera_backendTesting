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

    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/c0d7e484-b94d-4736-a83b-0990c7724119', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'debug-session',
        runId: 'pre-fix',
        hypothesisId: 'H1',
        location: 'customer.service.ts:searchCustomers:entry',
        message: 'Search customers start',
        data: { mobile, email, page, limit },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
    // #endregion

    const where: any = {
      is_deleted: false,
      is_active: true,
    };

    if (mobile && email) {
      where.OR = [
        { phone: { contains: mobile, mode: 'insensitive' } },
        { email: { contains: email, mode: 'insensitive' } },
      ];
    } else if (mobile) {
      where.phone = { contains: mobile, mode: 'insensitive' };
    } else if (email) {
      where.email = { contains: email, mode: 'insensitive' };
    }

    const customers = await prisma.customer.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
      },
      take: limit,
      skip: (page - 1) * limit,
      orderBy: { created_at: 'desc' },
    });

    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/c0d7e484-b94d-4736-a83b-0990c7724119', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'debug-session',
        runId: 'pre-fix',
        hypothesisId: 'H1',
        location: 'customer.service.ts:searchCustomers:afterQuery',
        message: 'Search customers fetched',
        data: { count: customers.length },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
    // #endregion

    return customers;
  }
}

