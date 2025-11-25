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
    const { page, limit, search, sort, is_all, is_limited } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [
        { field: 'name' },
        { field: 'start_time' },
        { field: 'end_time' },
      ],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.time_slot_range,
    });

    const whereClause = {
      ...where,
      is_deleted: false,
    };

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
        }
      : {
          id: true,
          name: true,
          start_time: true,
          end_time: true,
          is_active: true,
          created_at: true,
          updated_at: true,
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
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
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
      data: timeSlotRanges,
    };

    return { timeSlotRanges: dataToSend, total };
  }

  async getTimeSlotRangeById(id: string) {
    let timeSlotRange = {};
    if (id !== 'new') {
      const timeSlotRangeData = await prisma.time_slot_range.findFirst({
        where: { id: Number(id), is_deleted: false },
      });

      if (!timeSlotRangeData) {
        throw new Error('Time slot range not found');
      }

      timeSlotRange = {
        ...timeSlotRangeData,
      };
    }

    const dataToSend = {
      pageHeader: {
        title: 'Time Slot Range',
        key: 'time_slot_range',
      },
      formLayout: {
        type: 'grid',
        columns: 2,
      },
      formFields: [
        {
          key: 'name',
          label: 'Name',
          type: 'text',
          required: true,
          placeholder: 'Morning Slot',
        },
        {
          key: 'start_time',
          label: 'Start Time',
          type: 'text',
          required: true,
          placeholder: '09:00',
        },
        {
          key: 'end_time',
          label: 'End Time',
          type: 'text',
          required: true,
          placeholder: '12:00',
        },
        {
          key: 'is_active',
          label: 'Status',
          type: 'switch',
          required: true,
        },
      ],
      values: timeSlotRange,
    };

    return dataToSend;
  }

  async createTimeSlotRange(payload: TimeSlotRangePayload) {
    const { name, start_time, end_time, is_active = true } = payload;

    const duplicateName = await prisma.time_slot_range.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Time slot range name already exists');
    }

    const timeSlotRange = await prisma.time_slot_range.create({
      data: {
        name,
        start_time,
        end_time,
        is_active,
        is_deleted: false,
      },
    });

    return timeSlotRange;
  }

  async updateTimeSlotRange(id: number, payload: UpdateTimeSlotRangePayload) {
    const existingTimeSlotRange = await prisma.time_slot_range.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTimeSlotRange) {
      throw new Error('Time slot range not found');
    }

    if (payload.name !== undefined && payload.name !== existingTimeSlotRange.name) {
      const duplicateName = await prisma.time_slot_range.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Time slot range name already exists');
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.start_time !== undefined) {
      updateData.start_time = payload.start_time;
    }
    if (payload.end_time !== undefined) {
      updateData.end_time = payload.end_time;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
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

