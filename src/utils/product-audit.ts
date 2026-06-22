import { prisma } from '@/config/prisma';

/**
 * Generic product activity log built on the shared `audit_log` table
 * (entity = "product", entity_id = product id). Captures before/after values so the
 * Event Details → Logs tab can show what changed, when, and by whom.
 */

export type AuditChange = {
  field: string;
  before: unknown;
  after: unknown;
};

export type LogProductAuditInput = {
  userId: number | null | undefined;
  productId: number;
  action: string;
  changes?: AuditChange[];
  meta?: Record<string, unknown>;
};

const PRODUCT_ENTITY = 'product';

/** Writes one audit_log row for a product. Never throws — logging must not break the request. */
export async function logProductAudit(input: LogProductAuditInput): Promise<void> {
  const { userId, productId, action, changes, meta } = input;
  if (!productId) return;
  if ((!changes || changes.length === 0) && !meta) return;
  try {
    await prisma.audit_log.create({
      data: {
        user_id: userId && userId > 0 ? userId : 0,
        action,
        entity: PRODUCT_ENTITY,
        entity_id: String(productId),
        meta: {
          ...(changes && changes.length > 0 ? { changes } : {}),
          ...(meta ?? {}),
        } as object,
      },
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[product-audit] failed to write log:', err);
  }
}

const PRIMITIVE = new Set(['string', 'number', 'boolean']);

function normalizeForCompare(value: unknown): unknown {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  return value;
}

/**
 * Diffs scalar fields of `after` (typically the incoming payload) against `before`
 * (the current DB row). Only keys present on `after` are considered, and only when both
 * sides are primitive/null — nested arrays/objects are skipped (handled by structured events).
 */
export function diffScalarFields(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): AuditChange[] {
  if (!before || !after) return [];
  const changes: AuditChange[] = [];
  for (const key of Object.keys(after)) {
    const av = after[key];
    const bv = before[key];
    const aPrimitive = av == null || PRIMITIVE.has(typeof av);
    const bPrimitive = bv == null || PRIMITIVE.has(typeof bv);
    if (!aPrimitive || !bPrimitive) continue;
    const an = normalizeForCompare(av);
    const bn = normalizeForCompare(bv);
    if (an !== bn) changes.push({ field: key, before: bv ?? null, after: av ?? null });
  }
  return changes;
}

export type ProductAuditLogItem = {
  id: number;
  action: string;
  changes: AuditChange[];
  meta: Record<string, unknown>;
  user: { id: number; name: string | null } | null;
  created_at: Date;
};

/** Returns the product's audit trail, newest first. */
export async function getProductAuditLogs(
  productId: number,
  limit = 200,
): Promise<ProductAuditLogItem[]> {
  const rows = await prisma.audit_log.findMany({
    where: { entity: PRODUCT_ENTITY, entity_id: String(productId), is_deleted: false },
    orderBy: { created_at: 'desc' },
    take: limit,
    include: {
      user: { select: { id: true, first_name: true, last_name: true, email: true } },
    },
  });

  return rows.map((row) => {
    const meta = (row.meta as Record<string, unknown> | null) ?? {};
    const changes = Array.isArray((meta as any).changes)
      ? ((meta as any).changes as AuditChange[])
      : [];
    const { changes: _omit, ...restMeta } = meta as Record<string, unknown>;
    const u = row.user;
    const name = u
      ? [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || u.email || null
      : null;
    return {
      id: row.id,
      action: row.action,
      changes,
      meta: restMeta,
      user: u ? { id: u.id, name } : null,
      created_at: row.created_at,
    };
  });
}
