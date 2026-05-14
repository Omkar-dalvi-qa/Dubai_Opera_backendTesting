import {
  formatTimeToString,
  isBusinessUnitUser,
  
} from '@/utils/commonFunctions';
import { prisma } from '@/config/prisma';
import { Prisma } from '@prisma/client';
import {
  GetAllTimeSlotRangesParams,
  TimeSlotRangePayload,
  UpdateTimeSlotRangePayload,
} from './time-slot-ranges.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class TimeSlotRangeService {
  private async assertTimeSlotRangeNotUsedInUpcomingSchedule(
    tx: Prisma.TransactionClient | typeof prisma,
    timeSlotRangeId: number,
  ) {
    const now = new Date();
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
    );
    const startOfTomorrowUtc = new Date(startOfTodayUtc.getTime() + 24 * 60 * 60 * 1000);

    const futureUsage = await tx.schedule.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: startOfTomorrowUtc },
        product_time_slot: {
          time_slot_range_id: timeSlotRangeId,
        },
      },
      select: { id: true },
    });
    if (futureUsage) {
      throw new Error(
        'Time slot range cannot be deleted because it is used in an upcoming schedule',
      );
    }

    const todayRows = await tx.schedule.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: startOfTodayUtc, lt: startOfTomorrowUtc },
        product_time_slot: {
          time_slot_range_id: timeSlotRangeId,
        },
      },
      select: {
        start_datetime: true,
        product_time_slot: {
          select: {
            time_slot_range: {
              select: {
                start_time: true,
              },
            },
          },
        },
      },
    });

    const hasUpcomingToday = todayRows.some(schedule => {
      const scheduleDate = schedule?.start_datetime ? new Date(schedule.start_datetime) : null;
      if (!scheduleDate || Number.isNaN(scheduleDate.getTime())) return false;
      const startTime = schedule?.product_time_slot?.time_slot_range?.start_time
        ? new Date(schedule.product_time_slot.time_slot_range.start_time)
        : null;
      const startDateTime = new Date(scheduleDate);
      if (startTime && !Number.isNaN(startTime.getTime())) {
        startDateTime.setUTCHours(startTime.getUTCHours(), startTime.getUTCMinutes(), 0, 0);
      } else {
        startDateTime.setUTCHours(23, 59, 59, 999);
      }
      return startDateTime >= now;
    });

    if (hasUpcomingToday) {
      throw new Error(
        'Time slot range cannot be deleted because it is used in an upcoming schedule',
      );
    }
  }

  async getAllTimeSlotRanges(
    params: GetAllTimeSlotRangesParams,
    user: AuthenticatedRequest['user'],
  ) {
    const {
      page,
      limit,
      search,
      sort,
      is_all,
      // is_limited,
      business_unit_id,
      location_id,
      sub_location_id,
      filters,
      is_active
    } = params;
    const { business_unit } = user.data_scope;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    // Parse filters if present
    let parsedFilters: any = {};
    if (filters && typeof filters === 'string') {
      try {
        parsedFilters = JSON.parse(filters);
      } catch (e) {
        // If parsing fails, treat as empty object
        parsedFilters = {};
      }
    } else if (filters && typeof filters === 'object') {
      parsedFilters = filters;
    }

    // Merge search, sort, and filters for buildPrismaQuery
    const queryParams = {
      search,
      sort,
      is_active,
      ...parsedFilters,
    };

    // Note: start_time and end_time are DateTime fields, so they can't be searched with 'contains'
    // We'll handle time search separately and only use buildPrismaQuery for filters
    const { where, orderBy } = buildPrismaQuery({
      query: queryParams,
      searchFields: [], // Remove start_time and end_time as they are DateTime fields
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'start_time', field: 'start_time' },
        { key: 'end_time', field: 'end_time' },
        { key: 'is_active', field: 'is_active' },
        { key: 'business_unit_id', field: 'business_unit_id' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.time_slot_range,
    });

    if (is_all === true) {
      where.AND.push({ is_active: true });
    }

    // Build search conditions for Business Unit and Time fields
    const searchConditions: any[] = [];
    
    // Add search conditions if search term exists
    if (search && search.trim().length > 0) {
      const searchTerm = search.trim();
      
      // Try to parse search term as time (HH:MM or HH:MM:SS format)
      const timePattern = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
      const timeMatch = searchTerm.match(timePattern);
      
      if (timeMatch && timeMatch[1] !== undefined && timeMatch[2] !== undefined) {
        // Search term is a time format, search in start_time and end_time
        const hours = parseInt(timeMatch[1]!, 10);
        const minutes = parseInt(timeMatch[2]!, 10);
        
        // Validate hours and minutes
        if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
          // Create date objects for today with the searched time
          // Since times are stored as DateTime, we need to search across all dates
          // We'll search for times that match the hour and minute
          const searchTimeStart = new Date();
          searchTimeStart.setHours(hours, minutes, 0, 0);
          const searchTimeEnd = new Date();
          searchTimeEnd.setHours(hours, minutes, 59, 999);
          
          // Search for start_time or end_time matching the time
          searchConditions.push(
            {
              start_time: {
                gte: searchTimeStart,
                lte: searchTimeEnd,
              },
            },
            {
              end_time: {
                gte: searchTimeStart,
                lte: searchTimeEnd,
              },
            }
          );
        }
      }
      
      // Always search Business Unit name (text search)
      searchConditions.push(
        {
          timeSlotDistributionMappers: {
            some: {
              is_deleted: false,
              business_unit: {
                name: {
                  contains: searchTerm,
                  mode: 'insensitive' as const,
                },
              },
            },
          },
        }
      );
    }

    // Build final where clause
    const whereClause: any = {
      ...where,
      is_deleted: false,
      ...(searchConditions.length > 0 ? { OR: searchConditions } : {}),
      ...(isBusinessUnitUser(user.data_scope)
        ? { timeSlotDistributionMappers: { some: { business_unit_id: { in: business_unit } } } }
        : {}),
    };

    // Add filter for mapper table if business_unit_id, location_id, or sub_location_id are provided
    if (business_unit_id || location_id || sub_location_id) {
      whereClause.timeSlotDistributionMappers = {
        some: {
          is_deleted: false,
          ...(business_unit_id && { business_unit_id }),
          ...(location_id && { location_id }),
          ...(sub_location_id && { sub_location_id }),
        },
      };
    }

    const selectFields = {
      id: true,
      start_time: true,
      end_time: true,
      is_active: true,
      created_at: true,
      updated_at: true,
      timeSlotDistributionMappers: {
        where: {
          is_deleted: false,
        },
        select: {
          business_unit: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    };

    const [timeSlotRanges, total] = await Promise.all([
      prisma.time_slot_range.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.time_slot_range.count({ where: whereClause }),
    ]);

    // Transform data to include business units only
    const transformedTimeSlots = timeSlotRanges.map((range: any) => {
      // Collect unique business units
      const businessUnits = new Set<string>();

      range.timeSlotDistributionMappers?.forEach((mapper: any) => {
        if (mapper.business_unit?.name) {
          businessUnits.add(mapper.business_unit.name);
        }
      });

      return {
        id: range.id,
        start_time: formatTimeToString(range.start_time),
        end_time: formatTimeToString(range.end_time),
        business_units: Array.from(businessUnits),
        is_active: range.is_active,
        created_at: range.created_at,
        updated_at: range.updated_at,
      };
    });

    const dataToSend = {
      pageHeader: {
        title: 'Time Slot Ranges',
        key: 'time_slot_ranges',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'is_active',
            label: 'Status',
            type: 'boolean',
            options: [
              {
                label: 'Active',
                value: true,
              },
              {
                label: 'Inactive',
                value: false,
              },
            ],
          },
        ],
      },
      tableHeader: [
        {
          key: 'start_time',
          title: 'Start Time',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'end_time',
          title: 'End Time',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'business_units',
          title: 'Business Units',
          type: 'badge',
          width: 150,
          sortable: false,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 150,
          sortable: true,
        },
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
        {
          key: 'updated_at',
          title: 'Updated At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: transformedTimeSlots,
    };

    return { timeSlotRanges: dataToSend, total };
  }

  async getTimeSlotRangeById(id: number) {
    const timeSlotRangeData = await prisma.time_slot_range.findFirst({
      where: { id, is_deleted: false },
      include: {
        timeSlotDistributionMappers: {
          where: {
            is_deleted: false,
          },
          select: {
            id: true,
            business_unit_id: true,
            location_id: true,
            sub_location_id: true,
            is_active: true,
            business_unit: {
              select: {
                id: true,
                name: true,
              },
            },
            location: {
              select: {
                id: true,
                name: true,
              },
            },
            sub_location: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (!timeSlotRangeData) {
      throw new Error('Time slot range was not found');
    }

    const timeSlotRange = {
      ...timeSlotRangeData,
      start_time: formatTimeToString(timeSlotRangeData.start_time),
      end_time: formatTimeToString(timeSlotRangeData.end_time),
      distribution: timeSlotRangeData.timeSlotDistributionMappers.map((mapper: any) => ({
        id: mapper.id,
        business_unit_id: mapper.business_unit_id,
        location_id: mapper.location_id,
        sub_location_id: mapper.sub_location_id,
        is_active: mapper.is_active,
        business_unit: mapper.business_unit ? {
          id: mapper.business_unit.id,
          name: mapper.business_unit.name,
        } : null,
        location: mapper.location ? {
          id: mapper.location.id,
          name: mapper.location.name,
        } : null,
        sub_location: mapper.sub_location ? {
          id: mapper.sub_location.id,
          name: mapper.sub_location.name,
        } : null,
      })),
    };

    return timeSlotRange;
  }

  async createTimeSlotRange(payload: TimeSlotRangePayload) {
    const { start_time, end_time, distribution, is_active = true } = payload;

    for (const mapper of distribution) {
      if (!mapper.business_unit_id) {
        throw new Error('A business unit is required');
      }

      // if (!mapper.location_id) {
      //   throw new Error('Location is required');
      // }

      // if (!mapper.sub_location_id) {
      //   throw new Error('Sub location is required');
      // }
    }

    // Convert time strings to DateTime (using today's date with the time)
    const today = new Date();
    const [startHours, startMinutes] = start_time.split(':').map(Number);
    const [endHours, endMinutes] = end_time.split(':').map(Number);
    const startDateTime = new Date(today);
    startDateTime.setHours(startHours!, startMinutes!, 0, 0);
    const endDateTime = new Date(today);
    endDateTime.setHours(endHours!, endMinutes!, 0, 0);

    const existingTimeSlotRange = await prisma.time_slot_range.findFirst({
      where: {
        is_deleted: false,
        start_time: startDateTime,
        end_time: endDateTime,
      },
    });

    if (existingTimeSlotRange) {
      throw new Error('A time slot range with this start and end time already exists');
    }

    console.log('distribution ====>', distribution);
    // Create time slot range
    const timeSlotRange = await prisma.time_slot_range.create({
      data: {
        start_time: startDateTime,
        end_time: endDateTime,
        is_active,
        is_deleted: false,
        ...(distribution && distribution.length > 0
          ? {
              timeSlotDistributionMappers: {
                create: distribution.map((mapper: any) => ({
                  business_unit: {
                    connect: { id: mapper.business_unit_id },
                  },
                  ...(mapper.location_id && { location: { connect: { id: mapper.location_id } } }),
                  ...(mapper.sub_location_id && {
                    sub_location: { connect: { id: mapper.sub_location_id } },
                  }),
                  is_active: true,
                  is_deleted: false,
                })),
              },
            }
          : {}),
      },
    });

    return timeSlotRange;
  }

  async updateTimeSlotRange(id: number, payload: UpdateTimeSlotRangePayload) {
    const { start_time, end_time, distribution, is_active } = payload;

    const existingTimeSlotRange = await prisma.time_slot_range.findFirst({
      where: {
        id,
        is_deleted: false,
      },
      include: {
        timeSlotDistributionMappers: {
          where: {
            is_deleted: false,
          },
        },
      },
    });

    if (!existingTimeSlotRange) {
      throw new Error('Time slot range was not found');
    }

    for (const mapper of distribution || []) {
      if (!mapper.business_unit_id) {
        throw new Error('A business unit is required');
      }
      // if (!mapper.location_id) {
      //   throw new Error('Location is required');
      // }
      // if (!mapper.sub_location_id) {
      //   throw new Error('Sub location is required');
      // }
    }

    const updateData: any = {};

    if (start_time !== undefined) {
      // Convert time string to DateTime
      const today = new Date();
      const [startHours, startMinutes] = start_time.split(':').map(Number);
      const startDateTime = new Date(today);
      startDateTime.setHours(startHours!, startMinutes!, 0, 0);
      updateData.start_time = startDateTime;
    }
    if (end_time !== undefined) {
      // Convert time string to DateTime
      const today = new Date();
      const [endHours, endMinutes] = end_time.split(':').map(Number);
      const endDateTime = new Date(today);
      endDateTime.setHours(endHours!, endMinutes!, 0, 0);
      updateData.end_time = endDateTime;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    // Handle mapper updates
    if (distribution && distribution.length > 0) {
      await prisma.time_slot_distribution_mapper.deleteMany({
        where: {
          time_slot_range_id: id,
          is_deleted: false,
        },
      });

      await prisma.time_slot_distribution_mapper.createMany({
        data: distribution.map((mapper: any) => ({
          time_slot_range_id: id,
          business_unit_id: mapper.business_unit_id,
          location_id: mapper.location_id,
          sub_location_id: mapper.sub_location_id,
          is_active: mapper.is_active,
        })),
      });
    } else {
      await prisma.time_slot_distribution_mapper.deleteMany({
        where: {
          time_slot_range_id: id,
          is_deleted: false,
        },
      });
    }

    const updatedTimeSlotRange = await prisma.time_slot_range.update({
      where: { id },
      data: updateData,
    });

    return updatedTimeSlotRange;
  }

  async deleteTimeSlotRange(id: number) {
    const existingTimeSlotRange = await prisma.time_slot_range.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTimeSlotRange) {
      throw new Error('Time slot range was not found');
    }

    await this.assertTimeSlotRangeNotUsedInUpcomingSchedule(prisma, id);

    // Soft delete all associated mappers
    await prisma.time_slot_distribution_mapper.updateMany({
      where: {
        time_slot_range_id: id,
        is_deleted: false,
      },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    const deletedTimeSlotRange = await prisma.time_slot_range.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedTimeSlotRange;
  }

  async deleteTimeSlotRangeBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    let count = 0;
    await prisma.$transaction(async (tx) => {
      for (const id of ids) {
        const existing = await tx.time_slot_range.findFirst({
          where: { id, is_deleted: false },
        });
        if (!existing) continue;

        await this.assertTimeSlotRangeNotUsedInUpcomingSchedule(tx, id);

        await tx.time_slot_distribution_mapper.updateMany({
          where: {
            time_slot_range_id: id,
            is_deleted: false,
          },
          data: { is_deleted: true, is_active: false },
        });

        await tx.time_slot_range.update({
          where: { id },
          data: { is_deleted: true, is_active: false },
        });
        count += 1;
      }
    });

    return { count };
  }
}
