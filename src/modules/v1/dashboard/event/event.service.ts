import { prisma } from '@/config/prisma';
import { product_type } from '@prisma/client';
import type { EventSchedulerBlockDto } from './event.types';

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

export class EventService {
  async getSchedulerBlocks(
    start_date: string,
    end_date: string,
    business_unit_id: number,
    screen_id: number,
  ): Promise<EventSchedulerBlockDto[]> {
    if (start_date > end_date) {
      throw new Error('start_date must be before or equal to end_date');
    }

    const screen = await prisma.screen.findFirst({
      where: {
        id: screen_id,
        business_unit_id,
        is_deleted: false,
      },
      select: { id: true },
    });

    if (!screen) {
      throw new Error('Screen was not found for this business unit');
    }

    const rangeStart = utcDayStart(start_date);
    const rangeEnd = utcDayEnd(end_date);

    const schedules = await prisma.schedule.findMany({
      where: {
        business_unit_id,
        is_deleted: false,
        start_datetime: { gte: rangeStart, lte: rangeEnd },
        product: {
          product_type: product_type.EVENT,
          is_deleted: false,
        },
        eventConfigs: {
          some: {
            is_deleted: false,
            layout: {
              screen_id,
              is_deleted: false,
            },
          },
        },
      },
      include: {
        product: {
          select: { id: true, name: true },
        },
        product_time_slot: {
          include: {
            time_slot_range: {
              select: { start_time: true, end_time: true },
            },
          },
        },
        eventConfigs: {
          where: {
            is_deleted: false,
            layout: {
              screen_id,
              is_deleted: false,
            },
          },
          include: {
            layout: {
              select: { label: true },
            },
          },
        },
      },
      orderBy: [{ start_datetime: 'asc' }, { id: 'asc' }],
    });

    const blocks: EventSchedulerBlockDto[] = [];

    for (const sch of schedules) {
      const range = sch.product_time_slot?.time_slot_range;
      if (!range) continue;

      const ec =
        sch.eventConfigs.find(c => c.schedule_id === sch.id) ??
        sch.eventConfigs[0];
      if (!ec) continue;

      const y = sch.start_datetime?.getUTCFullYear();
      const mo = sch.start_datetime?.getUTCMonth() ?? 0 + 1;
      const da = sch.start_datetime?.getUTCDate() ?? 0;
      const dateStr = `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;

      blocks.push({
        schedule_id: sch.id,
        event_config_id: ec.id,
        product_id: sch.product.id,
        product_name: sch.product.name,
        date: dateStr,
        start_time: timeDateToHHmmUTC(range.start_time),
        end_time: timeDateToHHmmUTC(range.end_time),
        occurrence_name: ec.name ?? null,
        layout_label: ec.layout?.label ?? null,
      });
    }

    return blocks;
  }
}
