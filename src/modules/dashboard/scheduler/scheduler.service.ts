import { prisma } from '../../../config/prisma';
import { formatTimeToString } from '@/utils/commonFunctions';
import { CreateSchedulePayload, GetSchedulesQuery, ScheduleWithDetails } from './scheduler.types';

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
      orderBy: [
        { date: 'asc' },
        { days_of_week: 'asc' },
      ],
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
          start_time: productTimeSlot.time_slot_range.start_time ? formatTimeToString(productTimeSlot.time_slot_range.start_time) : '',
          end_time: productTimeSlot.time_slot_range.end_time ? formatTimeToString(productTimeSlot.time_slot_range.end_time) : '',
        },
        business_unit: schedule.business_unit,
        sale_channel: schedule.sale_channel || undefined,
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
}
