import { prisma } from '@/config/prisma';
import { product_status, product_type } from '@prisma/client';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser } from '@/utils/commonFunctions';
import type { EventSchedulerEventProductRow } from './event-scheduler.types';

function minutesBetweenUtc(start: Date, end: Date): number {
  const ms = end.getTime() - start.getTime();
  return Math.max(0, Math.round(ms / 60000));
}

export class EventSchedulerService {
  async getEventProductsForScheduler(
    business_unit_id: number,
    user: AuthenticatedRequest['user'],
  ): Promise<EventSchedulerEventProductRow[]> {
    const { business_unit } = user.data_scope;

    if (isBusinessUnitUser(user.data_scope)) {
      if (!business_unit.includes(business_unit_id)) {
        return [];
      }
    }

    const buRow = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!buRow) {
      return [];
    }

    const products = await prisma.product.findMany({
      where: {
        business_unit_id,
        product_type: product_type.EVENT,
        is_deleted: false,
        status: product_status.PUBLISHED,
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        short_description: true,
        business_unit_id: true,
        base_price_card_id: true,
        base_price_card: {
          select: { id: true, name: true, color: true },
        },
        eventTimelines: {
          where: { is_deleted: false, is_active: true },
          orderBy: { sort_order: 'asc' },
          select: { duration: true },
        },
        productTimeSlots: {
          where: { is_deleted: false, is_active: true },
          take: 1,
          orderBy: { id: 'asc' },
          select: {
            time_slot_range: {
              select: { start_time: true, end_time: true },
            },
          },
        },
      },
    });

    return products.map(p => {
      const timelineSum = p.eventTimelines.reduce((acc, t) => acc + t.duration, 0);
      const slot = p.productTimeSlots[0]?.time_slot_range;
      const slotMinutes =
        slot != null ? minutesBetweenUtc(slot.start_time, slot.end_time) : 0;
      const duration =
        timelineSum > 0 ? timelineSum : slotMinutes > 0 ? slotMinutes : 60;

      const desc =
        (p.short_description && p.short_description.trim()) ||
        (p.description && p.description.trim()) ||
        '';

      const pc = p.base_price_card;

      return {
        id: p.id,
        business_unit_id: p.business_unit_id ?? business_unit_id,
        name: p.name,
        description: desc,
        price_card_id: p.base_price_card_id ?? null,
        duration,
        price_card_name: pc?.name ?? null,
        price_card_color: pc?.color ?? null,
      };
    });
  }
}
