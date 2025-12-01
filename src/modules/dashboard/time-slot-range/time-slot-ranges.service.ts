import { formatTimeToString } from '@/utils/commonFunctions';
import { prisma } from '../../../config/prisma';
import {
  GetAllTimeSlotRangesParams,
  TimeSlotRangePayload,
  UpdateTimeSlotRangePayload,
} from './time-slot-ranges.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class TimeSlotRangeService {
  async getAllTimeSlotRanges(params: GetAllTimeSlotRangesParams) {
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
    } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: {
        search,
        sort,
      },
      searchFields: [{ field: 'name' }, { field: 'start_time' }, { field: 'end_time' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.time_slot_range,
    });

    const whereClause: any = {
      ...where,
      is_deleted: false,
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
          id: true,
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
            label: 'Active',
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
          key: 'business_unit',
          title: 'Business Unit',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'location',
          title: 'Location',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'sub_location',
          title: 'Sub Location',
          type: 'text',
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
      data: timeSlotRanges.map((range: any) => {
        return {
          id: range.id,
          start_time: formatTimeToString(range.start_time),
          end_time: formatTimeToString(range.end_time),
          is_active: range.is_active,
          created_at: range.created_at,
          updated_at: range.updated_at,
        };
      }),
    };

    return { timeSlotRanges: dataToSend, total };
  }

  async getTimeSlotRangeById(id: string) {
    let timeSlotRange = {};
    if (id !== 'new') {
      const timeSlotRangeData = await prisma.time_slot_range.findFirst({
        where: { id: Number(id), is_deleted: false },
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
              // business_unit: {
              //   select: {
              //     id: true,
              //     name: true,
              //   },
              // },
              // location: {
              //   select: {
              //     id: true,
              //     name: true,
              //   },
              // },
              // sub_location: {
              //   select: {
              //     id: true,
              //     name: true,
              //   },
              // },
            },
          },
        },
      });

      if (!timeSlotRangeData) {
        throw new Error('Time slot range not found');
      }

      timeSlotRange = {
        ...timeSlotRangeData,
        start_time: formatTimeToString(timeSlotRangeData.start_time),
        end_time: formatTimeToString(timeSlotRangeData.end_time),
        distribution: timeSlotRangeData.timeSlotDistributionMappers.map((mapper: any) => ({
          id: mapper.id,
          business_unit_id: mapper.business_unit_id,
          location_id: mapper.location_id,
          sub_location_id: mapper.sub_location_id,
          is_active: mapper.is_active,
        })),
      };
    }

    return timeSlotRange;
  }

  async createTimeSlotRange(payload: TimeSlotRangePayload) {
    const { start_time, end_time, distribution, is_active = true } = payload;

    for (const mapper of distribution) {
      if (!mapper.business_unit_id) {
        throw new Error('Business unit is required');
      }

      if (mapper.sub_location_id && !mapper.location_id) {
        throw new Error('Location is required if sub location is provided');
      }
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
      throw new Error('Time slot range already exists');
    }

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
                  business_unit_id: mapper.business_unit_id,
                  location_id: mapper.location_id || null,
                  sub_location_id: mapper.sub_location_id || null,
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
      throw new Error('Time slot range not found');
    }

    for (const mapper of distribution || []) {
      if (!mapper.business_unit_id) {
        throw new Error('Business unit is required');
      }
      if (mapper.sub_location_id && !mapper.location_id) {
        throw new Error('Location is required if sub location is provided');
      }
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
          location_id: mapper.location_id || null,
          sub_location_id: mapper.sub_location_id || null,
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
      throw new Error('Time slot range not found');
    }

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
}
