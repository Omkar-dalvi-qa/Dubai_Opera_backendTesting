import { prisma } from '@/config/prisma';
import { formatTimeToString } from '@/utils/commonFunctions';
import {
  CreateSchedulePayload,
  GetSchedulesQuery,
  ScheduleWithDetails,
  GetSchedulesGridQuery,
  GetSchedulesGridResponse,
  ScheduleGridSaleChannel,
  ScheduleGridProduct,
  ScheduleDateRangeResponse,
  ScheduleTimeRange,
  CreateSchedulePayloadWithConfigurations,
} from './scheduler.types';

import { DateTime } from 'luxon';
import { product_type } from '@prisma/client';

const normalize = (d: Date | string) => DateTime.fromJSDate(new Date(d)).startOf('day');

const isValidRange = (from: DateTime, to: DateTime) => from <= to;

const addDays = (d: DateTime, days: number) => d.plus({ days });

const subDays = (d: DateTime, days: number) => d.minus({ days });

const maxDate = (a: DateTime, b: DateTime) => (a > b ? a : b);

const minDate = (a: DateTime, b: DateTime) => (a < b ? a : b);

export class SchedulerService {
  /**
   * Find applicable pricing rule for a product based on date, day, time slot, and sale channel
   */
  async findApplicablePricingRule(
    productId: number,
    date: Date,
    dayOfWeek: string,
    timeSlotId: number,
    saleChannelId?: number,
    businessUnitId?: number,
  ): Promise<{ id: number; price_card_id: number | null } | null> {
    // Get the product_time_slot to check time_slot_range_id for matching
    const productTimeSlot = await prisma.product_time_slot.findUnique({
      where: { id: timeSlotId },
      select: { time_slot_range_id: true },
    });

    if (!productTimeSlot) {
      console.warn(`Product time slot ${timeSlotId} not found`);
      return null;
    }

    // Get all active pricing rules for this product
    // We'll filter by business unit, sale channel, and time slot in the application logic
    // to handle null values properly (null means "applies to all")
    const pricingRules = await prisma.product_pricing_rule.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        products: {
          some: {
            product_id: productId,
          },
        },
      },
      include: {
        products: {
          where: {
            product_id: productId,
          },
        },
        dates: true,
        weekdays: true,
        time_slot_range: true,
      },
      orderBy: {
        priority: 'desc', // Higher priority first
      },
    });

    // Filter rules based on business unit, sale channel, time slot, and their type/conditions
    const applicableRules = [];
    for (const rule of pricingRules) {
      // First check if rule matches business unit and sale channel
      // null values mean "applies to all"
      if (businessUnitId && rule.business_unit_id && rule.business_unit_id !== businessUnitId) {
        continue; // Skip this rule - business unit doesn't match
      }

      if (saleChannelId && rule.sale_channel_id && rule.sale_channel_id !== saleChannelId) {
        continue; // Skip this rule - sale channel doesn't match
      }

      // Check if rule applies to this specific time slot
      // The product_pricing_rule_product junction table can have a time_slot_range_id
      // null means "applies to all time slots for this product"
      const productRuleEntry = rule.products.find(p => p.product_id === productId);
      if (productRuleEntry) {
        // If the rule has a specific time_slot_range_id, it must match
        if (
          productRuleEntry.time_slot_range_id !== null &&
          productRuleEntry.time_slot_range_id !== productTimeSlot.time_slot_range_id
        ) {
          continue; // Skip this rule - time slot doesn't match
        }
      }

      let isApplicable = false;

      // Check rule type conditions
      switch (rule.ruleType) {
        case 'ALWAYS':
          // Always applies if product matches
          isApplicable = true;
          break;

        case 'DATE_RANGE':
          // Check if date falls within validFrom and validTo
          if (!rule.validFrom || !rule.validTo) {
            isApplicable = false;
          } else {
            const scheduleDate = new Date(date);
            scheduleDate.setHours(0, 0, 0, 0);
            const validFrom = new Date(rule.validFrom);
            validFrom.setHours(0, 0, 0, 0);
            const validTo = new Date(rule.validTo);
            validTo.setHours(23, 59, 59, 999);
            isApplicable = scheduleDate >= validFrom && scheduleDate <= validTo;
          }
          break;

        case 'FIXED_DATE':
          // Check if date matches any of the fixed dates
          if (!rule.dates || rule.dates.length === 0) {
            isApplicable = false;
          } else {
            const scheduleDateStr = date.toISOString().split('T')[0];
            isApplicable = rule.dates.some(ruleDate => {
              const ruleDateStr = new Date(ruleDate.date).toISOString().split('T')[0];
              return scheduleDateStr === ruleDateStr;
            });
          }
          break;

        case 'DAYS':
          // Check if day of week matches
          if (!rule.weekdays || rule.weekdays.length === 0) {
            isApplicable = false;
          } else {
            // dayOfWeek is already in format "MON", "TUE", etc. from the schedule creation
            isApplicable = rule.weekdays.some(weekday => weekday.dayOfWeek === dayOfWeek);
          }
          break;

        case 'TIME_RANGE':
          // Check if time slot matches - timeSlotId is now product_time_slot.id
          // For TIME_RANGE rules, we compare the product_time_slot's time_slot_range_id
          // We already have productTimeSlot from above
          if (!rule.time_slot_range_id) {
            isApplicable = false;
          } else {
            isApplicable = productTimeSlot.time_slot_range_id === rule.time_slot_range_id;
          }
          break;

        default:
          isApplicable = false;
          break;
      }

      if (isApplicable) {
        applicableRules.push(rule);
      }
    }

    // If blocking rule found, return it immediately (blocking rules take precedence)
    const blockingRule = applicableRules.find(rule => rule.isBlocking);
    if (blockingRule) {
      return {
        id: blockingRule.id,
        price_card_id: blockingRule.price_card_id,
      };
    }

    // Otherwise, return the first applicable rule (highest priority)
    if (applicableRules.length > 0) {
      const firstRule = applicableRules[0];
      if (firstRule) {
        return {
          id: firstRule.id,
          price_card_id: firstRule.price_card_id,
        };
      }
    }

    // No applicable rule found
    return null;
  }

  async getSchedules(query: GetSchedulesQuery): Promise<ScheduleWithDetails[]> {
    const { business_unit_id, sale_channel_id, product_id, date_from, date_to } = query;

    // Build the where clause
    const where: any = {
      business_unit_id,
      // Include relations
      business_unit: {
        is_deleted: false,
        is_active: true,
      },
      product: {
        is_deleted: false,
        product_type: product_type.SINGLE,
      },
    };

    // Add optional filters
    if (sale_channel_id) {
      where.sale_channel_id = sale_channel_id;
    }

    if (product_id) {
      where.product_id = product_id;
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
        // sale_channel: {
        //   select: {
        //     id: true,
        //     name: true,
        //   },
        // },
        schedulePriceCards: {
          select: {
            price_card: {
              select: {
                id: true,
                name: true,
                color: true,
              },
            },
            sale_channel: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        // price_card: {
        //   select: {
        //     id: true,
        //     name: true,
        //     color: true,
        //   },
        // },
        product_time_slot: {
          include: {
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              },
            },
          },
        },
      },
      orderBy: [{ start_datetime: 'asc' }, { id: 'asc' }],
    });

    if (schedules.length === 0) {
      return [];
    }

    // Extract unique product IDs and time slot IDs for batch fetching
    const productIds = new Set<number>();
    const timeSlotRangeIds = new Set<number>();
    const priceCardIds = new Set<number>();

    schedules.forEach(schedule => {
      productIds.add(schedule.product_id);
      timeSlotRangeIds.add(schedule.time_slots ?? 0);
      if (schedule.schedulePriceCards && schedule.schedulePriceCards.length > 0) {
        priceCardIds.add(schedule.schedulePriceCards[0]?.price_card?.id ?? 0);
      }
    });

    // Batch fetch all products and product_time_slots in parallel
    const [products, productTimeSlots] = await Promise.all([
      // Fetch all products at once
      prisma.product.findMany({
        where: {
          id: { in: Array.from(productIds) },
          is_deleted: false,
          product_type: product_type.SINGLE,
        },
        select: {
          id: true,
          name: true,
          description: true,
        },
      }),
      // Fetch all product_time_slots by their IDs
      prisma.product_time_slot.findMany({
        where: {
          id: { in: Array.from(timeSlotRangeIds) },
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
      }),
    ]);

    // Create lookup maps for O(1) access
    const productMap = new Map(products.map(p => [p.id, p]));
    const productTimeSlotMap = new Map(productTimeSlots.map(pts => [pts.id, pts]));

    // Build schedules with details using the lookup maps
    // const schedulesWithDetails: ScheduleWithDetails[] = [];
    const scheduleDetailMap = new Map<string, ScheduleWithDetails>();

    for (const schedule of schedules) {
      // Get product from map
      const product = productMap.get(schedule.product_id);
      if (!product) {
        console.warn(`No product found for schedule ${schedule.id}`);
        continue;
      }

      // Get product_time_slot from map
      const productTimeSlot = productTimeSlotMap.get(schedule.time_slots ?? 0);
      if (!productTimeSlot?.time_slot_range) {
        console.warn(`No product time slot found for schedule ${schedule.id}`);
        continue;
      }

      // Get price card (already included in schedule query)
      let priceCard = null;
      if (schedule.schedulePriceCards && schedule.schedulePriceCards.length > 0) {
        priceCard = {
          id: schedule.schedulePriceCards[0]?.price_card?.id ?? 0,
          name: schedule.schedulePriceCards[0]?.price_card?.name ?? '',
          color: schedule.schedulePriceCards[0]?.price_card?.color ?? '',
        };
      }

      const scheduleDetail: ScheduleWithDetails = {
        id: schedule.id,
        business_unit_id: schedule.business_unit_id,
        sale_channel_id: schedule.schedulePriceCards[0]?.sale_channel?.id ?? undefined,
        product_id: schedule.product_id,
        date: schedule.start_datetime ?? new Date(),
        days_of_week: schedule.days_of_week,
        time_slots: schedule.time_slots ?? 0,
        // pricing_rule_id: schedule.pricing_rule_id || undefined,
        is_active: schedule.is_active,
        created_at: schedule.created_at,
        updated_at: schedule.updated_at,
        product: {
          id: product.id,
          name: product.name,
          description: product.description || undefined,
        },
        product_time_slot: {
          id: productTimeSlot.id,
          time_slot_range: {
            id: productTimeSlot.time_slot_range.id,
            start_time: productTimeSlot.time_slot_range.start_time
              ? formatTimeToString(productTimeSlot.time_slot_range.start_time)
              : '',
            end_time: productTimeSlot.time_slot_range.end_time
              ? formatTimeToString(productTimeSlot.time_slot_range.end_time)
              : '',
          },
        },
        business_unit: schedule.business_unit,
        sale_channel: schedule.schedulePriceCards[0]?.sale_channel ?? undefined,
        price_card: priceCard,
      };

      // Create unique combination key: product_id, business_unit_id, sale_channel_id, time_slots, days_of_week, price_card_id
      const combinationKey = [
        schedule.product_id,
        schedule.business_unit_id,
        schedule.schedulePriceCards[0]?.sale_channel?.id ?? 'null',
        schedule.time_slots,
        schedule.days_of_week,
        schedule.schedulePriceCards[0]?.price_card?.id ?? 'null',
      ].join('|');

      // If we haven't seen this combination, or if this schedule has an earlier date (more representative), use it
      if (!scheduleDetailMap.has(combinationKey)) {
        scheduleDetailMap.set(combinationKey, scheduleDetail);
      } else {
        // Prefer schedule with earlier date (or keep existing if dates are same)
        const existing = scheduleDetailMap.get(combinationKey)!;
        if (schedule.start_datetime && existing.date < schedule.start_datetime) {
          scheduleDetailMap.set(combinationKey, scheduleDetail);
        }
      }
    }

    // Convert map values to array
    return Array.from(scheduleDetailMap.values());
  }

  async getProductTimeSlots(productId: number) {
    // First check if product exists
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        is_deleted: false,
        product_type: product_type.SINGLE,
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!product) {
      throw new Error('Product was not found');
    }

    // Get all time slots for this product with their time slot ranges
    const productTimeSlots = await prisma.product_time_slot.findMany({
      where: {
        product_id: productId,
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
      id: pts.id, // Use product_time_slot.id instead of time_slot_range.id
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
      throw new Error('Business unit was not found');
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
      //     throw new Error('Sale channel was not found');
      //   }
    }

    // Validate date range
    if (!date_from || !date_to) {
      throw new Error('A date range (date from and date to) is required');
    }

    const startDate = new Date(date_from);
    const endDate = new Date(date_to);

    if (startDate > endDate) {
      throw new Error('Start date cannot be after end date');
    }

    // Fetch product to get base price card ID
    const product = await prisma.product.findFirst({
      where: {
        id: product_id,
        is_deleted: false,
        product_type: product_type.SINGLE,
      },
      select: {
        id: true,
        base_price_card_id: true,
      },
    });

    if (!product) {
      throw new Error('Product was not found');
    }

    // Determine price card ID based on sale channel and product
    let priceCardId: number | null = null;

    // First, check product_price table for channel-specific price card
    if (sale_channel_id) {
      const productPrice = await prisma.product_price.findFirst({
        where: {
          product_id: product_id,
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
    const duplicateSchedules: string[] = [];

    // Normalize dates to start of day in local timezone to avoid timezone issues
    const startDateNormalized = new Date(startDate);
    startDateNormalized.setHours(0, 0, 0, 0);
    const endDateNormalized = new Date(endDate);
    endDateNormalized.setHours(23, 59, 59, 999);

    console.log('Creating schedules for date range:', {
      date_from,
      date_to,
      startDate: startDateNormalized.toISOString(),
      endDate: endDateNormalized.toISOString(),
      days_of_week,
      time_slots,
    });

    const currentDate = new Date(startDateNormalized);

    while (currentDate <= endDateNormalized) {
      // Check if current date matches any of the selected days of week
      const dayOfWeek = currentDate.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();

      if (days_of_week.includes(dayOfWeek)) {
        // For each selected time slot, create a schedule entry
        for (const timeSlotId of time_slots) {
          // Normalize date to start of day for comparison (to match dates regardless of time)
          const scheduleDate = new Date(currentDate);
          scheduleDate.setHours(0, 0, 0, 0);
          const scheduleDateEnd = new Date(scheduleDate);
          scheduleDateEnd.setHours(23, 59, 59, 999);

          // Check for duplicate schedule: product, sales channel, time slot, business unit, and date combination
          // Compare dates by checking if the date falls within the same day (ignoring time)
          const existingSchedule = await prisma.schedule.findFirst({
            where: {
              product_id: product_id,
              business_unit_id: business_unit_id,
              time_slots: timeSlotId,
              start_datetime: {
                gte: scheduleDate,
                lte: scheduleDateEnd,
              },

              // sale_channel_id: sale_channel_id || null,
            },
          });

          if (existingSchedule) {
            // Track duplicate dates but continue to process other dates
            const dateStr = scheduleDate?.toISOString()?.split('T')[0];
            if (dateStr) {
              duplicateSchedules.push(dateStr);
            }
            continue; // Skip this schedule entry, but continue processing other dates
          }

          // Check for applicable pricing rule for this specific date, day, time slot combination
          const applicablePricingRule = await this.findApplicablePricingRule(
            product_id,
            new Date(currentDate),
            dayOfWeek,
            timeSlotId,
            sale_channel_id,
            business_unit_id,
          );

          // Log for debugging
          if (applicablePricingRule) {
            console.log(
              `[Schedule Creation] Found applicable pricing rule ${applicablePricingRule.id} for product ${product_id}, date ${currentDate.toISOString().split('T')[0]}, day ${dayOfWeek}, timeSlot ${timeSlotId}, business_unit ${business_unit_id}, sale_channel ${sale_channel_id}`,
            );
          }

          // Normalize date to start of day for consistency
          const normalizedDate = new Date(scheduleDate);

          const scheduleData: any = {
            business_unit_id,
            product_id: product_id,
            date: normalizedDate,
            days_of_week: dayOfWeek, // Single day for this specific entry
            time_slots: timeSlotId, // Product time slot ID
          };

          // Add optional fields if they exist
          if (sale_channel_id) {
            scheduleData.sale_channel_id = sale_channel_id;
          }

          // If pricing rule found, use it; otherwise use manually provided pricing_rule_id or fallback to product price card
          if (applicablePricingRule) {
            scheduleData.pricing_rule_id = applicablePricingRule.id;
            // Use price card from pricing rule if available
            if (applicablePricingRule.price_card_id) {
              scheduleData.price_card_id = applicablePricingRule.price_card_id;
            } else if (priceCardId) {
              // Fallback to product price card if pricing rule doesn't have one
              scheduleData.price_card_id = priceCardId;
            }
          } else {
            // No pricing rule found - use existing logic
            if (pricing_rule_id !== undefined) {
              scheduleData.pricing_rule_id = pricing_rule_id;
            }
            if (priceCardId) {
              scheduleData.price_card_id = priceCardId;
            }
          }

          scheduleEntries.push(scheduleData);
        }
      }

      // Move to next day
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // If all dates are duplicates, throw an error
    if (scheduleEntries.length === 0) {
      const uniqueDates = [...new Set(duplicateSchedules)].sort();
      const dateCount = uniqueDates.length;

      // Create a user-friendly error message
      let errorMessage = `Schedule already exists for this product, sales channel, time slot, and business unit combination. `;

      if (dateCount === 1) {
        errorMessage += `The schedule already exists for date ${uniqueDates[0]}.`;
      } else if (dateCount <= 5) {
        errorMessage += `Schedules already exist for the following dates: ${uniqueDates.join(', ')}.`;
      } else {
        errorMessage += `Schedules already exist for ${dateCount} dates including: ${uniqueDates.slice(0, 3).join(', ')} and more.`;
      }

      errorMessage += ` A schedule can only be created once for each unique combination of product, sales channel, time slot, business unit, and date.`;

      throw new Error(errorMessage);
    }

    // If some dates are duplicates but we have entries to create, proceed with creation

    // Create all schedule entries
    const schedules = await prisma.schedule.createMany({
      data: scheduleEntries,
    });

    // After creating schedules, create schedule capacity records
    if (schedules.count > 0) {
      try {
        const capacityResult = await this.createScheduleCapacityRecords(
          business_unit_id,
          product_id,
          startDateNormalized,
          endDateNormalized,
        );
        console.log(
          `Successfully created ${capacityResult.createdCount} schedule capacity records`,
        );
      } catch (capacityError) {
        console.error('Error creating schedule capacity records:', capacityError);
        // Don't fail the entire operation if capacity creation fails
      }
    }

    // Prepare response message
    const uniqueDuplicateDates = [...new Set(duplicateSchedules)].sort();
    let message = `Successfully created ${schedules.count} schedule entries`;

    if (uniqueDuplicateDates.length > 0) {
      if (uniqueDuplicateDates.length === 1) {
        message += `. Skipped 1 date that already has a schedule: ${uniqueDuplicateDates[0]}`;
      } else if (uniqueDuplicateDates.length <= 5) {
        message += `. Skipped ${uniqueDuplicateDates.length} dates that already have schedules: ${uniqueDuplicateDates.join(', ')}`;
      } else {
        message += `. Skipped ${uniqueDuplicateDates.length} dates that already have schedules (including: ${uniqueDuplicateDates.slice(0, 3).join(', ')} and more)`;
      }
    }

    return {
      message,
      count: schedules.count,
      skippedCount: uniqueDuplicateDates.length,
      skippedDates: uniqueDuplicateDates,
      dateRange: {
        from: date_from,
        to: date_to,
      },
      daysOfWeek: days_of_week,
      timeSlotsCount: time_slots.length,
    };
  }

  async createScheduleWithConfigurations(payload: CreateSchedulePayloadWithConfigurations) {
    const { business_unit_id, sale_channel_id, product_id, configurations } = payload;

    // Validate business unit exists
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit was not found');
    }

    // Validate product exists
    const product = await prisma.product.findFirst({
      where: {
        id: product_id,
        is_deleted: false,
        product_type: product_type.SINGLE,
      },
      select: {
        id: true,
        base_price_card_id: true,
      },
    });

    if (!product) {
      throw new Error('Product was not found');
    }

    // Validate configurations array is not empty
    if (!configurations || configurations.length === 0) {
      throw new Error('At least one configuration entry is required');
    }

    // Validate all price cards exist
    const priceCardIds = new Set<number>();
    for (const config of configurations) {
      for (const cfg of config.config) {
        priceCardIds.add(cfg.price_card_id);
      }
    }

    const priceCards = await prisma.price_card.findMany({
      where: {
        id: { in: Array.from(priceCardIds) },
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
      },
    });

    const foundPriceCardIds = new Set(priceCards.map(pc => pc.id));
    const missingPriceCardIds = Array.from(priceCardIds).filter(id => !foundPriceCardIds.has(id));
    if (missingPriceCardIds.length > 0) {
      throw new Error(
        `The following price cards were not found: ${missingPriceCardIds.join(', ')}`,
      );
    }

    // Validate all time slots exist
    const timeSlotIds = new Set<number>();
    for (const config of configurations) {
      for (const cfg of config.config) {
        timeSlotIds.add(cfg.time_slot_id);
      }
    }

    const productTimeSlots = await prisma.product_time_slot.findMany({
      where: {
        id: { in: Array.from(timeSlotIds) },
        product_id: product_id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
      },
    });

    const foundTimeSlotIds = new Set(productTimeSlots.map(pts => pts.id));
    const missingTimeSlotIds = Array.from(timeSlotIds).filter(id => !foundTimeSlotIds.has(id));
    if (missingTimeSlotIds.length > 0) {
      throw new Error(
        `The following time slots were not found or are not associated with the product: ${missingTimeSlotIds.join(', ')}`,
      );
    }

    // Collect all schedule entries and duplicates across all configurations
    const allScheduleEntries: Array<{
      business_unit_id: number;
      product_id: number;
      days_of_week: string;
      time_slots: number;
      start_datetime: Date;
      end_datetime: Date;
      price_card_id: number;
      sale_channel_id: number | null;
    }> = [];
    const allDuplicateSchedules: string[] = [];
    const overallMinDate = new Date();
    overallMinDate.setFullYear(2100); // Set to far future initially
    const overallMaxDate = new Date();
    overallMaxDate.setFullYear(1900); // Set to far past initially

    // Process each configuration
    for (const configuration of configurations) {
      const { date_from, date_to, config } = configuration;

      // Validate date range
      if (!date_from || !date_to) {
        throw new Error('A date range (date from and date to) is required for each configuration');
      }

      const startDate = new Date(date_from);
      const endDate = new Date(date_to);

      if (startDate > endDate) {
        throw new Error('Start date cannot be after end date');
      }

      // Track overall date range
      if (startDate < overallMinDate) {
        overallMinDate.setTime(startDate.getTime());
      }
      if (endDate > overallMaxDate) {
        overallMaxDate.setTime(endDate.getTime());
      }

      // Validate config array is not empty
      if (!config || config.length === 0) {
        throw new Error('At least one config entry is required for each configuration');
      }

      // Normalize dates to start of day in local timezone
      const startDateNormalized = new Date(startDate);
      startDateNormalized.setHours(0, 0, 0, 0);
      const endDateNormalized = new Date(endDate);
      endDateNormalized.setHours(23, 59, 59, 999);

      const currentDate = new Date(startDateNormalized);

      // Generate all dates within the range
      while (currentDate <= endDateNormalized) {
        // Get day of week for current date
        const dayOfWeek = currentDate
          .toLocaleDateString('en-US', { weekday: 'short' })
          .toUpperCase();

        // Find all configs that match this day of week
        const matchingConfigs = config.filter(cfg => cfg.day_of_week === dayOfWeek);

        // For each matching config, create a schedule entry
        for (const cfg of matchingConfigs) {
          // Normalize date to start of day for comparison
          const scheduleDate = new Date(currentDate);
          scheduleDate.setHours(0, 0, 0, 0);
          const scheduleDateEnd = new Date(scheduleDate);
          scheduleDateEnd.setHours(23, 59, 59, 999);

          // Check for duplicate schedule
          const existingSchedule = await prisma.schedule.findFirst({
            where: {
              product_id: product_id,
              business_unit_id: business_unit_id,
              time_slots: cfg.time_slot_id,
              start_datetime: {
                gte: scheduleDate,
                lte: scheduleDateEnd,
              },
              schedulePriceCards: {
                some: {
                  sale_channel_id: sale_channel_id || null,
                  is_deleted: false,
                },
              },
            },
          });

          if (existingSchedule) {
            // Track duplicate dates but continue to process other dates
            const dateStr = scheduleDate?.toISOString()?.split('T')[0];
            if (dateStr) {
              allDuplicateSchedules.push(dateStr);
            }
            continue; // Skip this schedule entry
          }

          // Create schedule entry with explicit price card
          const normalizedDate = new Date(scheduleDate);

          const scheduleData = {
            business_unit_id,
            product_id: product_id,
            days_of_week: dayOfWeek,
            time_slots: cfg.time_slot_id,
            start_datetime: normalizedDate,
            end_datetime: scheduleDateEnd,
            price_card_id: cfg.price_card_id,
            sale_channel_id: sale_channel_id || null,
          };

          allScheduleEntries.push(scheduleData);
        }

        // Move to next day
        currentDate.setDate(currentDate.getDate() + 1);
      }
    }

    // If all dates are duplicates, throw an error
    if (allScheduleEntries.length === 0) {
      const uniqueDates = [...new Set(allDuplicateSchedules)].sort();
      const dateCount = uniqueDates.length;

      let errorMessage = `Schedule already exists for this product, sales channel, time slot, and business unit combination. `;

      if (dateCount === 1) {
        errorMessage += `The schedule already exists for date ${uniqueDates[0]}.`;
      } else if (dateCount <= 5) {
        errorMessage += `Schedules already exist for the following dates: ${uniqueDates.join(', ')}.`;
      } else {
        errorMessage += `Schedules already exist for ${dateCount} dates including: ${uniqueDates.slice(0, 3).join(', ')} and more.`;
      }

      errorMessage += ` A schedule can only be created once for each unique combination of product, sales channel, time slot, business unit, and date.`;

      throw new Error(errorMessage);
    }

    // Create schedules + schedule_price_card mappings
    const createdSchedules = await prisma.$transaction(async tx => {
      const created: Array<{ id: number }> = [];
      for (const entry of allScheduleEntries) {
        const schedule = await tx.schedule.create({
          data: {
            business_unit_id: entry.business_unit_id,
            product_id: entry.product_id,
            days_of_week: entry.days_of_week,
            time_slots: entry.time_slots,
            start_datetime: entry.start_datetime,
            end_datetime: entry.end_datetime,
          },
          select: {
            id: true,
          },
        });

        await tx.schedule_price_card.create({
          data: {
            schedule_id: schedule.id,
            price_card_id: entry.price_card_id,
            sale_channel_id: entry.sale_channel_id,
            is_default: false,
          },
        });

        created.push(schedule);
      }
      return created;
    });

    // After creating schedules, create schedule capacity records
    if (createdSchedules.length > 0) {
      try {
        overallMinDate.setHours(0, 0, 0, 0);
        overallMaxDate.setHours(23, 59, 59, 999);
        const capacityResult = await this.createScheduleCapacityRecords(
          business_unit_id,
          product_id,
          overallMinDate,
          overallMaxDate,
        );
        console.log(
          `Successfully created ${capacityResult.createdCount} schedule capacity records`,
        );
      } catch (capacityError) {
        console.error('Error creating schedule capacity records:', capacityError);
        // Don't fail the entire operation if capacity creation fails
      }
    }

    // Prepare response message
    const uniqueDuplicateDates = [...new Set(allDuplicateSchedules)].sort();
    let message = `Successfully created ${createdSchedules.length} schedule entries`;

    if (uniqueDuplicateDates.length > 0) {
      if (uniqueDuplicateDates.length === 1) {
        message += `. Skipped 1 date that already has a schedule: ${uniqueDuplicateDates[0]}`;
      } else if (uniqueDuplicateDates.length <= 5) {
        message += `. Skipped ${uniqueDuplicateDates.length} dates that already have schedules: ${uniqueDuplicateDates.join(', ')}`;
      } else {
        message += `. Skipped ${uniqueDuplicateDates.length} dates that already have schedules (including: ${uniqueDuplicateDates.slice(0, 3).join(', ')} and more)`;
      }
    }

    return {
      message,
      count: createdSchedules.length,
      skippedCount: uniqueDuplicateDates.length,
      skippedDates: uniqueDuplicateDates,
      configurationsCount: configurations.length,
    };
  }

  async updateProductPriceCard(
    productId: number,
    saleChannelId: number,
    newPriceCardId: number,
    timeSlotId: number,
    date?: string,
  ) {
    // Validate product exists
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        is_deleted: false,
        product_type: product_type.SINGLE,
      },
    });

    if (!product) {
      throw new Error('Product was not found');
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
      throw new Error('Sale channel was not found');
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
      throw new Error('Price card was not found');
    }

    // Find existing product_price entry
    const existingProductPrice = await prisma.product_price.findFirst({
      where: {
        product_id: productId,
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
        // Include date filter to update only the specific date's schedule
        const scheduleWhere: any = {
          product_id: productId, // Int type in schedule
          sale_channel_id: saleChannelId,
          days_of_week: dayOfWeek,
          time_slots: timeSlotId,
          date: {
            gte: startOfDay,
            lte: endOfDay,
          },
        };

        // Update schedules for this product, sale channel, day-of-week, time slot, and specific date
        const schedules = await tx.schedule.findMany({
          where: scheduleWhere,
          select: { id: true },
        });

        for (const schedule of schedules) {
          await tx.schedule.update({
            where: { id: schedule.id },
            data: {
              schedulePriceCards: {
                create: {
                  price_card_id: newPriceCardId,
                  sale_channel_id: saleChannelId,
                  is_default: false,
                },
              },
            },
          });
        }

        return {
          product_price: null,
          updated_schedules_count: schedules.length,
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
          product_id: productId,
          sale_channel_id: saleChannelId,
          price_card_id: newPriceCardId,
          is_active: true,
          is_deleted: false,
        },
      });

      // Update existing schedules with old price card to use new price card
      if (oldPriceCardId) {
        // Update all schedules for this product and sale channel with the old price card
        const schedules = await tx.schedule.findMany({
          where: {
            product_id: productId,
            schedulePriceCards: {
              some: {
                sale_channel_id: saleChannelId,
                price_card_id: oldPriceCardId,
              },
            },
          },
        });

        for (const schedule of schedules) {
          await tx.schedule.update({
            where: { id: schedule.id },
            data: {
              schedulePriceCards: {
                create: {
                  price_card_id: newPriceCardId,
                  sale_channel_id: saleChannelId,
                  is_default: false,
                },
              },
            },
          });
        }

        return {
          product_price: newProductPrice,
          updated_schedules_count: schedules.length,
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
    productId: number,
    saleChannelId: number,
    date?: string,
    timeSlotId?: number,
  ) {
    // Get product with base price card
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        is_deleted: false,
        product_type: product_type.SINGLE,
      },
      select: {
        id: true,
        base_price_card_id: true,
      },
    });

    if (!product) {
      throw new Error('Product was not found');
    }

    // If date is provided, check schedule_price_card for that date/channel
    // and (optionally) specific time slot.
    if (date) {
      const targetDate = new Date(date);
      const startOfDay = new Date(targetDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(targetDate);
      endOfDay.setHours(23, 59, 59, 999);

      const scheduleWhere: any = {
        product_id: productId,
        is_deleted: false,
        start_datetime: {
          gte: startOfDay,
          lte: endOfDay,
        },
      };

      if (timeSlotId !== undefined) {
        scheduleWhere.time_slots = timeSlotId;
      }

      const schedule = await prisma.schedule.findFirst({
        where: scheduleWhere,
        include: {
          schedulePriceCards: {
            where: {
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
          },
        },
        orderBy: {
          start_datetime: 'desc',
        },
      });

      const schedulePriceCard = schedule?.schedulePriceCards?.[0];
      if (schedulePriceCard?.price_card_id && schedulePriceCard.price_card) {
        return {
          price_card_id: schedulePriceCard.price_card_id,
          price_card: schedulePriceCard.price_card,
          is_base_price: false,
        };
      }
    }

    // Try to find channel-specific price card from product_price table
    const productPrice = await prisma.product_price.findFirst({
      where: {
        product_id: productId,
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

  async getSchedulesGrid(query: GetSchedulesGridQuery): Promise<GetSchedulesGridResponse> {
    const { business_unit_id, date, sale_channel_id } = query;

    const targetDate = new Date(date);
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const dayOfWeek = targetDate.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();

    const where: any = {
      business_unit_id,
      is_deleted: false,
      start_datetime: {
        gte: startOfDay,
        lte: endOfDay,
      },
      days_of_week: dayOfWeek,
      product: {
        is_deleted: false,
        product_type: product_type.SINGLE,
      },
    };

    if (sale_channel_id) {
      where.schedulePriceCards = {
        some: {
          sale_channel_id,
          is_deleted: false,
          is_active: true,
        },
      };
    }

    const schedules = await prisma.schedule.findMany({
      where,
      include: {
        product: {
          select: {
            id: true,
            name: true,
          },
        },
        schedulePriceCards: {
          where: {
            is_deleted: false,
            is_active: true,
            ...(sale_channel_id ? { sale_channel_id } : {}),
          },
          include: {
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
        },
        product_time_slot: {
          include: {
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              },
            },
          },
        },
      },
      orderBy: [{ product_id: 'asc' }, { time_slots: 'asc' }],
    });

    const saleChannelMap = new Map<
      number,
      {
        id: number;
        name: string;
        products: Map<
          number,
          {
            id: number;
            name: string;
            timeRanges: ScheduleTimeRange[];
          }
        >;
      }
    >();

    for (const schedule of schedules) {
      const productTimeSlot = schedule.product_time_slot;
      if (
        !productTimeSlot?.time_slot_range?.start_time ||
        !productTimeSlot?.time_slot_range?.end_time
      ) {
        continue;
      }

      for (const mapper of schedule.schedulePriceCards) {
        const channelId = mapper.sale_channel_id ?? 0;
        const channelName = mapper.sale_channel?.name || 'No Channel';

        if (!saleChannelMap.has(channelId)) {
          saleChannelMap.set(channelId, {
            id: channelId,
            name: channelName,
            products: new Map(),
          });
        }

        const channelGroup = saleChannelMap.get(channelId)!;
        if (!channelGroup.products.has(schedule.product_id)) {
          channelGroup.products.set(schedule.product_id, {
            id: schedule.product_id,
            name: schedule.product?.name || 'Unknown Product',
            timeRanges: [],
          });
        }

        const startTime = formatTimeToString(productTimeSlot.time_slot_range.start_time) || '';
        const endTime = formatTimeToString(productTimeSlot.time_slot_range.end_time) || '';
        const color = mapper.price_card?.color || '#3b82f6';

        channelGroup.products.get(schedule.product_id)!.timeRanges.push({
          start_time: startTime,
          end_time: endTime,
          color,
          schedule_id: schedule.id,
          is_active: schedule.is_active,
        });
      }
    }

    const saleChannels: ScheduleGridSaleChannel[] = [];

    for (const [, channelGroup] of saleChannelMap.entries()) {
      const products: ScheduleGridProduct[] = Array.from(channelGroup.products.values()).map(
        productGroup => {
          const timeRanges = productGroup.timeRanges.sort((a, b) => {
            const [aHour, aMin] = a.start_time.split(':').map(Number);
            const [bHour, bMin] = b.start_time.split(':').map(Number);
            const aMinutes = (aHour || 0) * 60 + (aMin || 0);
            const bMinutes = (bHour || 0) * 60 + (bMin || 0);
            return aMinutes - bMinutes;
          });
          const productColor: string = timeRanges[0]?.color || '#3b82f6';
          return {
            id: productGroup.id,
            name: productGroup.name,
            color: productColor,
            timeRanges,
            isActive: false,
          };
        },
      );

      saleChannels.push({
        id: channelGroup.id,
        name: channelGroup.name,
        isCollapsed: false,
        isActive: false,
        products,
      });
    }

    saleChannels.sort((a, b) => {
      if (a.id === 0) return 1;
      if (b.id === 0) return -1;
      return a.id - b.id;
    });

    for (const channel of saleChannels) {
      for (const product of channel.products) {
        product.timeRanges.sort((a, b) => {
          const [aHour, aMin] = a.start_time.split(':').map(Number);
          const [bHour, bMin] = b.start_time.split(':').map(Number);
          const aMinutes = (aHour || 0) * 60 + (aMin || 0);
          const bMinutes = (bHour || 0) * 60 + (bMin || 0);
          return aMinutes - bMinutes;
        });
      }
    }

    return {
      saleChannels,
    };
  }

  async getScheduleDates(businessUnitId: number): Promise<string[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + 180);

    const schedules = await prisma.schedule.findMany({
      where: {
        business_unit_id: businessUnitId,
        is_deleted: false,
        is_active: true,
        product: {
          is_deleted: false,
          product_type: product_type.SINGLE,
        },
        start_datetime: {
          gte: today,
          lte: endDate,
        },
      },
      select: {
        start_datetime: true,
      },
      orderBy: {
        start_datetime: 'asc',
      },
    });

    const uniqueDates = Array.from(
      new Set(
        schedules
          .map(s => s.start_datetime)
          .filter((value): value is Date => value != null)
          .map(s => s.toISOString().split('T')[0] as string),
      ),
    );

    return uniqueDates;
  }

  async updateScheduleStatus(
    scheduleId: number,
    isActive: boolean,
    options?: {
      updateAllForCombination?: boolean;
      businessUnitId?: number;
      saleChannelId?: number | null;
      productId?: number;
      daysOfWeek?: string;
      timeSlotId?: number;
      priceCardId?: number | null;
      excludedScheduleIds?: number[]; // Array of schedule IDs to exclude from update
    },
  ): Promise<{ id?: number; is_active?: boolean; count?: number }> {
    // If updateAllForCombination is true, update all matching schedules
    if (
      options?.updateAllForCombination &&
      options.businessUnitId &&
      options.productId &&
      options.daysOfWeek &&
      options.timeSlotId
    ) {
      const where: any = {
        business_unit_id: options.businessUnitId,
        product_id: options.productId,
        days_of_week: options.daysOfWeek,
        time_slots: options.timeSlotId,
        product: {
          is_deleted: false,
          product_type: product_type.SINGLE,
        },
      };

      // Handle null sale_channel_id (schedules without sale channel)
      if (options.saleChannelId === null) {
        where.sale_channel_id = null;
      } else if (options.saleChannelId !== undefined) {
        where.sale_channel_id = options.saleChannelId;
      }

      // Handle price_card_id as part of the combination (can be null)
      if (options.priceCardId === null) {
        where.price_card_id = null;
      } else if (options.priceCardId !== undefined) {
        where.price_card_id = options.priceCardId;
      }

      // Only update current or future dates, not past dates
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      where.date = {
        gte: today,
      };

      // Exclude specific schedule IDs if provided
      if (options?.excludedScheduleIds && options.excludedScheduleIds.length > 0) {
        // Ensure all IDs are numbers
        const excludedIds = options.excludedScheduleIds
          .map(id => Number(id))
          .filter(id => !isNaN(id));

        if (excludedIds.length > 0) {
          where.id = {
            notIn: excludedIds,
          };
          console.log('[updateScheduleStatus] Excluding schedule IDs:', excludedIds);
        }
      }

      const result = await prisma.schedule.updateMany({
        where,
        data: { is_active: isActive },
      });

      return { count: result.count };
    }

    // Otherwise, update only the specific schedule
    const singleProductSchedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        product: {
          is_deleted: false,
          product_type: product_type.SINGLE,
        },
      },
      select: { id: true },
    });
    if (!singleProductSchedule) {
      throw new Error('Schedule was not found for SINGLE product');
    }

    const schedule = await prisma.schedule.update({
      where: { id: singleProductSchedule.id },
      data: { is_active: isActive },
      select: {
        id: true,
        is_active: true,
      },
    });

    return schedule;
  }

  /**
   * Get price card for a specific schedule by schedule ID
   * This is used for the scheduler page to get the current price card for a specific schedule
   */
  async getSchedulePriceCard(scheduleId: number) {
    const schedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        is_deleted: false,
        product: {
          is_deleted: false,
          product_type: product_type.SINGLE,
        },
      },
      include: {
        schedulePriceCards: {
          where: {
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
          orderBy: [{ is_default: 'desc' }, { updated_at: 'desc' }],
        },
        product: {
          select: {
            id: true,
            base_price_card_id: true,
            product_type: true,
          },
        },
      },
    });

    if (!schedule) {
      throw new Error('Schedule was not found');
    }

    const schedulePriceCard = schedule.schedulePriceCards[0];
    if (schedulePriceCard?.price_card_id && schedulePriceCard.price_card) {
      return {
        price_card_id: schedulePriceCard.price_card_id,
        price_card: schedulePriceCard.price_card,
        is_base_price: false,
      };
    }

    // If no price card on schedule, return base price card if available
    if (schedule.product.base_price_card_id) {
      const basePriceCard = await prisma.price_card.findFirst({
        where: {
          id: schedule.product.base_price_card_id,
          is_deleted: false,
        },
        select: {
          id: true,
          name: true,
          color: true,
        },
      });

      if (basePriceCard) {
        return {
          price_card_id: basePriceCard.id,
          price_card: basePriceCard,
          is_base_price: true,
        };
      }
    }

    // Return null if no price card found
    return {
      price_card_id: null,
      price_card: null,
      is_base_price: false,
    };
  }

  /**
   * Update a specific schedule's price card by schedule ID
   * This is used for the scheduler page to update individual schedules
   */
  async updateSchedulePriceCard(
    scheduleId: number,
    priceCardId: number,
    options?: {
      updateAllForCombination?: boolean;
      businessUnitId?: number;
      saleChannelId?: number | null;
      productId?: number;
      daysOfWeek?: string;
      timeSlotId?: number;
      date?: string;
      excludedScheduleIds?: number[]; // Array of schedule IDs to exclude from update
    },
  ): Promise<{ id?: number; price_card_id?: number; count?: number }> {
    // Validate price card exists
    const priceCard = await prisma.price_card.findFirst({
      where: {
        id: priceCardId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!priceCard) {
      throw new Error('Price card was not found');
    }

    // If updateAllForCombination is true, update all matching schedules
    if (options?.updateAllForCombination) {
      // Always scope "update all" to the *same schedule batch/chain* as the clicked schedule:
      // - same combination (business unit, product, sale channel, day, time slot, price card)
      // - AND same continuous date range group (gap <= 7 days), which is what the UI shows in "Schedule Date Range".
      const clickedSchedule = await prisma.schedule.findUnique({
        where: { id: scheduleId },
        select: {
          id: true,
          business_unit_id: true,
          product_id: true,
          schedulePriceCards: {
            select: {
              sale_channel_id: true,
              price_card_id: true,
            },
          },
          days_of_week: true,
          time_slots: true,
          // price_card_id: true,
          start_datetime: true,
          product: {
            select: {
              product_type: true,
              is_deleted: true,
            },
          },
        },
      });

      if (!clickedSchedule) {
        throw new Error('Schedule was not found');
      }
      if (
        clickedSchedule.product?.is_deleted ||
        clickedSchedule.product?.product_type !== product_type.SINGLE
      ) {
        throw new Error('Schedule was not found for SINGLE product');
      }

      const currentPriceCardId = clickedSchedule.schedulePriceCards[0]?.price_card_id ?? null;
      const currentSaleChannelId = clickedSchedule.schedulePriceCards[0]?.sale_channel_id ?? null;

      const combinationWhere: any = {
        business_unit_id: clickedSchedule.business_unit_id,
        product_id: clickedSchedule.product_id,
        days_of_week: clickedSchedule.days_of_week,
        time_slots: clickedSchedule.time_slots,
        schedulePriceCards: {
          some: {
            sale_channel_id: currentSaleChannelId,
            price_card_id: currentPriceCardId,
            is_deleted: false,
            is_active: true,
          },
        },
      };

      // Fetch all schedule dates for this exact combination (including price card)
      const matchingSchedules = await prisma.schedule.findMany({
        where: combinationWhere,
        select: { start_datetime: true },
        orderBy: { start_datetime: 'asc' },
      });

      if (matchingSchedules.length === 0) {
        return { count: 0 };
      }

      const clickedDate = new Date(clickedSchedule.start_datetime ?? new Date());
      clickedDate.setHours(0, 0, 0, 0);

      const allDates = matchingSchedules
        .map(s => {
          const d = new Date(s.start_datetime ?? new Date());
          d.setHours(0, 0, 0, 0);
          return d;
        })
        .sort((a, b) => a.getTime() - b.getTime());

      // Identify the continuous date range group (gap <= 7 days) that contains the clicked schedule date.
      let currentMin: Date | null = null;
      let currentMax: Date | null = null;
      let groupMin: Date | null = null;
      let groupMax: Date | null = null;

      for (const date of allDates) {
        if (!currentMin || !currentMax) {
          currentMin = date;
          currentMax = date;
        } else {
          const daysDiff = Math.abs(
            (date.getTime() - currentMax.getTime()) / (1000 * 60 * 60 * 24),
          );
          if (daysDiff <= 7) {
            currentMax = date;
          } else {
            // Finalize previous range
            if (clickedDate >= currentMin && clickedDate <= currentMax) {
              groupMin = currentMin;
              groupMax = currentMax;
              break;
            }
            // Start new range
            currentMin = date;
            currentMax = date;
          }
        }
      }

      // If not found in-loop, check last range
      if (!groupMin || !groupMax) {
        if (currentMin && currentMax && clickedDate >= currentMin && clickedDate <= currentMax) {
          groupMin = currentMin;
          groupMax = currentMax;
        }
      }

      // Fallback: if grouping fails for any reason, scope to the clicked date only (safe default).
      const minDate = groupMin ?? clickedDate;
      const maxDate = groupMax ?? clickedDate;

      const start = new Date(minDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(maxDate);
      end.setHours(23, 59, 59, 999);

      // Only update current or future dates, not past dates
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const effectiveStart = start > today ? start : today;

      // Build where clause excluding specified schedule IDs
      const whereClause: any = {
        ...combinationWhere,
        start_datetime: {
          gte: effectiveStart,
          lte: end,
        },
      };

      // Exclude specific schedule IDs if provided
      if (options?.excludedScheduleIds && options.excludedScheduleIds.length > 0) {
        // Ensure all IDs are numbers
        const excludedIds = options.excludedScheduleIds
          .map(id => Number(id))
          .filter(id => !isNaN(id));

        if (excludedIds.length > 0) {
          // Verify these schedule IDs exist (but don't require them to match the combination)
          // This allows excluding schedules even if they don't match the current combination
          // The frontend should only send IDs that match, but we'll be lenient here
          const excludedSchedules = await prisma.schedule.findMany({
            where: {
              id: { in: excludedIds },
            },
            select: { id: true },
          });

          const validExcludedIds = excludedSchedules.map(s => s.id);

          if (validExcludedIds.length !== excludedIds.length) {
            console.warn(
              `[updateSchedulePriceCard] Some excluded IDs don't exist:`,
              `Expected ${excludedIds.length}, found ${validExcludedIds.length}`,
              `Excluded IDs: ${excludedIds.join(', ')}`,
              `Valid excluded IDs: ${validExcludedIds.join(', ')}`,
            );
          }

          // Always exclude the valid IDs, even if some don't match the combination
          // This ensures unchecked schedules are never updated
          if (validExcludedIds.length > 0) {
            // If whereClause already has an id condition, we need to combine it
            if (whereClause.id) {
              // If there's already a notIn, merge them
              if (whereClause.id.notIn) {
                whereClause.id.notIn = [...whereClause.id.notIn, ...validExcludedIds];
              } else {
                // If there's another id condition, we need to handle it differently
                // For now, just use notIn with the excluded IDs
                whereClause.id = {
                  notIn: validExcludedIds,
                };
              }
            } else {
              whereClause.id = {
                notIn: validExcludedIds,
              };
            }
          }
        } else {
          console.warn('[updateSchedulePriceCard] No valid excluded schedule IDs after filtering');
        }
      } else {
        console.log('[updateSchedulePriceCard] No excluded schedule IDs provided');
      }

      const schedules = await prisma.schedule.findMany({
        where: whereClause,
        select: { id: true },
      });

      for (const schedule of schedules) {
        await prisma.schedule.update({
          where: { id: schedule.id },
          data: {
            schedulePriceCards: {
              updateMany: {
                where: {
                  is_deleted: false,
                  is_active: true,
                  sale_channel_id: currentSaleChannelId, // ← deactivate the CURRENT channel's row
                },
                data: { is_deleted: true, is_active: false },
              },
              create: {
                price_card_id: priceCardId,
                sale_channel_id: currentSaleChannelId, // ← create with SAME channel
                is_default: false,
              },
            },
          },
        });
      }

      return { count: schedules.length };
    }

    // Otherwise, update only the specific schedule
    // Validate schedule exists
    const schedule = await prisma.schedule.findUnique({
      where: { id: scheduleId },
      select: { id: true },
    });

    if (!schedule) {
      throw new Error('Schedule was not found');
    }

    // Update the schedule's price card
    const scheduleForSingleProduct = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        product: {
          is_deleted: false,
          product_type: product_type.SINGLE,
        },
      },
      select: { id: true },
    });
    if (!scheduleForSingleProduct) {
      throw new Error('Schedule was not found for SINGLE product');
    }

    const updatedSchedule = await prisma.schedule.update({
      where: { id: scheduleForSingleProduct.id },
      data: {
        schedulePriceCards: {
          updateMany: {
            where: {
              is_deleted: false,
              is_active: true,
              sale_channel_id: options?.saleChannelId ?? null,
            },
            data: { is_deleted: true, is_active: false },
          },
          create: {
            price_card_id: priceCardId,
            sale_channel_id: options?.saleChannelId ?? null,
            is_default: false,
          },
        },
      },

      select: {
        id: true,
        // price_card_id: true,
        schedulePriceCards: {
          where: {
            is_deleted: false,
            is_active: true,
            price_card_id: priceCardId,
          },
          select: {
            price_card_id: true,
          },
        },
      },
    });

    return {
      id: updatedSchedule.id,
      price_card_id: updatedSchedule.schedulePriceCards[0]?.price_card_id ?? undefined,
    };
  }

  /**
   * Update existing schedules to apply pricing rules
   * This is called when a pricing rule is created or updated
   */
  async updateSchedulesForPricingRule(pricingRuleId: number): Promise<{ updatedCount: number }> {
    // Get the pricing rule with all its details
    const pricingRule = await prisma.product_pricing_rule.findUnique({
      where: { id: pricingRuleId },
      include: {
        products: {
          include: {
            product: true,
          },
        },
        dates: true,
        weekdays: true,
        time_slot_range: true,
      },
    });

    if (!pricingRule || !pricingRule.is_active || pricingRule.is_deleted) {
      return { updatedCount: 0 };
    }

    // Get all product IDs from this rule
    const productIds = pricingRule.products.map(p => p.product_id);

    if (productIds.length === 0) {
      return { updatedCount: 0 };
    }

    // Build where clause based on rule type
    const whereClause: any = {
      product_id: { in: productIds },
      is_deleted: false,
    };

    // Add business unit filter if rule has one
    // If rule has business_unit_id, only match schedules with that business unit
    // If rule has null business_unit_id, match all business units (don't add filter)
    if (pricingRule.business_unit_id) {
      whereClause.business_unit_id = pricingRule.business_unit_id;
    }

    // Add sale channel filter if rule has one
    if (pricingRule.sale_channel_id) {
      whereClause.sale_channel_id = pricingRule.sale_channel_id;
    }

    // Add filters based on rule type
    switch (pricingRule.ruleType) {
      case 'ALWAYS':
        // Apply to all schedules for these products
        break;

      case 'DATE_RANGE':
        if (pricingRule.validFrom && pricingRule.validTo) {
          whereClause.date = {
            gte: new Date(pricingRule.validFrom),
            lte: new Date(pricingRule.validTo),
          };
        } else {
          return { updatedCount: 0 };
        }
        break;

      case 'FIXED_DATE':
        if (pricingRule.dates && pricingRule.dates.length > 0) {
          const fixedDates = pricingRule.dates.map(d => new Date(d.date));
          whereClause.date = {
            in: fixedDates,
          };
        } else {
          return { updatedCount: 0 };
        }
        break;

      case 'DAYS':
        if (pricingRule.weekdays && pricingRule.weekdays.length > 0) {
          const days = pricingRule.weekdays.map(w => w.dayOfWeek);
          whereClause.days_of_week = { in: days };
        } else {
          return { updatedCount: 0 };
        }
        break;

      case 'TIME_RANGE':
        if (pricingRule.time_slot_range_id) {
          whereClause.time_slots = pricingRule.time_slot_range_id;
        } else {
          return { updatedCount: 0 };
        }
        break;

      default:
        return { updatedCount: 0 };
    }

    // Find all matching schedules
    const matchingSchedules = await prisma.schedule.findMany({
      where: whereClause,
      select: {
        id: true,
        product_id: true,
        start_datetime: true,
        days_of_week: true,
        time_slots: true,
        schedulePriceCards: {
          select: {
            sale_channel_id: true,
          },
        },
        business_unit_id: true,
      },
    });

    if (matchingSchedules.length === 0) {
      return { updatedCount: 0 };
    }

    // For each matching schedule, check if this rule should apply
    // (considering priority and blocking rules)
    let updatedCount = 0;

    for (const schedule of matchingSchedules) {
      const dayOfWeek = schedule.days_of_week;
      const scheduleDate = new Date(schedule.start_datetime ?? new Date());
      const timeSlotId = schedule.time_slots;

      // Check if this rule applies to this specific schedule
      const applicableRule = await this.findApplicablePricingRule(
        schedule.product_id,
        scheduleDate,
        dayOfWeek,
        timeSlotId ?? 0,
        schedule.schedulePriceCards[0]?.sale_channel_id ?? undefined,
        schedule.business_unit_id,
      );

      // If this rule is the applicable one, update the schedule
      if (applicableRule && applicableRule.id === pricingRuleId) {
        const updateData: any = {
          pricing_rule_id: pricingRuleId,
        };

        // Update price card if rule has one
        if (pricingRule.price_card_id) {
          updateData.price_card_id = pricingRule.price_card_id;
        }

        await prisma.schedule.update({
          where: { id: schedule.id },
          data: updateData,
        });

        updatedCount++;
      }
    }

    return { updatedCount };
  }

  /**
   * Re-evaluate all schedules for a product to apply the best pricing rules
   * This is useful when pricing rules are updated or new ones are added
   */
  async reapplyPricingRulesForProduct(productId: number): Promise<{ updatedCount: number }> {
    // Get all active schedules for this product
    const schedules = await prisma.schedule.findMany({
      where: {
        product_id: productId,
      },
      select: {
        id: true,
        product_id: true,
        start_datetime: true,
        days_of_week: true,
        time_slots: true,
        schedulePriceCards: {
          select: {
            sale_channel_id: true,
          },
        },
      },
    });

    let updatedCount = 0;

    for (const schedule of schedules) {
      const dayOfWeek = schedule.days_of_week;
      const scheduleDate = new Date(schedule.start_datetime ?? new Date());
      const timeSlotId = schedule.time_slots;

      // Find the best applicable pricing rule
      const applicableRule = await this.findApplicablePricingRule(
        schedule.product_id,
        scheduleDate,
        dayOfWeek,
        timeSlotId ?? 0,
        schedule.schedulePriceCards[0]?.sale_channel_id ?? undefined,
      );

      if (applicableRule) {
        // Get the pricing rule to get price_card_id
        const pricingRule = await prisma.product_pricing_rule.findUnique({
          where: { id: applicableRule.id },
          select: {
            id: true,
            price_card_id: true,
          },
        });

        if (pricingRule) {
          const updateData: any = {
            pricing_rule_id: pricingRule.id,
          };

          if (pricingRule.price_card_id) {
            updateData.price_card_id = pricingRule.price_card_id;
          }

          await prisma.schedule.update({
            where: { id: schedule.id },
            data: updateData,
          });

          updatedCount++;
        }
      } else {
        // No pricing rule found - clear pricing_rule_id but keep existing price_card_id
        // await prisma.schedule.update({
        //   where: { id: schedule.id },
        //   data: {
        //     pricing_rule_id: null,
        //   },
        // });
      }
    }

    return { updatedCount };
  }

  /**
   * Create schedule capacity records for newly created schedules
   * This function fetches capacity data from price card and creates capacity records for all combinations
   */
  async createScheduleCapacityRecords(
    businessUnitId: number,
    productId: number,
    startDate: Date,
    endDate: Date,
  ): Promise<{ createdCount: number }> {
    try {
      // Get capacity data for the product
      const capacityData = await this.getProductCapacityData(productId);

      if (capacityData.length === 0) {
        return { createdCount: 0 };
      }

      // Get the created schedules to know their IDs
      const createdSchedules = await prisma.schedule.findMany({
        where: {
          business_unit_id: businessUnitId,
          product_id: productId,
          start_datetime: {
            gte: startDate,
            lte: endDate,
          },
        },
        select: {
          id: true,
          business_unit_id: true,
          product_id: true,
        },
      });

      if (createdSchedules.length === 0) {
        return { createdCount: 0 };
      }

      // Get organization ID from business unit
      const businessUnit = await prisma.business_unit.findUnique({
        where: { id: businessUnitId },
        select: { organization_id: true },
      });

      if (!businessUnit) {
        throw new Error('Business unit was not found');
      }

      const capacityRecords: any[] = [];

      // Determine if capacity is flexible based on product's location hierarchy
      const product = await prisma.product.findUnique({
        where: { id: createdSchedules[0]?.product_id },
        include: {
          sub_location: true,
          location: true,
          business_unit: true,
        },
      });

      let isFlexible = false;
      if (product) {
        if (product.sub_location) {
          isFlexible = product.sub_location.capacity_type === 'FLEXIBLE';
        } else if (product.location) {
          isFlexible = product.location.capacity_type === 'FLEXIBLE';
        } else if (product.business_unit) {
          isFlexible = product.business_unit.capacity_type === 'FLEXIBLE';
        }
      }

      // For each created schedule and each capacity data combination, create capacity record
      for (const schedule of createdSchedules) {
        for (const capacity of capacityData) {
          capacityRecords.push({
            organization_id: businessUnit.organization_id,
            business_unit_id: schedule.business_unit_id,
            product_id: schedule.product_id,
            schedule_id: schedule.id,
            ticket_class_id: capacity.ticket_class_id,
            remaining_capacity: capacity.total_capacity,
            reserved_capacity: 0,
            sold_capacity: 0,
            total_capacity: capacity.total_capacity,
            is_flexible: isFlexible,
          });
        }
      }

      // Create all capacity records
      if (capacityRecords.length > 0) {
        await prisma.schedule_capacity_record.createMany({
          data: capacityRecords,
        });
        console.log(`Created ${capacityRecords.length} schedule capacity records`);
        return { createdCount: capacityRecords.length };
      }

      return { createdCount: 0 };
    } catch (error) {
      console.error('Error creating schedule capacity records:', error);
      throw error; // Re-throw to allow caller to handle
    }
  }

  /**
   * Get capacity data for all ticket types and ticket classes associated with a product
   * This is used when creating schedules to populate schedule_capacity_record table
   */
  async getProductCapacityData(productId: number): Promise<
    Array<{
      ticket_class_id: number;
      total_capacity: number;
    }>
  > {
    // Get product with its location hierarchy
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        sub_location: true,
        location: true,
        business_unit: true,
      },
    });

    if (!product) {
      throw new Error('Product was not found');
    }

    // Determine capacity source based on hierarchy
    let capacitySource: any = null;
    let capacityType: string = 'FIXED'; // default
    let cumulativeCapacity: number = 0; // default

    if (product.sub_location) {
      // Use sub_location
      capacitySource = product.sub_location;
      capacityType = product.sub_location.capacity_type;
      cumulativeCapacity = product.sub_location.cumulative_capacity || 0;
    } else if (product.location) {
      // Use location
      capacitySource = product.location;
      capacityType = product.location.capacity_type;
      cumulativeCapacity = product.location.cumulative_capacity || 0;
    } else if (product.business_unit) {
      // Use business_unit
      capacitySource = product.business_unit;
      capacityType = product.business_unit.capacity_type;
      cumulativeCapacity = product.business_unit.cumulative_capacity || 0;
    }

    // Get all price card classes for the product's base price card
    // If product has no base price card, return empty array
    if (!product.base_price_card_id) {
      return [];
    }

    const priceCardClasses = await prisma.price_card_class.findMany({
      where: {
        price_card_id: product.base_price_card_id,
        price_card: {
          is_deleted: false,
          is_active: true,
        },
      },
      include: {
        ticket_class: true,
        priceCardTicketTypes: {
          include: {
            ticket_type: true,
          },
          where: {
            ticket_type: {
              is_deleted: false,
              is_active: true,
            },
          },
        },
      },
    });

    const capacityData: Array<{
      ticket_class_id: number;
      total_capacity: number;
    }> = [];

    // For each price card class, get capacity (no longer per ticket type)
    for (const priceCardClass of priceCardClasses) {
      if (
        !priceCardClass.ticket_class ||
        !priceCardClass.ticket_class.is_active ||
        priceCardClass.ticket_class.is_deleted
      )
        continue;

      const ticketClassId = priceCardClass.ticket_class.id;

      let totalCapacity = 0;

      if (capacityType === 'FIXED' && capacitySource) {
        // Get capacity from venue_capacity table based on the capacity source
        let venueWhereCondition: any = {
          ticket_class_id: ticketClassId,
          is_deleted: false,
          is_active: true,
        };

        if (product.sub_location_id) {
          venueWhereCondition.sub_location_id = product.sub_location_id;
        } else if (product.location_id) {
          venueWhereCondition.location_id = product.location_id;
        } else if (product.business_unit_id) {
          venueWhereCondition.business_unit_id = product.business_unit_id;
        }

        const venueCapacities = await prisma.venue_capacity.findMany({
          where: venueWhereCondition,
          select: {
            fixed_capacity: true,
          },
        });

        // Use the maximum capacity found, or fallback to cumulative capacity
        if (venueCapacities.length > 0) {
          const capacities = venueCapacities
            .map(vc => vc.fixed_capacity)
            .filter(cap => cap !== null) as number[];
          totalCapacity = capacities.length > 0 ? Math.max(...capacities) : cumulativeCapacity;
        } else {
          totalCapacity = cumulativeCapacity;
        }
      } else {
        // FLEXIBLE: Use cumulative capacity from the source (all classes share same capacity)
        totalCapacity = cumulativeCapacity;
      }

      // Create one capacity entry per ticket class (not per ticket type)
      capacityData.push({
        ticket_class_id: ticketClassId,
        total_capacity: totalCapacity,
      });
    }

    console.log('manavcapacityData===>', JSON.stringify(capacityData, null, 2));

    return capacityData;
  }

  /**
   * Get date range for a specific schedule
   * Groups schedules by combination (business unit, product, sales channel, time slot, day of week, price card)
   * AND groups by continuous date ranges (schedules that form a sequential date range without large gaps)
   * Returns the min-max date range for schedules in the same batch
   */
  async getScheduleDateRange(scheduleId: number): Promise<ScheduleDateRangeResponse | null> {
    // Find the clicked schedule
    const clickedSchedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        product: {
          is_deleted: false,
          product_type: product_type.SINGLE,
        },
      },
      select: {
        id: true,
        business_unit_id: true,
        product_id: true,
        days_of_week: true,
        time_slots: true,
        start_datetime: true,
        schedulePriceCards: {
          select: {
            price_card_id: true,
            sale_channel_id: true,
          },
        },
      },
    });

    if (!clickedSchedule) {
      return null;
    }

    // Find all schedules with the exact same combination
    // Combination: business_unit_id, product_id, sale_channel_id, time_slots, days_of_week, price_card_id
    // Only include current or future dates (>= today) to match update behavior
    // IMPORTANT: After price card update, schedules have the NEW price_card_id, so we use the clicked schedule's current price_card_id
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const matchingSchedules = await prisma.schedule.findMany({
      where: {
        business_unit_id: clickedSchedule.business_unit_id,
        product_id: clickedSchedule.product_id,
        schedulePriceCards: {
          some: {
            price_card_id: clickedSchedule.schedulePriceCards[0]?.price_card_id ?? 0,
            sale_channel_id: clickedSchedule.schedulePriceCards[0]?.sale_channel_id ?? null,
          },
        },
        // sale_channel_id: clickedSchedule.sale_channel_id || null,
        days_of_week: clickedSchedule.days_of_week ?? '',
        time_slots: clickedSchedule.time_slots ?? 0,
        product: {
          is_deleted: false,
          product_type: product_type.SINGLE,
        },
        start_datetime: {
          gte: today, // Only include current or future dates
        },
      },
      select: {
        id: true,
        start_datetime: true,
      },
      orderBy: {
        start_datetime: 'asc',
      },
    });

    console.log('[getScheduleDateRange] Found matching schedules:', {
      count: matchingSchedules.length,
      clickedSchedulePriceCardId: clickedSchedule.schedulePriceCards[0]?.price_card_id ?? 0,
      scheduleIds: matchingSchedules.map(s => s.id),
      dates: matchingSchedules.map(s => s.start_datetime?.toISOString().split('T')[0] ?? ''),
    });

    if (matchingSchedules.length === 0) {
      return null;
    }

    // Group schedules by continuous date ranges
    // Schedules that form a continuous range (dates are close together) are from the same batch
    // We'll identify the group that contains the clicked schedule's date

    // Optimized: Pre-compute date strings for performance
    // For large datasets (year-long schedules), we need efficient operations
    const clickedDate = new Date(clickedSchedule.start_datetime ?? new Date());
    clickedDate.setHours(0, 0, 0, 0);
    const clickedDateStr = clickedDate.toISOString().split('T')[0] || '';

    // Build optimized data structure: Map of date string -> schedule IDs
    // Single pass: extract dates, normalize, and build map
    // This avoids multiple date conversions and nested loops
    const scheduleIdsByDateStr = new Map<string, number[]>();

    for (const schedule of matchingSchedules) {
      const date = new Date(schedule.start_datetime ?? new Date());
      date.setHours(0, 0, 0, 0);
      const dateStr = date.toISOString().split('T')[0] || '';

      if (dateStr) {
        if (!scheduleIdsByDateStr.has(dateStr)) {
          scheduleIdsByDateStr.set(dateStr, []);
        }
        scheduleIdsByDateStr.get(dateStr)!.push(schedule.id);
      }
    }

    // If no dates found, return early
    if (scheduleIdsByDateStr.size === 0) {
      return {
        minDate: clickedDateStr,
        maxDate: clickedDateStr,
        count: 1,
        allDates: [clickedDateStr],
        allDatesWithScheduleIds: [
          {
            date: clickedDateStr,
            scheduleIds: [scheduleId],
          },
        ],
      };
    }

    // Get all unique date strings and sort them
    const uniqueDateStrings = Array.from(scheduleIdsByDateStr.keys()).sort();

    // Find min and max dates efficiently (already sorted, so first and last are min/max)
    const minDateStr = uniqueDateStrings[0] || clickedDateStr;
    const maxDateStr = uniqueDateStrings[uniqueDateStrings.length - 1] || clickedDateStr;

    // Build array of date objects with schedule IDs (optimized - single pass)
    const allDatesWithIds = uniqueDateStrings.map((dateStr: string) => ({
      date: dateStr,
      scheduleIds: scheduleIdsByDateStr.get(dateStr) || [],
    }));

    const result = {
      minDate: minDateStr,
      maxDate: maxDateStr,
      count: uniqueDateStrings.length,
      allDates: uniqueDateStrings,
      allDatesWithScheduleIds: allDatesWithIds,
    };

    // Only log in development or for debugging
    if (process.env['NODE_ENV'] === 'development') {
      console.log('[getScheduleDateRange] Optimized result:', {
        count: result.count,
        dateRange: `${minDateStr} to ${maxDateStr}`,
        scheduleIdsByDateSize: scheduleIdsByDateStr.size,
      });
    }

    return result;
  }

  async buildDateRangeConfigurations(payload: {
    business_unit_id: number;
    sale_channel_id: number;
    product_id: number;
    selected_product_timeslot_ids: number[];
    selected_days_of_week: string[];
    config_from_date: string;
    config_to_date: string;
    default_price_card_id: number;
  }) {
    const {
      business_unit_id,
      sale_channel_id,
      product_id,
      selected_days_of_week,
      selected_product_timeslot_ids,
      config_from_date,
      config_to_date,
      default_price_card_id,
    } = payload;

    const userFrom = normalize(new Date(config_from_date));
    const userTo = normalize(new Date(config_to_date));

    // 1️⃣ Fetch pricing rules
    const pricingRulesData = await prisma.template_configurations_config.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        day_of_week: {
          in: selected_days_of_week,
        },
        product_time_slot_id: {
          in: selected_product_timeslot_ids,
        },
        template_configurations: {
          is_active: true,
          is_deleted: false,
          date_from: {
            lte: new Date(config_to_date),
          },
          date_to: {
            gte: new Date(config_from_date),
          },
          pricing_rule_template: {
            business_unit_id: business_unit_id,
            pricingRuleTemplateSaleChannels: {
              some: {
                sale_channel_id: sale_channel_id,
              },
            } as any, // Type assertion needed due to Prisma client type generation issue
            product_id: product_id,
            is_active: true,
            is_deleted: false,
          },
        },
      },
      include: {
        template_configurations: {
          include: {
            pricing_rule_template: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    } as any); // Type assertion to fix TypeScript error - Prisma runtime handles this correctly

    const pricingRules = pricingRulesData.map((config: any) => ({
      day_of_week: config.day_of_week,
      product_time_slot_id: config.product_time_slot_id,
      price_card_id: config.price_card_id,
      priority_order: config.template_configurations?.priority_order,
      date_from: config.template_configurations?.date_from,
      date_to: config.template_configurations?.date_to,
      is_allow_override: config.template_configurations?.is_allow_override,
    }));

    // 2️⃣ Intersect rules with user range
    const effectiveRules = pricingRules
      .map(rule => {
        const ruleFrom = normalize(new Date(rule.date_from));
        const ruleTo = normalize(new Date(rule.date_to));

        return {
          from: maxDate(userFrom, ruleFrom),
          to: minDate(userTo, ruleTo),
          day: rule.day_of_week,
          priorityOrder: rule.priority_order ?? 0,
          timeSlotId: rule.product_time_slot_id,
          priceCardId: rule.price_card_id,
          is_allow_override: rule.is_allow_override,
        };
      })
      .filter(r => isValidRange(r.from, r.to))
      // Sort by priority_order ascending (lower number = higher priority)
      .sort((a, b) => a.priorityOrder - b.priorityOrder);

    // 3️⃣ Build boundaries
    const boundaries = new Set<number>();
    boundaries.add(userFrom.toMillis());
    boundaries.add(addDays(userTo, 1).toMillis());

    effectiveRules.forEach(r => {
      boundaries.add(r.from.toMillis());
      boundaries.add(addDays(r.to, 1).toMillis());
    });

    const sorted = Array.from(boundaries)
      .sort((a, b) => a - b)
      .map(ts => DateTime.fromMillis(ts));

    // 4️⃣ Build sub-ranges
    const subRanges: { from: DateTime; to: DateTime }[] = [];

    for (let i = 0; i < sorted.length - 1; i++) {
      const from = sorted[i];
      const next = sorted[i + 1];
      if (!from || !next) continue;

      const to = subDays(next, 1);
      if (isValidRange(from, to)) {
        subRanges.push({ from, to });
      }
    }

    // 5️⃣ Build final configs
    const result = subRanges.map(range => {
      const timeSlotPriceCards: Record<string, number> = {};
      let isOverideByPricingRule = false;

      const overlappingRules = effectiveRules.filter(
        rule => !(rule.to < range.from || rule.from > range.to),
      );
      const is_allow_override =
        overlappingRules.length > 0
          ? overlappingRules?.[0]?.is_allow_override || false // highest priority rule
          : true; // no pricing rule → override allowed
      // Fill defaults
      selected_days_of_week.forEach(day => {
        selected_product_timeslot_ids.forEach(ts => {
          timeSlotPriceCards[`${day}-${ts}`] = default_price_card_id;
        });
      });

      // Override with pricing rules (sorted by priority - lower priority_order = higher priority)
      // Since rules are sorted by priority ascending, first match for each key wins (highest priority)
      effectiveRules.forEach(rule => {
        // Check if rule overlaps with this range
        // Rule overlaps if: rule.from <= range.to AND rule.to >= range.from
        if (!(rule.to < range.from || rule.from > range.to)) {
          const key = `${rule.day}-${rule.timeSlotId}`;
          // Only apply if not already set by a higher priority rule
          // Since rules are sorted by priority (ascending), first match has highest priority
          if (timeSlotPriceCards[key] === default_price_card_id) {
            timeSlotPriceCards[key] = rule.priceCardId;
            isOverideByPricingRule = true;
          }
        }
      });

      return {
        id: `config-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dateRange: {
          from: range.from.toJSDate().toISOString(),
          to: range.to.toJSDate().toISOString(),
        },
        selectedDays: selected_days_of_week,
        selectedTimeSlots: selected_product_timeslot_ids,
        timeSlotPriceCards,
        isOverideByPricingRule,
        isAllowOverride: is_allow_override,
      };
    });

    return result;
  }
}
