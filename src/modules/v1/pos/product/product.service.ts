import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import moment from 'moment';
import { product_status, product_type } from '@prisma/client';
import {
  buildSchedulePosAccessWhere,
  loadEventPricingsByScheduleIdForPos,
  resolveSchedulePosAccess,
  type EventPricingTicketRow,
} from '@/modules/v1/external-new/utils/schedule-sale-channel-access';
import {
  formatScheduleDateYmd,
  isScheduleSlotAfterNow,
  resolveBusinessUnitTimezone,
  todayYmdInBusinessTimezone,
} from '@/utils/business-timezone.helper';

const POS_LISTABLE_PRODUCT_STATUSES: product_status[] = [
  product_status.PUBLISHED,
  product_status.OPEN_TO_SALE,
];

/** Exclude zero-priced tickets when the product also has positive prices. */
function filterZeroPriceTicketsWhenAlternativesExist(tickets: any[]): any[] {
  if (!Array.isArray(tickets) || tickets.length <= 1) {
    return tickets;
  }
  const hasPositivePrice = tickets.some(t => Number(t?.price) > 0);
  if (!hasPositivePrice) {
    return tickets;
  }
  return tickets.filter(t => Number(t?.price) > 0);
}

type EventScheduleRow = {
  id: number;
  product_id: number;
  start_datetime: Date | null;
  end_datetime: Date | null;
  business_unit_id: number;
  product_time_slot: {
    time_slot_range: {
      start_time: Date | null;
      end_time: Date | null;
    } | null;
  } | null;
};

async function filterUpcomingBookableEventSchedules(
  schedules: EventScheduleRow[],
  timezoneByBusinessUnit: Map<number, string>,
): Promise<EventScheduleRow[]> {
  const now = new Date();
  const upcoming: EventScheduleRow[] = [];

  for (const schedule of schedules) {
    if (!schedule.start_datetime) {
      continue;
    }

    let timezone = timezoneByBusinessUnit.get(schedule.business_unit_id);
    if (!timezone) {
      timezone = await resolveBusinessUnitTimezone(schedule.business_unit_id);
      timezoneByBusinessUnit.set(schedule.business_unit_id, timezone);
    }

    if (schedule.start_datetime.getTime() > now.getTime()) {
      upcoming.push(schedule);
      continue;
    }

    const slotStart = schedule.product_time_slot?.time_slot_range?.start_time;
    if (!slotStart) {
      continue;
    }

    if (isScheduleSlotAfterNow(schedule.start_datetime, slotStart, timezone)) {
      upcoming.push(schedule);
    }
  }

  return upcoming;
}

