import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import moment from 'moment';

export class ProductService {
  async getAllProducts(
    business_unit_id: number | null,
    location_id: number | null,
    sub_location_id: number | null,
    date: Date,
    category_id: number | null = null,
    product_type: 'PRODUCT' | 'COURSE' | null = null,
    user: AuthenticatedRequest['user'],
  ): Promise<any> {
    const { business_unit, location, sub_location } = user.data_scope;

    console.log('business_unit===', category_id);

    if (!business_unit.includes(business_unit_id)) {
      throw new Error('Business unit not found');
    }
    if (location_id && !location.includes(location_id)) {
      throw new Error('Location not found');
    }
    if (sub_location_id && !sub_location.includes(sub_location_id)) {
      throw new Error('Sub location not found');
    }

    const formatted = moment(date).format('YYYY-MM-DD');

    const schedules = await prisma.$queryRaw<
      {
        product_id: number;
        business_unit_id: number | null;
        location_id: number | null;
        sub_location_id: number | null;
        pdc_business_unit_id: number | null;
        pdc_location_id: number | null;
        pdc_sub_location_id: number | null;
      }[]
    >`
      SELECT DISTINCT
        p.id AS product_id,
        p.business_unit_id,
        p.location_id,
        p.sub_location_id,
        pdc.business_unit_id  AS pdc_business_unit_id,
        pdc.location_id       AS pdc_location_id,
        pdc.sub_location_id   AS pdc_sub_location_id
      FROM product p
      LEFT JOIN schedule s
        ON s.product_id = p.id AND s.is_active = true
      LEFT JOIN product_distribution_channel pdc
        ON pdc.product_id = p.id
      WHERE
        p.is_deleted = false
        AND (
          p.product_type IN ('COURSE', 'PRIVATE_SESSION')
          OR (s.id IS NOT NULL AND s.date >= ${formatted}::date)
        )
    `;

    // AND s.date >= ${formatted}::date

    // AND s.business_unit_id = ${business_unit_id}

    const productIds = Array.from(schedules).map(s => Number(s.product_id));

    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        is_deleted: false,
        ...(category_id && {
          category_id: category_id,
        }),
        ...(product_type === 'PRODUCT' && {
          product_type: { in: ['SINGLE', 'BUNDLE'] },
        }),
        ...(product_type === 'COURSE' && {
          product_type: { in: ['COURSE', 'PRIVATE_SESSION'] },
        }),
      },
      select: {
        id: true,
        name: true,
        description: true,
        short_description: true,
        business_unit_id: true,
        location_id: true,
        sub_location_id: true,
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
              },
            },
          },
        },
        base_price_card_id: true,
        base_price_card: {
          select: {
            priceCardClasses: {
              select: {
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
      },
    });

    const buIds = new Set<number>();
    const locIds = new Set<number>();
    const subLocIds = new Set<number>();

    for (const p of products) {
      if (p.business_unit_id) buIds.add(p.business_unit_id);
      if (p.location_id) locIds.add(p.location_id);
      if (p.sub_location_id) subLocIds.add(p.sub_location_id);
    }

    const locations = await prisma.location.findMany({
      where: {
        id: { in: Array.from(locIds) },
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
        business_unit_id: true,
      },
    });

    const businessUnits = await prisma.business_unit.findMany({
      where: {
        id: { in: Array.from(buIds) },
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
    });

    const currencyMap = new Map<number, any>();
    for (const l of locations) {
      currencyMap.set(l.id, l.country?.currency ?? null);
    }
    for (const b of businessUnits) {
      currencyMap.set(b.id, b.country?.currency ?? null);
    }

    // --------------------------------------------------
    //  Ticket class sort orders from venue capacities
    // --------------------------------------------------
    const venueCapacities = await prisma.venue_capacity.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        OR: [
          subLocIds.size
            ? {
              venue_type: 'SUB_LOCATION',
              sub_location_id: { in: Array.from(subLocIds) },
            }
            : null,
          locIds.size
            ? {
              venue_type: 'LOCATION',
              location_id: { in: Array.from(locIds) },
            }
            : null,
          buIds.size
            ? {
              venue_type: 'BUSINESS_UNIT',
              business_unit_id: { in: Array.from(buIds) },
            }
            : null,
        ].filter(Boolean) as any,
      },
      select: {
        venue_type: true,
        business_unit_id: true,
        location_id: true,
        sub_location_id: true,
        ticket_class_id: true,
        sort_order: true,
      },
    });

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

    let productList: any[] = [];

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
        (location_id ? currencyMap.get(location_id) : null) ??
        currencyMap.get(business_unit_id) ??
        null;

      const images = product.images?.map(i => i.imageUrl) ?? [];
      const addons =
        product.product_addon?.map(a => ({
          id: a.addon.id,
          name: a.addon.name,
          price: a.addon.price,
          image_url: a.addon.image_url,
        })) ?? [];

      const hasTimeSlots = product.productTimeSlots?.length && product.productTimeSlots?.length > 0;

      const priceCardClasses = product.base_price_card?.priceCardClasses;
      if (!priceCardClasses?.length) continue;

      for (const pc of priceCardClasses) {
        const ticketClass = pc.ticket_class;
        const ticketTypes = pc.priceCardTicketTypes;
        if (!ticketTypes?.length) continue;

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

        for (const tt of ticketTypes) {
          productList.push({
            date: (date as Date).toISOString().split('T')[0],
            category: {
              id: product.category?.id,
              name: product.category?.name,
            },
            product_id: id,
            name,
            description: description ?? null,
            short_description: short_description ?? null,
            ticket_class: {
              id: ticketClass.id,
              name: ticketClass.name,
              sort_order: sortOrder,
            },
            ticket_type: {
              id: tt.ticket_type.id,
              name: tt.ticket_type.name,
            },
            price: tt.price,
            addons,
            images,
            currency,
            has_time_slots: hasTimeSlots,
            product_type: product.product_type,
            private_sessions: product.private_sessions ?? false,
            course_data: {
              format: product.format,
              start_date: product.start_date,
              end_date: product.end_date,
              total_days: product.total_days,
              days_of_week: product.days_of_week,
              course_type: product.course_type,
              registration_start: product.registration_start,
              registration_end: product.registration_end,
            },
          });
        }
      }
    }

    // Sort by product, then ticket class sort_order, then ticket_type
    productList.sort((a, b) => {
      if (a.product_id !== b.product_id) return a.product_id - b.product_id;
      const aOrder = a.ticket_class.sort_order ?? 0;
      const bOrder = b.ticket_class.sort_order ?? 0;
      if (aOrder !== bOrder) return aOrder - bOrder;
      if (a.ticket_class.id !== b.ticket_class.id) return a.ticket_class.id - b.ticket_class.id;
      return a.ticket_type.id - b.ticket_type.id;
    });

    // Group products by product_id
    const productMap = new Map<
      number,
      {
        product_id: number;
        name: string;
        description: string | null;
        short_description: string | null;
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
          days_of_week?: number[] | null;
          course_type?: string | null;
        };
        tickets: any[];
      }
    >();

    for (const item of productList) {
      if (!productMap.has(item.product_id)) {
        productMap.set(item.product_id, {
          product_id: item.product_id,
          name: item.name,
          description: item.description,
          short_description: item.short_description,
          category: item.category,
          images: item.images,
          currency: item.currency,
          product_type: item.product_type,
          private_sessions: item.private_sessions,
          course_data: item.course_data,
          tickets: [],
        });
      }
      const product = productMap.get(item.product_id)!;
      product.tickets.push({
        ticket_class: item.ticket_class,
        ticket_type: item.ticket_type,
        price: item.price,
        addons: item.addons,
        has_time_slots: item.has_time_slots,
        date: item.date,
      });
    }

    // Convert map to array
    return Array.from(productMap.values());
  }
}
