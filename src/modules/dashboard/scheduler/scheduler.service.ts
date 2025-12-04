import { prisma } from '../../../config/prisma';
import { formatTimeToString } from '@/utils/commonFunctions';
import {
  CreateSchedulePayload,
  GetSchedulesQuery,
  ScheduleWithDetails,
  GetSchedulesGridQuery,
  GetSchedulesGridResponse,
  ScheduleGridSaleChannel,
  ScheduleGridProduct,
} from './scheduler.types';

export class SchedulerService {
  async getSchedules(query: GetSchedulesQuery): Promise<ScheduleWithDetails[]> {
    const { business_unit_id, sale_channel_id, date_from, date_to } = query;

    // Build the where clause
    const where: any = {
      business_unit_id,
      // Include relations
      business_unit: {
        is_deleted: false,
        is_active: true,
      },
    };

    // Add optional filters
    if (sale_channel_id) {
      where.sale_channel_id = sale_channel_id;
    }

    if (date_from && date_to) {
      where.date = {
        gte: new Date(date_from),
        lte: new Date(date_to),
      };
    } else if (date_from) {
      where.date = {
        gte: new Date(date_from),
      };
    } else if (date_to) {
      where.date = {
        lte: new Date(date_to),
      };
    }

    // Fetch schedules with related data
    const schedules = await prisma.schedule.findMany({
      where,
      include: {
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
        sale_channel: {
          select: {
            id: true,
            name: true,
          },
        },
        // Note: product relation is commented out in schema, so we'll need to fetch separately
        // For now, we'll include time slot range via product_time_slot relation
      },
      orderBy: [{ date: 'asc' }, { days_of_week: 'asc' }],
    });

    // For each schedule, fetch the product and time slot details
    const schedulesWithDetails: ScheduleWithDetails[] = [];

    for (const schedule of schedules) {
      // Find the product_time_slot that matches this schedule's time slot
      const productTimeSlot = await prisma.product_time_slot.findFirst({
        where: {
          product_id: parseInt(schedule.product_id),
          time_slot_range_id: schedule.time_slots,
          is_deleted: false,
          is_active: true,
        },
        include: {
          time_slot_range: {
            select: {
              id: true,
              start_time: true,
              end_time: true,
            },
          },
        },
      });

      if (!productTimeSlot) {
        console.warn(`No product time slot found for schedule ${schedule.id}`);
        continue;
      }

      // Fetch product details
      const product = await prisma.product.findFirst({
        where: {
          id: parseInt(schedule.product_id),
          is_deleted: false,
        },
        select: {
          id: true,
          name: true,
          description: true,
        },
      });

      if (!product) {
        console.warn(`No product found for schedule ${schedule.id}`);
        continue;
      }

      // Fetch price card if available
      let priceCard = null;
      if (schedule.price_card_id) {
        const priceCardData = await prisma.price_card.findFirst({
          where: {
            id: schedule.price_card_id,
            is_deleted: false,
          },
          select: {
            id: true,
            name: true,
            color: true,
          },
        });
        if (priceCardData && priceCardData.color) {
          priceCard = {
            id: priceCardData.id,
            name: priceCardData.name,
            color: priceCardData.color,
          };
        }
      }

      schedulesWithDetails.push({
        id: schedule.id,
        business_unit_id: schedule.business_unit_id,
        sale_channel_id: schedule.sale_channel_id || undefined,
        product_id: schedule.product_id,
        date: schedule.date,
        days_of_week: schedule.days_of_week,
        time_slots: schedule.time_slots,
        pricing_rule_id: schedule.pricing_rule_id || undefined,
        created_at: schedule.created_at,
        updated_at: schedule.updated_at,
        product: {
          id: product.id.toString(),
          name: product.name,
          description: product.description || undefined,
        },
        time_slot_range: {
          id: productTimeSlot.time_slot_range.id,
          start_time: productTimeSlot.time_slot_range.start_time
            ? formatTimeToString(productTimeSlot.time_slot_range.start_time)
            : '',
          end_time: productTimeSlot.time_slot_range.end_time
            ? formatTimeToString(productTimeSlot.time_slot_range.end_time)
            : '',
        },
        business_unit: schedule.business_unit,
        sale_channel: schedule.sale_channel || undefined,
        price_card: priceCard,
      });
    }

    return schedulesWithDetails;
  }