async function getBookableEventProductContext(
  productIds: number[],
  saleChannelId: number,
  dateFilter?: { startOfDay?: Date; endOfDay?: Date },
): Promise<{
  bookableProductIds: Set<number>;
  eventStartByProductId: Map<number, Date>;
  eventEndByProductId: Map<number, Date>;
}> {
  const empty = {
    bookableProductIds: new Set<number>(),
    eventStartByProductId: new Map<number, Date>(),
    eventEndByProductId: new Map<number, Date>(),
  };
  if (!productIds.length) {
    return empty;
  }

  const now = new Date();
  const schedules = await prisma.schedule.findMany({
    where: {
      product_id: { in: productIds },
      ...(dateFilter?.startOfDay && dateFilter?.endOfDay
        ? {
            start_datetime: {
              gte: dateFilter.startOfDay,
              lte: dateFilter.endOfDay,
            },
          }
        : {
            start_datetime: { gte: now },
          }),
      eventConfigs: {
        some: {
          is_deleted: false,
          is_active: true,
        },
      },
      ...buildSchedulePosAccessWhere(saleChannelId),
    },
    select: {
      id: true,
      product_id: true,
      start_datetime: true,
      end_datetime: true,
      business_unit_id: true,
      product_time_slot: {
        select: {
          time_slot_range: {
            select: { start_time: true, end_time: true },
          },
        },
      },
    },
    orderBy: {
      start_datetime: 'asc',
    },
  });

  const timezoneByBusinessUnit = new Map<number, string>();
  const upcomingSchedules = await filterUpcomingBookableEventSchedules(
    schedules,
    timezoneByBusinessUnit,
  );

  const scheduleIdsByProduct = new Map<number, number[]>();
  for (const schedule of upcomingSchedules) {
    const list = scheduleIdsByProduct.get(schedule.product_id) ?? [];
    list.push(schedule.id);
    scheduleIdsByProduct.set(schedule.product_id, list);
  }

  const allScheduleIds = upcomingSchedules.map(s => s.id);
  if (!allScheduleIds.length) {
    return empty;
  }

  const { scheduleIdsUsingOverrides, allowedScheduleIds } = await resolveSchedulePosAccess(
    allScheduleIds,
    saleChannelId,
  );

  const bookableProductIds = new Set<number>();
  const eventStartByProductId = new Map<number, Date>();
  const eventEndByProductId = new Map<number, Date>();
  for (const [productId, scheduleIds] of scheduleIdsByProduct) {
    const accessible = scheduleIds.filter(id => allowedScheduleIds.has(id));
    if (!accessible.length) {
      continue;
    }

    const pricingBySchedule = await loadEventPricingsByScheduleIdForPos(
      productId,
      accessible,
      saleChannelId,
      scheduleIdsUsingOverrides,
    );

    const pricedScheduleIds = accessible.filter(
      id => (pricingBySchedule.get(id) ?? []).length > 0,
    );
    if (!pricedScheduleIds.length) {
      continue;
    }

    bookableProductIds.add(productId);

    const pricedSchedules = upcomingSchedules.filter(
      schedule =>
        schedule.product_id === productId &&
        pricedScheduleIds.includes(schedule.id) &&
        schedule.start_datetime,
    );
    if (!pricedSchedules.length) {
      continue;
    }

    const earliestPricedSchedule = [...pricedSchedules].sort(
      (a, b) => a.start_datetime!.getTime() - b.start_datetime!.getTime(),
    )[0]!;

    const latestPricedSchedule = pricedSchedules.reduce<EventScheduleRow>(
      (latest, schedule) => {
        const scheduleEnd = schedule.end_datetime ?? schedule.start_datetime!;
        const latestEnd = latest.end_datetime ?? latest.start_datetime!;
        return scheduleEnd.getTime() > latestEnd.getTime() ? schedule : latest;
      },
      earliestPricedSchedule,
    );

    eventStartByProductId.set(productId, earliestPricedSchedule.start_datetime!);
    eventEndByProductId.set(
      productId,
      latestPricedSchedule.end_datetime ??
        latestPricedSchedule.start_datetime ??
        earliestPricedSchedule.start_datetime!,
    );
  }

  return { bookableProductIds, eventStartByProductId, eventEndByProductId };
}

function sortTicketsByPriceAsc(tickets: any[]): any[] {
  return [...tickets].sort((a, b) => {
    const aPrice = Number(a?.price);
    const bPrice = Number(b?.price);
    const aNum = Number.isFinite(aPrice) ? aPrice : Number.MAX_SAFE_INTEGER;
    const bNum = Number.isFinite(bPrice) ? bPrice : Number.MAX_SAFE_INTEGER;
    if (aNum !== bNum) {
      return aNum - bNum;
    }

    const aOrder = a.ticket_class?.sort_order ?? 0;
    const bOrder = b.ticket_class?.sort_order ?? 0;
    if (aOrder !== bOrder) {
      return aOrder - bOrder;
    }
    if (a.ticket_class?.id !== b.ticket_class?.id) {
      return (a.ticket_class?.id ?? 0) - (b.ticket_class?.id ?? 0);
    }
    return (a.ticket_type?.id ?? 0) - (b.ticket_type?.id ?? 0);
  });
}

