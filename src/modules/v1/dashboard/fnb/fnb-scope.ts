import type { AuthenticatedRequest } from '@/middleware/authmiddleware';

export function organizationId(req: AuthenticatedRequest): number {
  const v = req.user?.data_scope?.organization;
  if (v == null) throw new Error('Organization context is missing');
  return Number(v);
}

export function businessUnitIdOrNull(req: AuthenticatedRequest): number | null {
  const fromUser = req.user?.active_bu_id;
  const q = req.query['business_unit_id'];
  const raw = fromUser ?? (typeof q === 'string' ? q : Array.isArray(q) ? q[0] : undefined);
  if (raw === undefined || raw === null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}