  async getProductTimeSlots(productId: string) {
    // First check if product exists
    const product = await prisma.product.findFirst({
      where: {
        id: parseInt(productId),
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!product) {
      throw new Error('Product not found');
    }

    // Get all time slots for this product with their time slot ranges
    const productTimeSlots = await prisma.product_time_slot.findMany({
      where: {
        product_id: parseInt(productId),
        is_deleted: false,
        is_active: true,
        time_slot_range: {
          is_deleted: false,
          is_active: true,
        },
      },
      include: {
        time_slot_range: true,
      },
      orderBy: {
        time_slot_range: {
          start_time: 'asc',
        },
      },
    });

    // Format the time slots for frontend consumption
    const formattedTimeSlots = productTimeSlots.map(pts => ({
      id: pts.time_slot_range.id,
      label: `${formatTimeToString(pts.time_slot_range.start_time)} - ${formatTimeToString(pts.time_slot_range.end_time)}`,
      value: formatTimeToString(pts.time_slot_range.start_time),
      start_time: formatTimeToString(pts.time_slot_range.start_time),
      end_time: formatTimeToString(pts.time_slot_range.end_time),
    }));

    return {
      product: {
        id: product.id,
        name: product.name,
      },
      timeSlots: formattedTimeSlots,
    };
  }

  async createSchedule(payload: CreateSchedulePayload) {
    const {
      business_unit_id,
      sale_channel_id,
      product_id,
      days_of_week,
      time_slots,
      date_from,
      date_to,
      pricing_rule_id,
    } = payload;

    // Validate business unit exists
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    // Validate sale channel exists if provided
    if (sale_channel_id) {
      //   const saleChannel = await prisma.sale_channel.findFirst({
      //     where: {
      //       id: sale_channel_id,
      //       is_deleted: false,
      //       is_active: true,
      //     },
      //   });
      //   if (!saleChannel) {
      //     throw new Error('Sale channel not found');
      //   }
    }

    // Validate date range
    if (!date_from || !date_to) {
      throw new Error('Date range (date_from and date_to) is required');
    }

    const startDate = new Date(date_from);
    const endDate = new Date(date_to);

    if (startDate > endDate) {
      throw new Error('Start date cannot be after end date');
    }

    // Fetch product to get base price card ID
    const product = await prisma.product.findFirst({
      where: {
        id: parseInt(product_id),
        is_deleted: false,
      },
      select: {
        id: true,
        base_price_card_id: true,
      },
    });

    if (!product) {
      throw new Error('Product not found');
    }

    // Determine price card ID based on sale channel and product
    let priceCardId: string | null = null;

    // First, check product_price table for channel-specific price card
    if (sale_channel_id) {
      const productPrice = await prisma.product_price.findFirst({
        where: {
          product_id: parseInt(product_id),
          sale_channel_id: sale_channel_id,
          is_deleted: false,
          is_active: true,
        },
        select: {
          price_card_id: true,
        },
      });

      if (productPrice?.price_card_id) {
        priceCardId = productPrice.price_card_id;
      }
    }

    // If no channel-specific price found, use base price card from product
    if (!priceCardId && product.base_price_card_id) {
      priceCardId = product.base_price_card_id;
    }

    // Generate all dates within the range that match the selected days of week
    const scheduleEntries: any[] = [];
    const currentDate = new Date(startDate);

    while (currentDate <= endDate) {
      // Check if current date matches any of the selected days of week
      const dayOfWeek = currentDate.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();

      if (days_of_week.includes(dayOfWeek)) {
        // For each selected time slot, create a schedule entry
        for (const timeSlotId of time_slots) {
          const scheduleData: any = {
            business_unit_id,
            product_id,
            date: new Date(currentDate),
            days_of_week: dayOfWeek, // Single day for this specific entry
            time_slots: timeSlotId, // Single time slot ID as integer
          };

          // Add optional fields if they exist
          if (sale_channel_id) {
            scheduleData.sale_channel_id = sale_channel_id;
          }
          if (pricing_rule_id !== undefined) {
            scheduleData.pricing_rule_id = pricing_rule_id;
          }
          if (priceCardId) {
            scheduleData.price_card_id = priceCardId;
          }

          scheduleEntries.push(scheduleData);
        }
      }

      // Move to next day
      currentDate.setDate(currentDate.getDate() + 1);
    }

    if (scheduleEntries.length === 0) {
      throw new Error('No valid dates found within the specified range and days of week');
    }

    // Create all schedule entries
    const schedules = await prisma.schedule.createMany({
      data: scheduleEntries,
    });

    return {
      message: `Successfully created ${schedules.count} schedule entries`,
      count: schedules.count,
      dateRange: {
        from: date_from,
        to: date_to,
      },
      daysOfWeek: days_of_week,
      timeSlotsCount: time_slots.length,
    };
  }

  async updateProductPriceCard(
    productId: string,
    saleChannelId: string,
    newPriceCardId: string,
    timeSlotId: number,
    date?: string,
  ) {
    const productIdInt = parseInt(productId);

    // Validate product exists
    const product = await prisma.product.findFirst({
      where: {
        id: productIdInt,
        is_deleted: false,
      },
    });

    if (!product) {
      throw new Error('Product not found');
    }

    // Validate sale channel exists
    const saleChannel = await prisma.sale_channel.findFirst({
      where: {
        id: saleChannelId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!saleChannel) {
      throw new Error('Sale channel not found');
    }

    // Validate price card exists
    const priceCard = await prisma.price_card.findFirst({
      where: {
        id: newPriceCardId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!priceCard) {
      throw new Error('Price card not found');
    }

    // Find existing product_price entry
    const existingProductPrice = await prisma.product_price.findFirst({
      where: {
        product_id: productIdInt,
        sale_channel_id: saleChannelId,
        is_deleted: false,
      },
    });

    const oldPriceCardId = existingProductPrice?.price_card_id;

    // Use transaction to ensure data consistency
    const result = await prisma.$transaction(async tx => {
      // If date is provided, update schedules for that product, channel,
      // day-of-week and specific time slot. Don't modify product_price table
      // as it affects all schedules.
      if (date) {
        const targetDate = new Date(date);
        const startOfDay = new Date(targetDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(targetDate);
        endOfDay.setHours(23, 59, 59, 999);

        // Derive day-of-week (MON, TUE, etc.) from the provided date so that
        // we can update all schedules that belong to the same pattern
        // (same day-of-week and time slot) across the configured schedule
        // date range.
        const dayOfWeek = targetDate
          .toLocaleDateString('en-US', { weekday: 'short' })
          .toUpperCase();

        // Build where clause for schedule update
        const scheduleWhere: any = {
          product_id: productId, // String type in schedule
          sale_channel_id: saleChannelId,
          days_of_week: dayOfWeek,
          time_slots: timeSlotId,
        };

        // Update schedules for this product, sale channel, day-of-week and time slot
        const updateResult = await tx.schedule.updateMany({
          where: scheduleWhere,
          data: {
            price_card_id: newPriceCardId,
          },
        });

        return {
          product_price: null,
          updated_schedules_count: updateResult.count,
        };
      }

      // If no date is provided, update product_price and all schedules (original behavior)
      // If there's an existing product_price entry, deactivate it
      if (existingProductPrice) {
        await tx.product_price.update({
          where: {
            id: existingProductPrice.id,
          },
          data: {
            is_active: false,
            is_deleted: true,
          },
        });
      }

      // Create new product_price entry with new price card
      const newProductPrice = await tx.product_price.create({
        data: {
          product_id: productIdInt,
          sale_channel_id: saleChannelId,
          price_card_id: newPriceCardId,
          is_active: true,
          is_deleted: false,
        },
      });

      // Update existing schedules with old price card to use new price card
      if (oldPriceCardId) {
        // Update all schedules for this product and sale channel with the old price card
        const updateResult = await tx.schedule.updateMany({
          where: {
            product_id: productId, // String type in schedule
            sale_channel_id: saleChannelId,
            price_card_id: oldPriceCardId,
          },
          data: {
            price_card_id: newPriceCardId,
          },
        });

        return {
          product_price: newProductPrice,
          updated_schedules_count: updateResult.count,
        };
      }

      return {
        product_price: newProductPrice,
        updated_schedules_count: 0,
      };
    });

    return {
      message: 'Product price card updated successfully',
      product_id: productId,
      sale_channel_id: saleChannelId,
      old_price_card_id: oldPriceCardId,
      new_price_card_id: newPriceCardId,
      updated_schedules_count: result.updated_schedules_count,
    };
  }

  async getProductPriceCard(
    productId: string,
    saleChannelId: string,
    date?: string,
    timeSlotId?: number,
  ) {
    // Get product with base price card
    const product = await prisma.product.findFirst({
      where: {
        id: parseInt(productId),
        is_deleted: false,
      },
      select: {
        id: true,
        base_price_card_id: true,
      },
    });

    if (!product) {
      throw new Error('Product not found');
    }

    // If date is provided, check the actual schedule's price_card_id for that date
    // and (optionally) specific time slot
    if (date) {
      const targetDate = new Date(date);
      const startOfDay = new Date(targetDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(targetDate);
      endOfDay.setHours(23, 59, 59, 999);

      // Build where clause for schedule lookup
      const scheduleWhere: any = {
        product_id: productId,
        sale_channel_id: saleChannelId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      };

      if (typeof timeSlotId === 'number') {
        scheduleWhere.time_slots = timeSlotId;
      }

      // Find a schedule for this product, sale channel, date and optional time slot
      const schedule = await prisma.schedule.findFirst({
        where: scheduleWhere,
        include: {
          price_card: {
            select: {
              id: true,
              name: true,
              color: true,
            },
          },
        },
        orderBy: {
          date: 'desc',
        },
      });

      // If schedule has a price card, return it
      if (schedule?.price_card_id && schedule.price_card) {
        return {
          price_card_id: schedule.price_card_id,
          price_card: schedule.price_card,
          is_base_price: false,
        };
      }
    }

    // Try to find channel-specific price card from product_price table
    const productPrice = await prisma.product_price.findFirst({
      where: {
        product_id: parseInt(productId),
        sale_channel_id: saleChannelId,
        is_deleted: false,
        is_active: true,
      },
      include: {
        price_card: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
      },
    });

    // If no channel-specific price found, return base price card
    if (!productPrice && product.base_price_card_id) {
      const basePriceCard = await prisma.price_card.findFirst({
        where: {
          id: product.base_price_card_id,
          is_deleted: false,
        },
        select: {
          id: true,
          name: true,
          color: true,
        },
      });

      return {
        price_card_id: basePriceCard?.id || null,
        price_card: basePriceCard,
        is_base_price: true,
      };
    }

    return {
      price_card_id: productPrice?.price_card_id || null,
      price_card: productPrice?.price_card || null,
      is_base_price: !productPrice,
    };
  }

  // Helper function to get color from price card
  private getPriceCardColor(
    priceCardId: string | null,
  ): 'green' | 'blue' | 'pink' | 'purple' | 'yellow' {
    // Default color mapping - you can customize this based on price card
    if (!priceCardId) return 'green';

    // Simple hash-based color assignment for consistency
    const hash = priceCardId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const colors: Array<'green' | 'blue' | 'pink' | 'purple' | 'yellow'> = [
      'green',
      'blue',
      'pink',
      'purple',
      'yellow',
    ];
    const colorIndex = hash % colors.length;
    return colors[colorIndex] || 'green';
  }

  async getSchedulesGrid(query: GetSchedulesGridQuery): Promise<GetSchedulesGridResponse> {
    const { business_unit_id, date, sale_channel_id } = query;

    // Parse the date
    const targetDate = new Date(date);
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    // Get day of week
    const dayOfWeek = targetDate.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();

    // Build where clause
    const where: any = {
      business_unit_id,
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
      days_of_week: dayOfWeek,
    };

    if (sale_channel_id) {
      where.sale_channel_id = sale_channel_id;
    }

    // Fetch schedules with related data
    const schedules = await prisma.schedule.findMany({
      where,
      include: {
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
        sale_channel: {
          select: {
            id: true,
            name: true,
          },
        },
        price_card: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
      },
      orderBy: [{ sale_channel_id: 'asc' }, { product_id: 'asc' }],
    });

    // Group schedules by sale channel and product
    const saleChannelMap = new Map<string, Map<string, typeof schedules>>();

    for (const schedule of schedules) {
      const channelId = schedule.sale_channel_id || 'no-channel';

      if (!saleChannelMap.has(channelId)) {
        saleChannelMap.set(channelId, new Map());
      }

      const productMap = saleChannelMap.get(channelId)!;
      if (!productMap.has(schedule.product_id)) {
        productMap.set(schedule.product_id, []);
      }

      productMap.get(schedule.product_id)!.push(schedule);
    }

    // Fetch product details and time slot ranges
    const saleChannels: ScheduleGridSaleChannel[] = [];

    for (const [channelId, productMap] of saleChannelMap.entries()) {
      const firstSchedule = Array.from(productMap.values())[0]?.[0];
      const channelName = firstSchedule?.sale_channel?.name || 'No Channel';

      const products: ScheduleGridProduct[] = [];

      for (const [productId, productSchedules] of productMap.entries()) {
        // Fetch product details
        // Note: product_id in schedule is String, but product.id is Int
        const product = await prisma.product.findFirst({
          where: {
            id: parseInt(productId),
            is_deleted: false,
          },
          select: {
            id: true,
            name: true,
          },
        });

        const productName = product?.name || 'Unknown Product';

        // Collect time ranges for this product
        const timeRanges: Array<{
          start_time: string;
          end_time: string;
          color: 'green' | 'blue' | 'pink' | 'purple' | 'yellow';
        }> = [];

        // Get time ranges from schedules
        for (const schedule of productSchedules) {
          // Fetch time slot range
          const timeSlotRange = await prisma.time_slot_range.findFirst({
            where: {
              id: schedule.time_slots,
              is_deleted: false,
              is_active: true,
            },
          });

          if (timeSlotRange?.start_time && timeSlotRange?.end_time) {
            // Convert Date to string format (HH:mm) if needed
            let startTime: string | Date = timeSlotRange.start_time;
            let endTime: string | Date = timeSlotRange.end_time;

            if (startTime instanceof Date) {
              const hours = startTime.getHours().toString().padStart(2, '0');
              const minutes = startTime.getMinutes().toString().padStart(2, '0');
              startTime = `${hours}:${minutes}`;
            }

            if (endTime instanceof Date) {
              const hours = endTime.getHours().toString().padStart(2, '0');
              const minutes = endTime.getMinutes().toString().padStart(2, '0');
              endTime = `${hours}:${minutes}`;
            }

            const color = this.getPriceCardColor(schedule.price_card_id || null);

            timeRanges.push({
              start_time: startTime,
              end_time: endTime,
              color,
            });
          }
        }

        // Determine product color (use first time range's color or default)
        const productColor: 'green' | 'blue' | 'pink' | 'purple' | 'yellow' =
          (timeRanges[0]?.color as 'green' | 'blue' | 'pink' | 'purple' | 'yellow') || 'green';

        products.push({
          id: productId,
          name: productName,
          color: productColor,
          timeRanges,
          isActive: false,
        });
      }

      saleChannels.push({
        id: channelId,
        name: channelName,
        isCollapsed: false,
        isActive: false,
        products,
      });
    }

    return {
      saleChannels,
    };
  }

  async getScheduleDates(businessUnitId: string): Promise<string[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const schedules = await prisma.schedule.findMany({
      where: {
        business_unit_id: businessUnitId,
        date: {
          gte: today,
        },
      },
      select: {
        date: true,
      },
      distinct: ['date'],
      orderBy: {
        date: 'asc',
      },
    });

    return schedules
      .map(s => {
        const d = s.date instanceof Date ? s.date : new Date(s.date);
        return d.toISOString().split('T')[0];
      })
      .filter((d): d is string => Boolean(d));
  }
}
