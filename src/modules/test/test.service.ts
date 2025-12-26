import { prisma } from '@/config/prisma';
import { PriceCardResponse, ProductResponse } from './test.types';

export class TestService {
  /**
   * Get all price cards in seed file format
   * Returns price cards with nested classes and ticket types
   */
  async getPriceCards(): Promise<PriceCardResponse[]> {
    const priceCards = await prisma.price_card.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      include: {
        priceCardClasses: {
          include: {
            ticket_class: {
              select: {
                id: true,
                name: true,
              },
            },
            priceCardTicketTypes: {
              include: {
                ticket_type: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: {
        created_at: 'asc',
      },
    });

    // Transform to match seed file format
    const formattedPriceCards: PriceCardResponse[] = priceCards.map((priceCard) => ({
      name: priceCard.name,
      description: priceCard.description,
      color: priceCard.color,
      classes: priceCard.priceCardClasses.map((priceCardClass) => ({
        name: priceCardClass.ticket_class.name,
        ticket_types: priceCardClass.priceCardTicketTypes.map((priceCardTicketType) => ({
          name: priceCardTicketType.ticket_type.name,
          price: Number(priceCardTicketType.price),
        })),
      })),
    }));

    return formattedPriceCards;
  }

  /**
   * Format time from DateTime to HH:mm format
   */
  private formatTime(date: Date): string {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  /**
   * Format time slot range to HH:mm-HH:mm format
   */
  private formatTimeSlot(startTime: Date, endTime: Date): string {
    const start = this.formatTime(startTime);
    const end = this.formatTime(endTime);
    return `${start}-${end}`;
  }

  /**
   * Get all products in seed file format
   * Returns products with nested relationships formatted as in seed file
   */
  async getProducts(): Promise<ProductResponse[]> {
    const products = await prisma.product.findMany({
      where: {
        is_deleted: false,
      },
      include: {
        business_unit: {
          select: {
            code: true,
          },
        },
        base_price_card: {
          select: {
            name: true,
          },
        },
        productCategories: {
          include: {
            category: {
              select: {
                slug: true,
              },
            },
          },
        },
        productTimeSlots: {
          where: {
            is_deleted: false,
            is_active: true,
          },
          include: {
            time_slot_range: {
              select: {
                start_time: true,
                end_time: true,
              },
            },
          },
        },
        product_addon: {
          include: {
            addon: {
              select: {
                name: true,
              },
            },
          },
        },
        prices: {
          where: {
            is_deleted: false,
            is_active: true,
          },
          include: {
            sale_channel: {
              select: {
                code: true,
              },
            },
          },
        },
      },
      orderBy: {
        created_at: 'asc',
      },
    });

    // Transform to match seed file format
    const formattedProducts: ProductResponse[] = products.map((product) => {
      // Get business unit code
      const business_unit_code = product.business_unit?.code || null;

      // Get base price card name
      const base_price_card = product.base_price_card?.name || null;

      // Get category slug (first category)
      const category =
        product.productCategories.length > 0 && product.productCategories[0]?.category
          ? product.productCategories[0].category.slug
          : null;

      // Format time slots
      const time_slots = product.productTimeSlots.map((productTimeSlot) =>
        this.formatTimeSlot(
          productTimeSlot.time_slot_range.start_time,
          productTimeSlot.time_slot_range.end_time,
        ),
      );

      // Get addon names
      const addons = product.product_addon.map((pa) => pa.addon.name);

      // Get unique sale channel codes
      const sale_channels = Array.from(
        new Set(
          product.prices
            .map((price) => price.sale_channel?.code)
            .filter((code): code is string => code !== null && code !== undefined),
        ),
      );

      return {
        name: product.name,
        short_description: product.short_description,
        description: product.description,
        product_type: product.product_type,
        status: product.status,
        business_unit_code,
        is_tax_inclusive: product.is_tax_inclusive,
        base_price_card,
        category,
        time_slots,
        addons,
        sale_channels,
      };
    });

    return formattedProducts;
  }
}

