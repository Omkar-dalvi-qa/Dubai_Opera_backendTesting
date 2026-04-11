import { prisma } from '@/config/prisma';
import { product_status, product_type } from '@prisma/client';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser } from '@/utils/commonFunctions';
import type { EventSchedulerConfigRow, EventSchedulerEventProductRow } from './event-scheduler.types';

function utcDayStart(ymd: string): Date {
  const parts = ymd.split('-').map(p => Number.parseInt(p, 10));
  const y = parts[0] ?? 1970;
  const mo = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return new Date(Date.UTC(y, mo - 1, d, 0, 0, 0, 0));
}

function utcDayEnd(ymd: string): Date {
  const parts = ymd.split('-').map(p => Number.parseInt(p, 10));
  const y = parts[0] ?? 1970;
  const mo = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return new Date(Date.UTC(y, mo - 1, d, 23, 59, 59, 999));
}

function timeDateToHHmmUTC(d: Date): string {
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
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
        event_default_duration: true,
        base_price_card_id: true,
      },
    });

    return products.map(p => {
      return {
        id: p.id,
        business_unit_id: p.business_unit_id ?? business_unit_id,
        name: p.name,
        description: p.description ?? '',
        price_card_id: p.base_price_card_id ?? null,
        duration: p.event_default_duration ?? 60,
      };
    });
  }

  async getEventConfigsForScheduler(
    business_unit_id: number,
    start_date: string,
    end_date: string,
    screen_id: number,
    user: AuthenticatedRequest['user'],
  ): Promise<EventSchedulerConfigRow[]> {
    const { business_unit } = user.data_scope;

    if (isBusinessUnitUser(user.data_scope)) {
      if (!business_unit.includes(business_unit_id)) {
        return [];
      }
    }

    if (start_date > end_date) {
      throw new Error('start_date must be before or equal to end_date');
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

    const screen = await prisma.screen.findFirst({
      where: {
        id: screen_id,
        business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    if (!screen) {
      return [];
    }

    const rangeStart = utcDayStart(start_date);
    const rangeEnd = utcDayEnd(end_date);

    const rows = await prisma.event_config.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        date: { gte: rangeStart, lte: rangeEnd },
        product: {
          business_unit_id,
          is_deleted: false,
          product_type: product_type.EVENT,
        },
        OR: [
          {
            layout: {
              screen_id,
              is_deleted: false,
            },
          },
          {
            screen_id,
            screen: {
              id: screen_id,
              business_unit_id,
              is_deleted: false,
            },
          },
        ],
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      include: {
        time_slot: {
          select: { start_time: true, end_time: true },
        },
        product: {
          select: { id: true, business_unit_id: true },
        },
      },
    });

    const out: EventSchedulerConfigRow[] = [];

    for (const ec of rows) {
      const ts = ec.time_slot;
      if (!ts) continue;

      const y = ec.date.getUTCFullYear();
      const mo = ec.date.getUTCMonth() + 1;
      const da = ec.date.getUTCDate();
      const dateStr = `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;

      out.push({
        id: ec.id,
        product_id: ec.product_id,
        business_unit_id: ec.product.business_unit_id ?? business_unit_id,
        name: ec.name ?? null,
        description: ec.description ?? null,
        price_card_id: ec.price_card_id,
        start_time: timeDateToHHmmUTC(ts.start_time),
        end_time: timeDateToHHmmUTC(ts.end_time),
        layout_id: ec.layout_id ?? null,
        date: dateStr,
      });
    }

    return out;
  }
}
