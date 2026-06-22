import { prisma } from '@/config/prisma';
import type { Prisma } from '@prisma/client';
import type { Decimal } from '@prisma/client/runtime/client';
import { toExternalPrice } from './common';

export type ScheduleAccessContext = {
  saleChannelId: number;
  distributorId?: number;
};

export type EventPricingTicketRow = {
  ticket_class: { id: number; name: string } | null;
  ticket_type: { id: number; name: string } | null;
  price: Decimal;
};

const activeOverrideWhere = {
  is_deleted: false,
  is_active: true,
} as const;

/** Exclude event_pricing rows linked to an active voucher. */
export const eventPricingWithoutVoucherWhere: Pick<
  Prisma.event_pricingWhereInput,
  'eventPricingVouchers'
> = {
  eventPricingVouchers: {
    none: {
      is_active: true,
      is_deleted: false,
    },
  },
};

/** True when the schedule has any active `schedule_sale_channel_override` row. */
export async function scheduleUsesSaleChannelOverrides(scheduleId: number): Promise<boolean> {
  const row = await prisma.schedule_sale_channel_override.findFirst({
    where: {
      schedule_id: scheduleId,
      ...activeOverrideWhere,
    },
    select: { id: true },
  });
  return row != null;
}

/**
 * Prisma filter: schedule is visible to distributor.
 * If the schedule has any active override rows, only overrides apply; otherwise event_pricing_sale_channel.
 */
export function buildScheduleDistributorAccessWhere(
  saleChannelId: number,
  distributorId: number,
): Prisma.scheduleWhereInput {
  return {
    is_deleted: false,
    is_active: true,
    OR: [
      {
        scheduleSaleChannelOverrides: {
          some: {
            ...activeOverrideWhere,
            sale_channel_id: saleChannelId,
            distributor_ids: { array_contains: [distributorId] },
          },
        },
      },
      {
        scheduleSaleChannelOverrides: {
          none: activeOverrideWhere,
        },
        eventPricingSchedules: {
          some: {
            is_deleted: false,
            is_active: true,
            event_pricing: {
              is_deleted: false,
              is_active: true,
              eventPricingVouchers: {
                none: {
                  is_active: true,
                  is_deleted: false,
                }
              },
              eventPricingSaleChannels: {
                some: {
                  sale_channel_id: saleChannelId,
                  is_deleted: false,
                  is_active: true,
                  distributor_ids: { array_contains: [distributorId] },
                },
              },
            },
          },
        },
      },
    ],
  };
}

/**
 * POS: schedule visible when override exists for the sale channel, or linked REGULAR
 * `event_pricing` is sold on that channel (no distributor filter).
 */
export function buildSchedulePosAccessWhere(
  saleChannelId: number,
): Prisma.scheduleWhereInput {
  return {
    is_deleted: false,
    is_active: true,
    OR: [
      {
        scheduleSaleChannelOverrides: {
          some: {
            ...activeOverrideWhere,
            sale_channel_id: saleChannelId,
          },
        },
      },
      {
        scheduleSaleChannelOverrides: {
          none: activeOverrideWhere,
        },
        eventPricingSchedules: {
          some: {
            is_deleted: false,
            is_active: true,
            event_pricing: {
              is_deleted: false,
              is_active: true,
              // pricing_tag: 'REGULAR',
              eventPricingVouchers: {
                none: {
                  is_active: true,
                  is_deleted: false,
                }
              },
              eventPricingSaleChannels: {
                some: {
                  sale_channel_id: saleChannelId,
                  is_deleted: false,
                  is_active: true,
                },
              },
            },
          },
        },
      },
    ],
  };
}

