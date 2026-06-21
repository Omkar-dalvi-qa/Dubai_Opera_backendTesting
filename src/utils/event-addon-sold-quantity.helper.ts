import { prisma } from '@/config/prisma';
import { Prisma, payment_status, reservation_status } from '@prisma/client';

/** Sold addon qty per product/schedule/addon from active reservation lines (not EXPIRED/CANCELLED). */
export async function getEventAddonSoldQuantitiesByKey(
  tx: Prisma.TransactionClient | typeof prisma,
  productIds: number[],
  scheduleIds: number[],
  excludeReservationId?: string,
): Promise<Map<string, number>> {
  if (productIds.length === 0 || scheduleIds.length === 0) {
    return new Map();
  }

  const currentDate = new Date();
  const soldRows = await tx.reservation_item_addons.findMany({
    where: {
      is_deleted: false,
      is_active: true,
      payment_status: payment_status.PAID,
      product_id: { in: productIds },
      reservation_item: {
        is_deleted: false,
        is_active: true,
        schedule_id: { in: scheduleIds },
        reservation: {
          is_deleted: false,
          ...(excludeReservationId != null && excludeReservationId.length > 0
            ? { id: { not: excludeReservationId } }
            : {}),
          status: { notIn: [reservation_status.EXPIRED, reservation_status.CANCELLED] },
          OR: [
            { status: { not: reservation_status.ACTIVE } },
            { expires_at: { gte: currentDate } },
          ],
        },
      },
    },
    select: {
      addon_id: true,
      product_id: true,
      quantity: true,
      reservation_item: { select: { schedule_id: true } },
    },
  });

  const soldByKey = new Map<string, number>();
  for (const row of soldRows) {
    const key = `${row.product_id}:${row.reservation_item.schedule_id}:${row.addon_id}`;
    soldByKey.set(key, (soldByKey.get(key) ?? 0) + Number(row.quantity ?? 0));
  }
  return soldByKey;
}