async function getBasePriceCardObjForEvent(
  eventId: number,
  saleChannelId: number,
  dateFilter?: { startOfDay?: Date; endOfDay?: Date },
) {
  const schedules = await prisma.schedule.findMany({
    where: {
      product_id: eventId,
      ...(dateFilter?.startOfDay && dateFilter?.endOfDay
        ? {
            start_datetime: {
              gte: dateFilter.startOfDay,
              lte: dateFilter.endOfDay,
            },
          }
        : {
            start_datetime: {
              gte: new Date(),
            },
          }),
      eventConfigs: {
        some: {
          is_deleted: false,
          is_active: true,
        },
      },
      ...buildSchedulePosAccessWhere(saleChannelId),
    },
    select: {
      id: true,
      product_id: true,
      start_datetime: true,
      end_datetime: true,
      business_unit_id: true,
      product_time_slot: {
        select: {
          time_slot_range: {
            select: { start_time: true, end_time: true },
          },
        },
      },
    },
  });

  const timezoneByBusinessUnit = new Map<number, string>();
  const upcomingSchedules = await filterUpcomingBookableEventSchedules(
    schedules,
    timezoneByBusinessUnit,
  );
  const scheduleIds = upcomingSchedules.map(s => s.id);
  if (!scheduleIds.length) {
    return null;
  }

  const { scheduleIdsUsingOverrides, allowedScheduleIds } = await resolveSchedulePosAccess(
    scheduleIds,
    saleChannelId,
  );

  if (allowedScheduleIds.size === 0) {
    return null;
  }

  const pricingBySchedule = await loadEventPricingsByScheduleIdForPos(
    eventId,
    [...allowedScheduleIds],
    saleChannelId,
    scheduleIdsUsingOverrides,
  );

  const rowByKey = new Map<string, EventPricingTicketRow>();
  for (const scheduleId of allowedScheduleIds) {
    for (const row of pricingBySchedule.get(scheduleId) ?? []) {
      const classId = row.ticket_class?.id ?? 0;
      const typeId = row.ticket_type?.id ?? 0;
      const key = `${classId}-${typeId}`;
      const existing = rowByKey.get(key);
      if (!existing) {
        rowByKey.set(key, row);
        continue;
      }
      const price = Number(row.price ?? 0);
      const existingPrice = Number(existing.price ?? 0);
      if (price < existingPrice) {
        rowByKey.set(key, row);
      }
    }
  }

  const pricing = [...rowByKey.values()];
  if (!pricing.length) {
    return null;
  }

  return {
    price_on_class: true,
    priceCardClasses: pricing.map(p => ({
      ticket_class: {
        id: p.ticket_class!.id,
        name: p.ticket_class!.name,
      },
      price: p.price,
      priceCardTicketTypes: p.ticket_type
        ? [
            {
              ticket_type: {
                id: p.ticket_type.id,
                name: p.ticket_type.name,
              },
              price: p.price,
            },
          ]
        : [],
      for_event: true,
    })),
  };
}