export async function resolveSchedulePosAccess(
  scheduleIds: number[],
  saleChannelId: number,
): Promise<{
  scheduleIdsUsingOverrides: Set<number>;
  allowedScheduleIds: Set<number>;
}> {
  const scheduleIdsUsingOverrides = new Set<number>();
  const allowedScheduleIds = new Set<number>();

  if (scheduleIds.length === 0) {
    return { scheduleIdsUsingOverrides, allowedScheduleIds };
  }

  const overrides = await prisma.schedule_sale_channel_override.findMany({
    where: {
      schedule_id: { in: scheduleIds },
      ...activeOverrideWhere,
    },
    select: {
      schedule_id: true,
      sale_channel_id: true,
    },
  });

  const overridesBySchedule = new Map<number, typeof overrides>();
  for (const row of overrides) {
    const list = overridesBySchedule.get(row.schedule_id) ?? [];
    list.push(row);
    overridesBySchedule.set(row.schedule_id, list);
  }

  const scheduleIdsWithoutOverrides: number[] = [];

  for (const scheduleId of scheduleIds) {
    const rows = overridesBySchedule.get(scheduleId) ?? [];
    if (rows.length > 0) {
      scheduleIdsUsingOverrides.add(scheduleId);
      if (rows.some(r => r.sale_channel_id === saleChannelId)) {
        allowedScheduleIds.add(scheduleId);
      }
    } else {
      scheduleIdsWithoutOverrides.push(scheduleId);
    }
  }

  if (scheduleIdsWithoutOverrides.length > 0) {
    const linked = await prisma.event_pricing_schedule.findMany({
      where: {
        schedule_id: { in: scheduleIdsWithoutOverrides },
        is_deleted: false,
        is_active: true,
        event_pricing: {
          is_deleted: false,
          is_active: true,
          // pricing_tag: 'REGULAR',
          eventPricingVouchers: {
            none: {
              is_active: true,
              is_deleted: false,
            }
          },
          eventPricingSaleChannels: {
            some: {
              sale_channel_id: saleChannelId,
              is_deleted: false,
              is_active: true,
            },
          },
        },
      },
      select: { schedule_id: true },
      distinct: ['schedule_id'],
    });

    for (const row of linked) {
      allowedScheduleIds.add(row.schedule_id);
    }
  }

  return { scheduleIdsUsingOverrides, allowedScheduleIds };
}

export async function loadEventPricingsByScheduleIdForPos(
  productId: number,
  scheduleIds: number[],
  saleChannelId: number,
  scheduleIdsUsingOverrides: Set<number>,
): Promise<Map<number, EventPricingTicketRow[]>> {
  const result = new Map<number, EventPricingTicketRow[]>();
  for (const id of scheduleIds) {
    result.set(id, []);
  }
  if (scheduleIds.length === 0) {
    return result;
  }

  const pricings = await prisma.event_pricing.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      is_active: true,
      // pricing_tag: 'REGULAR',
      eventPricingVouchers: {
        none: {
          is_active: true,
          is_deleted: false,
        }
      },
      eventPricingSchedules: {
        some: {
          schedule_id: { in: scheduleIds },
          is_deleted: false,
          is_active: true,
        },
      },
    },
    select: {
      price: true,
      ticket_class: {
        select: { id: true, name: true },
      },
      ticket_type: {
        select: { id: true, name: true },
      },
      eventPricingSchedules: {
        where: {
          schedule_id: { in: scheduleIds },
          is_deleted: false,
          is_active: true,
        },
        select: { schedule_id: true },
      },
      eventPricingSaleChannels: {
        where: {
          sale_channel_id: saleChannelId,
          is_deleted: false,
          is_active: true,
        },
        select: { id: true },
      },
    },
    orderBy: { price: 'asc' },
  });

  const matchesPosSaleChannel = (pricing: (typeof pricings)[number]) =>
    pricing.eventPricingSaleChannels.length > 0;

  for (const scheduleId of scheduleIds) {
    const usesOverride = scheduleIdsUsingOverrides.has(scheduleId);
    const rows: EventPricingTicketRow[] = [];

    for (const pricing of pricings) {
      const linkedToSchedule = pricing.eventPricingSchedules.some(
        link => link.schedule_id === scheduleId,
      );
      if (!linkedToSchedule) continue;
      if (!usesOverride && !matchesPosSaleChannel(pricing)) continue;

      rows.push({
        ticket_class: pricing.ticket_class,
        ticket_type: pricing.ticket_type,
        price: pricing.price,
      });
    }

    result.set(scheduleId, rows);
  }

  return result;
}

