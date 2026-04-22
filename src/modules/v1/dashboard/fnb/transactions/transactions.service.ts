import type { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { businessUnitIdOrNull, organizationId } from '../fnb-scope';

export class FnbTransactionsService {
  async listTransactions(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const g = (k: string) => {
      const v = q[k];
      return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined;
    };
    const status = g('status');
    const from = g('from_date');
    const to = g('to_date');
    const bu = businessUnitIdOrNull(req);
    const qBu = g('business_unit_id');
    const buFilter =
      qBu != null && qBu !== '' && Number.isFinite(Number(qBu)) ? Number(qBu) : bu;

    const created_at: Prisma.DateTimeFilter = {};
    if (from) created_at.gte = new Date(from);
    if (to) created_at.lte = new Date(to);

    return prisma.fnb_transaction.findMany({
      where: {
        organization_id,
        is_deleted: false,
        ...(status ? { status } : {}),
        ...(buFilter != null ? { business_unit_id: buFilter } : {}),
        ...(Object.keys(created_at).length > 0 ? { created_at } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 200,
    });
  }

  async getTransactionById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_transaction.findFirst({
      where: { id, organization_id, is_deleted: false },
      include: {
        lines: { where: { is_deleted: false }, include: { item: true } },
        splits: true,
        customization_lines: { include: { customization: true } },
      },
    });
    if (!row) throw new Error('Transaction was not found');
    return row;
  }
}
