import { prisma } from '../../../config/prisma';
import {
  GetAllTimeSlotRangesParams,
  TimeSlotRangePayload,
  UpdateTimeSlotRangePayload,
} from './time-slot-ranges.types';

export class TimeSlotRangeService {
  async getAllTimeSlotRanges(params: GetAllTimeSlotRangesParams) {
    const { page, limit, search, is_all, sortBy, sortOrder } = params;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: any = {
      is_deleted: false,
      ...(is_all ? {} : { is_active: true }),
    };

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { start_time: { contains: search, mode: 'insensitive' } },
        { end_time: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [timeSlotRanges, total] = await prisma.$transaction([
      prisma.time_slot_range.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.time_slot_range.count({ where: whereClause }),
    ]);

    return {
      timeSlotRanges,
      total,
    };
  }

  async getTimeSlotRangeById(id: number) {
    const timeSlotRange = await prisma.time_slot_range.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!timeSlotRange) {
      throw new Error('Time slot range not found');
    }

    return timeSlotRange;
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