export async function resolveScheduleAccess(
  scheduleIds: number[],
  ctx: ScheduleAccessContext,
): Promise<{
  scheduleIdsUsingOverrides: Set<number>;
  allowedScheduleIds: Set<number>;
}> {
  const scheduleIdsUsingOverrides = new Set<number>();
  const allowedScheduleIds = new Set<number>();

  if (scheduleIds.length === 0) {
    return { scheduleIdsUsingOverrides, allowedScheduleIds };
  }

  const overrides = await prisma.schedule_sale_channel_override.findMany({
    where: {
      schedule_id: { in: scheduleIds },
      ...activeOverrideWhere,
    },
    select: {
      schedule_id: true,
      sale_channel_id: true,
      distributor_ids: true,
    },
  });

  // console.log('overrides===>', JSON.stringify(overrides, null, 2));

  const overridesBySchedule = new Map<number, typeof overrides>();
  for (const row of overrides) {
    const list = overridesBySchedule.get(row.schedule_id) ?? [];
    list.push(row);
    overridesBySchedule.set(row.schedule_id, list);
  }

  const scheduleIdsWithoutOverrides: number[] = [];

  for (const scheduleId of scheduleIds) {
    const rows = overridesBySchedule.get(scheduleId) ?? [];
    if (rows.length > 0) {
      scheduleIdsUsingOverrides.add(scheduleId);
      const allowed = rows.some(r =>
        r.sale_channel_id === ctx.saleChannelId && Array.isArray(r.distributor_ids)
          ? r.distributor_ids.includes(ctx.distributorId ?? 0)
          : false,
      );
      if (allowed) {
        allowedScheduleIds.add(scheduleId);
      }
    } else {
      scheduleIdsWithoutOverrides.push(scheduleId);
    }
  }

  if (scheduleIdsWithoutOverrides.length > 0) {
    const linked = await prisma.event_pricing_schedule.findMany({
      where: {
        schedule_id: { in: scheduleIdsWithoutOverrides },
        is_deleted: false,
        is_active: true,
        event_pricing: {
          is_deleted: false,
          is_active: true,
          eventPricingVouchers: {
            none: {
              is_active: true,
              is_deleted: false,
            }
          },
          eventPricingSaleChannels: {
            some: {
              sale_channel_id: ctx.saleChannelId,
              is_deleted: false,
              is_active: true,
              ...(ctx.distributorId
                ? { distributor_ids: { array_contains: [ctx.distributorId] } }
                : {}),
            },
          },
        },
      },
      select: { schedule_id: true },
      distinct: ['schedule_id'],
    });

    for (const row of linked) {
      allowedScheduleIds.add(row.schedule_id);
    }
  }

  return { scheduleIdsUsingOverrides, allowedScheduleIds };
}

export async function loadEventPricingsByScheduleId(
  productId: number,
  scheduleIds: number[],
  ctx: ScheduleAccessContext,
  scheduleIdsUsingOverrides: Set<number>,
): Promise<Map<number, EventPricingTicketRow[]>> {
  // console.log('loadEventPricingsByScheduleId===>', productId, scheduleIds, ctx, scheduleIdsUsingOverrides);
  const result = new Map<number, EventPricingTicketRow[]>();
  for (const id of scheduleIds) {
    result.set(id, []);
  }
  if (scheduleIds.length === 0) {
    return result;
  }

  const pricings = await prisma.event_pricing.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      is_active: true,
      ...eventPricingWithoutVoucherWhere,
      eventPricingSchedules: {
        some: {
          schedule_id: { in: scheduleIds },
          is_deleted: false,
          is_active: true,
        },
      },
    },
    select: {
      price: true,
      ticket_class: {
        select: { id: true, name: true },
      },
      ticket_type: {
        select: { id: true, name: true },
      },
      eventPricingSchedules: {
        where: {
          schedule_id: { in: scheduleIds },
          is_deleted: false,
          is_active: true,
        },
        select: { schedule_id: true },
      },
      eventPricingSaleChannels: {
        where: {
          sale_channel_id: ctx.saleChannelId,
          is_deleted: false,
          is_active: true,
        },
        select: { distributor_ids: true },
      },
    },
    orderBy: { price: 'asc' },
  });

  // console.log('pricings===>', JSON.stringify(pricings, null, 2));
  const matchesEventPricingSaleChannel = (pricing: (typeof pricings)[number]) =>
    pricing.eventPricingSaleChannels.some(channel =>
      Array.isArray(channel.distributor_ids)
        ? channel.distributor_ids.includes(ctx.distributorId ?? 0)
        : false,
    );

  for (const scheduleId of scheduleIds) {
    const usesOverride = scheduleIdsUsingOverrides.has(scheduleId);
    // console.log('usesOverride===>', usesOverride);
    const rows: EventPricingTicketRow[] = [];

    for (const pricing of pricings) {
      const linkedToSchedule = pricing.eventPricingSchedules.some(
        link => link.schedule_id === scheduleId,
      );

      // console.log('linkedToSchedule===>', linkedToSchedule);

      if (!linkedToSchedule) continue;
      // console.log('linkedToSchedule===>2', matchesEventPricingSaleChannel(pricing));

      if (!usesOverride && !matchesEventPricingSaleChannel(pricing)) continue;

      rows.push({
        ticket_class: pricing.ticket_class,
        ticket_type: pricing.ticket_type,
        price: pricing.price,
      });
    }

    result.set(scheduleId, rows);
  }

  return result;
}

export function mapEventPricingsToTickets(
  pricings: EventPricingTicketRow[],
  onPrice?: (price: number) => void,
) {
  return pricings.map(pricing => {
    const rawPrice = Number(pricing.price ?? 0);
    if (Number.isFinite(rawPrice)) {
      onPrice?.(rawPrice);
    }
    return {
      class_id: pricing.ticket_class?.id,
      class_name: pricing.ticket_class?.name,
      types: pricing.ticket_type
        ? [
          {
            type_id: pricing.ticket_type.id,
            type_name: pricing.ticket_type.name,
            price: toExternalPrice(rawPrice),
          },
        ]
        : [],
    };
  });
}