export class ProductService {
  async getAllProducts(
    business_unit_id: number | null,
    location_id: number | null,
    sub_location_id: number | null,
    category_id: number | null = null,
    product_type: 'PRODUCT' | 'COURSE' | 'EVENT' | 'CASH_CARD' | null = null,
    user: AuthenticatedRequest['user'],
    options?: {
      tickets_view?: 'separate' | 'combined';
      event_tickets_view?: 'separate' | 'combined';
    },
    date?: Date,
    saleChannelId?: number,
  ): Promise<any> {
    const { business_unit, location, sub_location } = user.data_scope;

    if (!business_unit.includes(business_unit_id)) {
      throw new Error('Business unit was not found');
    }
    if (location_id && !location.includes(location_id)) {
      throw new Error('Location was not found');
    }
    if (sub_location_id && !sub_location.includes(sub_location_id)) {
      throw new Error('Sub location was not found');
    }

    const hasDateFilter = !!date;
    const formattedDate = hasDateFilter ? moment(date).format('YYYY-MM-DD') : null;
    const startOfDay = hasDateFilter ? moment(date).startOf('day').toDate() : undefined;
    const endOfDay = hasDateFilter ? moment(date).endOf('day').toDate() : undefined;
    const now = new Date();

    const schedules =
      product_type === 'CASH_CARD'
        ? await prisma.$queryRaw<
            {
              product_id: number;
            }[]
          >`
            SELECT DISTINCT
              p.id AS product_id
            FROM product p
            WHERE
              p.is_deleted = false
              AND p.status IN ('PUBLISHED', 'OPEN_TO_SALE')
              AND p.product_type = 'CASH_CARD'
          `
        : product_type === 'EVENT'
          ? saleChannelId
            ? ((await prisma.schedule.findMany({
                where: {
                  ...(hasDateFilter
                    ? {
                        start_datetime: {
                          gte: startOfDay,
                          lte: endOfDay,
                        },
                      }
                    : {
                        start_datetime: {
                          gte: now,
                        },
                      }),
                  product: {
                    is_deleted: false,
                    product_type: 'EVENT',
                    status: { in: POS_LISTABLE_PRODUCT_STATUSES },
                  },
                  eventConfigs: {
                    some: {
                      is_deleted: false,
                      is_active: true,
                    },
                  },
                  ...buildSchedulePosAccessWhere(saleChannelId),
                },
                select: { product_id: true },
                distinct: ['product_id'],
              })) as Array<{ product_id: number }>)
            : []
          : hasDateFilter
            ? await prisma.$queryRaw<
                {
                  product_id: number;
                }[]
              >`
                SELECT DISTINCT
                  p.id AS product_id
                FROM product p
                LEFT JOIN schedule s
                  ON s.product_id = p.id
                  AND s.is_active = true
                  AND s.is_deleted = false
                  AND s.start_datetime >= ${now}
                WHERE
                  p.is_deleted = false
                  AND p.status IN ('PUBLISHED', 'OPEN_TO_SALE')
                  AND (
                    p.product_type IN ('COURSE', 'PRIVATE_SESSION')
                    OR DATE(s.start_datetime) = ${formattedDate}
                  )
              `
            : await prisma.$queryRaw<
                {
                  product_id: number;
                }[]
              >`
                SELECT DISTINCT
                  p.id AS product_id
                FROM product p
                LEFT JOIN schedule s
                  ON s.product_id = p.id
                  AND s.is_active = true
                  AND s.is_deleted = false
                  AND s.start_datetime >= ${now}
                WHERE
                  p.is_deleted = false
                  AND p.status IN ('PUBLISHED', 'OPEN_TO_SALE')
                  AND (
                    p.product_type IN ('COURSE', 'PRIVATE_SESSION')
                    OR s.id IS NOT NULL
                  )
              `;


    let productIds = schedules.map(s => Number(s.product_id));
    if (!productIds.length) {
      return [];
    }

    let eventStartByProductId = new Map<number, Date>();
    let eventEndByProductId = new Map<number, Date>();
    if (product_type === 'EVENT' && saleChannelId) {
      const bookableContext = await getBookableEventProductContext(
        productIds,
        saleChannelId,
        hasDateFilter && startOfDay && endOfDay ? { startOfDay, endOfDay } : undefined,
      );
      productIds = productIds.filter(id => bookableContext.bookableProductIds.has(id));
      eventStartByProductId = bookableContext.eventStartByProductId;
      eventEndByProductId = bookableContext.eventEndByProductId;
      if (!productIds.length) {
        return [];
      }
    }

    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        is_deleted: false,
        status: { in: POS_LISTABLE_PRODUCT_STATUSES },
        ...(category_id && {
          category_id: category_id,
        }),
        ...(product_type === 'PRODUCT' && {
          product_type: { in: ['SINGLE'] },
        }),
        ...(product_type === 'COURSE' && {
          product_type: { in: ['COURSE', 'PRIVATE_SESSION'] },
        }),
        ...(product_type === 'EVENT' && {
          product_type: 'EVENT',
        }),
        ...(product_type === 'CASH_CARD' && {
          product_type: 'CASH_CARD',
        }),
      },
      select: {
        id: true,
        sku: true,
        name: true,
        description: true,
        short_description: true,
        business_unit_id: true,
        business_unit: {
          select: {
            allow_product_grouping: true,
          },
        },
        location_id: true,
        sub_location_id: true,
        event_thumbnail_url: true,
        event_series: {
          select: {
            name: true,
          },
        },
        eventGalleries: {
          where: { is_deleted: false, is_active: true },
          select: { image_url: true, sort_order: true },
          orderBy: { sort_order: 'asc' },
          take: 1,
        },
        productTimeSlots: {
          select: {
            time_slot_range_id: true,
          },
        },
        images: {
          select: {
            imageUrl: true,
          },
        },
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        product_addon: {
          select: {
            addon: {
              select: {
                id: true,
                name: true,
                price: true,
                image_url: true,
                default_stock_quantity: true,
              },
            },
          },
        },
        base_price_card_id: true,
        base_price_card: {
          select: {
            price_on_class: true,
            priceCardClasses: {
              select: {
                price: true,
                ticket_class: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
                priceCardTicketTypes: {
                  select: {
                    ticket_type: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                    price: true,
                  },
                },
              },
            },
          },
        },
        format: true,
        registration_start: true,
        registration_end: true,
        start_date: true,
        end_date: true,
        total_days: true,
        days_of_week: true,
        course_type: true,
        product_type: true,
        private_sessions: true,
        cashCardConfig: {
          where: { is_deleted: false, is_active: true },
          select: {
            validity_days: true,
            max_cards_per_transaction: true,
          },
        },
      },
    });

    if (!products.length) {
      return [];
    }

    const buIds = new Set<number>();
    const locIds = new Set<number>();
    const subLocIds = new Set<number>();

    for (const p of products) {
      if (p.business_unit_id) buIds.add(p.business_unit_id);
      if (p.location_id) locIds.add(p.location_id);
      if (p.sub_location_id) subLocIds.add(p.sub_location_id);
    }

    const buIdList = Array.from(buIds);
    const locIdList = Array.from(locIds);
    const subLocIdList = Array.from(subLocIds);

    const venueCapacityOrFilters = [
      ...(subLocIdList.length
        ? [
            {
              venue_type: 'SUB_LOCATION' as const,
              sub_location_id: { in: subLocIdList },
            },
          ]
        : []),
      ...(locIdList.length
        ? [
            {
              venue_type: 'LOCATION' as const,
              location_id: { in: locIdList },
            },
          ]
        : []),
      ...(buIdList.length
        ? [
            {
              venue_type: 'BUSINESS_UNIT' as const,
              business_unit_id: { in: buIdList },
            },
          ]
        : []),
    ];

    const [locations, businessUnits, venueCapacities] = await Promise.all([
      locIdList.length
        ? prisma.location.findMany({
            where: {
              id: { in: locIdList },
              is_deleted: false,
              is_active: true,
            },
            select: {
              id: true,
              country: {
                select: {
                  currency: {
                    select: {
                      id: true,
                      name: true,
                      code: true,
                      symbol: true,
                    },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
      buIdList.length
        ? prisma.business_unit.findMany({
            where: {
              id: { in: buIdList },
              is_deleted: false,
              is_active: true,
            },
            select: {
              id: true,
              country: {
                select: {
                  currency: {
                    select: {
                      id: true,
                      name: true,
                      code: true,
                      symbol: true,
                    },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
      venueCapacityOrFilters.length
        ? prisma.venue_capacity.findMany({
            where: {
              is_deleted: false,
              is_active: true,
              OR: venueCapacityOrFilters as any,
            },
            select: {
              venue_type: true,
              business_unit_id: true,
              location_id: true,
              sub_location_id: true,
              ticket_class_id: true,
              sort_order: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const locationCurrencyMap = new Map<number, any>();
    const businessUnitCurrencyMap = new Map<number, any>();
    for (const l of locations) {
      locationCurrencyMap.set(l.id, l.country?.currency ?? null);
    }
    for (const b of businessUnits) {
      businessUnitCurrencyMap.set(b.id, b.country?.currency ?? null);
    }

    type VenueKey = string;
    const capacitySortMap = new Map<VenueKey, Map<number, number>>();

    const makeKey = (
      venue_type: string,
      ids: { bu?: number | null; loc?: number | null; sub?: number | null },
    ) => {
      if (venue_type === 'SUB_LOCATION') return `SUB:${ids.sub}`;
      if (venue_type === 'LOCATION') return `LOC:${ids.loc}`;
      return `BU:${ids.bu}`;
    };

    for (const vc of venueCapacities) {
      const key = makeKey(vc.venue_type, {
        bu: vc.business_unit_id,
        loc: vc.location_id,
        sub: vc.sub_location_id,
      });
      if (!capacitySortMap.has(key)) {
        capacitySortMap.set(key, new Map());
      }
      capacitySortMap.get(key)!.set(vc.ticket_class_id, vc.sort_order ?? 0);
    }

    const result: Array<{
      event_series: string | null;
      product_id: number;
      sku: string;
      name: string;
      description: string | null;
      short_description: string | null;
      base_price_card_id: number | null;
      allow_product_grouping: boolean;
      category: { id: number | null; name: string | null };
      images: string[];
      currency: any;
      product_type?: string;
      private_sessions?: boolean;
      course_data?: {
        format?: string | null;
        start_date?: Date | null;
        end_date?: Date | null;
        total_days?: number | null;
        days_of_week?: string[] | number[] | null;
        course_type?: string | null;
        registration_start?: Date | null;
        registration_end?: Date | null;
      };
      tickets: any[];
      validity_days?: number | null;
      max_cards_per_transaction?: number | null;
      event_start_datetime?: string | null;
      event_end_datetime?: string | null;
    }> = [];

    const combineTickets = (tickets: any[]) => {
      const eligible = filterZeroPriceTicketsWhenAlternativesExist(tickets);
      if (!Array.isArray(eligible) || eligible.length <= 1) {
        return eligible;
      }
      const minTicket = eligible.reduce((min, t) => {
        const tp = Number(t?.price);
        const mp = Number(min?.price);
        if (Number.isNaN(tp)) return min;
        if (Number.isNaN(mp)) return t;
        return tp < mp ? t : min;
      }, eligible[0]);
      return [minTicket];
    };

    for (const product of products) {
      const {
        id,
        name,
        description,
        short_description,
        business_unit_id,
        location_id,
        sub_location_id,
      } = product;

      if (!business_unit_id) {
        console.warn('skipping product without business unit');
        continue;
      }

      const currency =
        (location_id ? locationCurrencyMap.get(location_id) : null) ??
        businessUnitCurrencyMap.get(business_unit_id) ??
        null;

      const pt = String(product.product_type || '').toUpperCase();
      const images =
        pt === 'EVENT'
          ? [product.event_thumbnail_url || product.eventGalleries?.[0]?.image_url || null].filter(
              (u): u is string => typeof u === 'string' && u.length > 0,
            )
          : (product.images?.map(i => i.imageUrl) ?? []);
      const addons =
        product.product_addon
          ?.map(a => ({
            id: a.addon.id,
            name: a.addon.name,
            price: a.addon.price,
            image_url: a.addon.image_url,
            default_stock_quantity: Number(a.addon.default_stock_quantity ?? 0),
          }))
          .filter(a => a.default_stock_quantity > 0) ?? [];

      let basePriceCard = product.base_price_card;
      if (product.product_type === 'EVENT') {
        if (!saleChannelId) continue;
        basePriceCard = await getBasePriceCardObjForEvent(id, saleChannelId, {
          startOfDay,
          endOfDay,
        });
      }

      if (!basePriceCard) continue;

      const hasTimeSlots =
        product.product_type === 'EVENT' ? true : Boolean(product.productTimeSlots?.length);
      const usesClassPricing = Boolean(basePriceCard.price_on_class);

      const priceCardClasses = basePriceCard?.priceCardClasses;
      if (!priceCardClasses?.length) continue;

      const tickets: any[] = [];
      for (const pc of priceCardClasses) {
        const ticketClass = pc.ticket_class;
        const ticketTypes = pc.priceCardTicketTypes;

        // Determine sort order for this ticket class based on venue capacities
        let sortOrder = 0;
        if (sub_location_id) {
          const m = capacitySortMap.get(`SUB:${sub_location_id}`);
          sortOrder = m?.get(ticketClass.id) ?? sortOrder;
        }
        if (!sortOrder && location_id) {
          const m = capacitySortMap.get(`LOC:${location_id}`);
          sortOrder = m?.get(ticketClass.id) ?? sortOrder;
        }
        if (!sortOrder && business_unit_id) {
          const m = capacitySortMap.get(`BU:${business_unit_id}`);
          sortOrder = m?.get(ticketClass.id) ?? sortOrder;
        }

        if (usesClassPricing) {
          if (pc.price == null) continue;
          tickets.push({
            date: formattedDate,
            ticket_class: {
              id: ticketClass.id,
              name: ticketClass.name,
              sort_order: sortOrder,
            },
            ticket_type: {
              id: ticketTypes[0]?.ticket_type?.id ?? 0,
              name: ticketTypes[0]?.ticket_type?.name ?? '',
            },
            price: pc.price,
            addons,
            has_time_slots: hasTimeSlots,
          });
          continue;
        }

        if (!ticketTypes?.length) continue;
        for (const tt of ticketTypes) {
          tickets.push({
            date: formattedDate,
            ticket_class: {
              id: ticketClass.id,
              name: ticketClass.name,
              sort_order: sortOrder,
            },
            ticket_type: {
              id: tt.ticket_type?.id ?? 0,
              name: tt.ticket_type?.name ?? '',
            },
            price: tt.price,
            addons,
            has_time_slots: hasTimeSlots,
          });
        }
      }

      if (!tickets.length) continue;

      const pricedTickets = filterZeroPriceTicketsWhenAlternativesExist(tickets);
      if (!pricedTickets.length) continue;

      const sortedTickets = sortTicketsByPriceAsc(pricedTickets);

      const baseView = options?.tickets_view ?? 'separate';
      const eventView = options?.event_tickets_view ?? 'combined';
      const effectiveView = pt === 'EVENT' ? eventView : baseView;
      const shouldSortByPriceForGrouping =
        product.business_unit?.allow_product_grouping === true && effectiveView === 'separate';
      const ticketsForView = shouldSortByPriceForGrouping ? sortedTickets : pricedTickets;

      if (!shouldSortByPriceForGrouping) {
        ticketsForView.sort((a, b) => {
          const aOrder = a.ticket_class.sort_order ?? 0;
          const bOrder = b.ticket_class.sort_order ?? 0;
          if (aOrder !== bOrder) return aOrder - bOrder;
          if (a.ticket_class.id !== b.ticket_class.id) {
            return a.ticket_class.id - b.ticket_class.id;
          }
          const aTicketTypeId = a.ticket_type?.id ?? 0;
          const bTicketTypeId = b.ticket_type?.id ?? 0;
          return aTicketTypeId - bTicketTypeId;
        });
      }

      const finalTickets =
        effectiveView === 'combined' ? combineTickets(sortedTickets) : ticketsForView;

      const cashCardCfg =
        pt === 'CASH_CARD' ? product.cashCardConfig : null;

      result.push({
        product_id: id,
        sku: product.sku,
        name,
        description: description ?? null,
        short_description: short_description ?? null,
        base_price_card_id: product.base_price_card_id ?? null,
        allow_product_grouping: product.business_unit?.allow_product_grouping ?? false,
        category: {
          id: product.category?.id ?? null,
          name: product.category?.name ?? null,
        },
        images,
        currency,
        product_type: product.product_type,
        event_series: product.event_series?.name ?? null,
        private_sessions: product.private_sessions ?? false,
        course_data: {
          format: product.format,
          start_date: product.start_date,
          end_date: product.end_date,
          total_days: product.total_days,
          days_of_week: Array.isArray(product.days_of_week) ? product.days_of_week.map((d: any) => String(d)) : [],
          course_type: product.course_type,
          registration_start: product.registration_start,
          registration_end: product.registration_end,
        },
        tickets: finalTickets,
        ...(pt === 'CASH_CARD' && {
          validity_days: cashCardCfg?.validity_days ?? null,
          max_cards_per_transaction: cashCardCfg?.max_cards_per_transaction ?? null,
        }),
        ...(pt === 'EVENT' && {
          event_start_datetime: eventStartByProductId.get(id)?.toISOString() ?? null,
          event_end_datetime: eventEndByProductId.get(id)?.toISOString() ?? null,
        }),
      });
    }

    if (product_type === 'EVENT') {
      result.sort((a, b) => {
        const aTime = a.event_start_datetime
          ? new Date(a.event_start_datetime).getTime()
          : Number.MAX_SAFE_INTEGER;
        const bTime = b.event_start_datetime
          ? new Date(b.event_start_datetime).getTime()
          : Number.MAX_SAFE_INTEGER;
        if (aTime !== bTime) return aTime - bTime;
        return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      });
    } else {
      result.sort((a, b) => a.product_id - b.product_id);
    }
    return result;
  }

  async getProductsSearch(
    user: AuthenticatedRequest['user'],
    posTabType: 'PRODUCT' | 'COURSE' | 'EVENT' | 'CASH_CARD',
    search: string,
  ): Promise<any> {
    const q = String(search ?? '').trim();
    const buIds = user.data_scope.business_unit ?? [];
    const productTypeFilter =
      posTabType === 'EVENT'
        ? { equals: product_type.EVENT }
        : posTabType === 'COURSE'
          ? { in: [product_type.COURSE, product_type.PRIVATE_SESSION] }
          : posTabType === 'CASH_CARD'
            ? { equals: product_type.CASH_CARD }
            : { in: [product_type.SINGLE, product_type.BUNDLE] };

    const products = await prisma.product.findMany({
      where: {
        ...(q && {
          OR: [
            { name: { contains: q } },
            { description: { contains: q } },
            { short_description: { contains: q } },
            { sku: { contains: q } },
          ],
        }),
        product_type: productTypeFilter,
        status: { in: POS_LISTABLE_PRODUCT_STATUSES },
        is_deleted: false,
        ...(buIds.length > 0 ? { business_unit_id: { in: buIds } } : {}),
      },
      select: {
        id: true,
        name: true,
        business_unit_id: true,
        schedules: {
          where: {
            is_deleted: false,
            is_active: true,
            start_datetime: { gte: new Date() },
          },
          orderBy: {
            start_datetime: 'asc',
          },
          select: {
            start_datetime: true,
          },
        },
      },
    });

    const timezoneByBusinessUnit = new Map<number, string>();
    const transformedProducts = await Promise.all(
      products.map(async p => {
        const businessUnitId = p.business_unit_id ?? 0;
        let timezone = timezoneByBusinessUnit.get(businessUnitId);
        if (!timezone) {
          timezone = await resolveBusinessUnitTimezone(businessUnitId);
          timezoneByBusinessUnit.set(businessUnitId, timezone);
        }
        const todayYmd = todayYmdInBusinessTimezone(timezone);

        return {
          id: p.id,
          name: p.name,
          schedules:
            posTabType === 'CASH_CARD'
              ? []
              : [
                  ...new Set(
                    p.schedules
                      .map(s => formatScheduleDateYmd(s.start_datetime, timezone))
                      .filter((d): d is string => Boolean(d && d >= todayYmd)),
                  ),
                ].sort((a, b) => a.localeCompare(b)),
        };
      }),
    );

    if (posTabType === 'CASH_CARD') {
      return transformedProducts;
    }

    return transformedProducts.filter(p => p.schedules.length > 0);
  }
}
