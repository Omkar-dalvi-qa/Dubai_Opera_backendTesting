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
      is_limited,
      business_unit_id,
      location_id,
      sub_location_id,
    } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: {
        search,
        sort,
        business_unit_id,
        location_id,
        sub_location_id,
      },
      searchFields: [
        { field: 'name' },
        { field: 'start_time' },
        { field: 'end_time' },
      ],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'string' },
        { key: 'location_id', field: 'location_id', type: 'string' },
        { key: 'sub_location_id', field: 'sub_location_id', type: 'string' },
      ],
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
          business_unit_id: true,
          location_id: true,
          sub_location_id: true,
          is_active: true,
          created_at: true,
          updated_at: true,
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
      data: timeSlotRanges.map((range: any) => ({
        ...range,
        business_unit: range.business_unit?.name || null,
        location: range.location?.name || null,
        sub_location: range.sub_location?.name || null,
      })),
    };

    return { timeSlotRanges: dataToSend, total };
  }

  async getTimeSlotRangeById(id: string) {
    let timeSlotRange = {};
    if (id !== 'new') {
      const timeSlotRangeData = await prisma.time_slot_range.findFirst({
        where: { id: Number(id), is_deleted: false },
        include: {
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
      });

      if (!timeSlotRangeData) {
        throw new Error('Time slot range not found');
      }

      // Convert DateTime to time string (HH:MM format)
      const formatTimeToString = (dateTime: Date | null): string | null => {
        if (!dateTime) return null;
        const hours = dateTime.getHours().toString().padStart(2, '0');
        const minutes = dateTime.getMinutes().toString().padStart(2, '0');
        return `${hours}:${minutes}`;
      };

      timeSlotRange = {
        ...timeSlotRangeData,
        start_time: formatTimeToString(timeSlotRangeData.start_time),
        end_time: formatTimeToString(timeSlotRangeData.end_time),
      };
    }

    // const dataToSend = {
    //   pageHeader: {
    //     title: 'Time Slot Range',
    //     key: 'time_slot_range',
    //   },
    //   formLayout: {
    //     type: 'grid',
    //     columns: 2,
    //   },
    //   formFields: [
    //     {
    //       key: 'name',
    //       label: 'Name',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'Morning Slot',
    //     },
    //     {
    //       key: 'start_time',
    //       label: 'Start Time',
    //       type: 'text',
    //       required: true,
    //       placeholder: '09:00',
    //     },
    //     {
    //       key: 'end_time',
    //       label: 'End Time',
    //       type: 'text',
    //       required: true,
    //       placeholder: '12:00',
    //     },
    //     {
    //       key: 'business_unit_id',
    //       label: 'Business Unit',
    //       type: 'select',
    //       required: false,
    //       placeholder: 'Select Business Unit',
    //     },
    //     {
    //       key: 'location_id',
    //       label: 'Location',
    //       type: 'select',
    //       required: false,
    //       placeholder: 'Select Location',
    //     },
    //     {
    //       key: 'sub_location_id',
    //       label: 'Sub Location',
    //       type: 'select',
    //       required: false,
    //       placeholder: 'Select Sub Location',
    //     },
    //     {
    //       key: 'is_active',
    //       label: 'Status',
    //       type: 'switch',
    //       required: true,
    //     },
    //   ],
    //   values: timeSlotRange,
    // };

    return timeSlotRange;
  }

  async createTimeSlotRange(payload: TimeSlotRangePayload) {
    const {
      name,
      start_time,
      end_time,
      business_unit_id,
      location_id,
      sub_location_id,
      is_active = true,
    } = payload;

    // Validate hierarchy: if sub_location_id is provided, location_id must be provided
    if (sub_location_id && !location_id) {
      throw new Error('Sub location requires a location');
    }

    // Validate hierarchy: if location_id is provided, business_unit_id must be provided
    if (location_id && !business_unit_id) {
      throw new Error('Location requires a business unit');
    }

    // Verify business_unit exists if provided
    if (business_unit_id) {
      const businessUnit = await prisma.business_unit.findFirst({
        where: {
          id: business_unit_id,
          is_deleted: false,
        },
      });

      if (!businessUnit) {
        throw new Error('Business unit not found');
      }
    }

    // Verify location exists if provided
    if (location_id) {
      const location = await prisma.location.findFirst({
        where: {
          id: location_id,
          is_deleted: false,
          business_unit_id: business_unit_id!,
        },
      });

      if (!location) {
        throw new Error('Location not found');
      }
    }

    // Verify sub_location exists if provided
    if (sub_location_id) {
      const subLocation = await prisma.sub_location.findFirst({
        where: {
          id: sub_location_id,
          is_deleted: false,
          location_id: location_id!,
        },
      });

      if (!subLocation) {
        throw new Error('Sub location not found');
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

    // Check for duplicate name within the same scope
    const duplicateName = await prisma.time_slot_range.findFirst({
      where: {
        name,
        business_unit_id: business_unit_id ?? null,
        location_id: location_id ?? null,
        sub_location_id: sub_location_id ?? null,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error(
        'Time slot range name already exists for this business unit, location, and sub location combination',
      );
    }

    const timeSlotRange = await prisma.time_slot_range.create({
      data: {
        name,
        start_time: startDateTime,
        end_time: endDateTime,
        business_unit_id: business_unit_id ?? null,
        location_id: location_id ?? null,
        sub_location_id: sub_location_id ?? null,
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

    const {
      name,
      start_time,
      end_time,
      business_unit_id,
      location_id,
      sub_location_id,
      is_active,
    } = payload;

    // Determine final values (use existing if not provided in payload)
    const finalBusinessUnitId =
      business_unit_id !== undefined ? business_unit_id : existingTimeSlotRange.business_unit_id;
    const finalLocationId =
      location_id !== undefined ? location_id : existingTimeSlotRange.location_id;
    const finalSubLocationId =
      sub_location_id !== undefined ? sub_location_id : existingTimeSlotRange.sub_location_id;

    // Validate hierarchy: if sub_location_id is provided, location_id must be provided
    if (finalSubLocationId && !finalLocationId) {
      throw new Error('Sub location requires a location');
    }

    // Validate hierarchy: if location_id is provided, business_unit_id must be provided
    if (finalLocationId && !finalBusinessUnitId) {
      throw new Error('Location requires a business unit');
    }

    // Verify business_unit exists if provided
    if (finalBusinessUnitId) {
      const businessUnit = await prisma.business_unit.findFirst({
        where: {
          id: finalBusinessUnitId,
          is_deleted: false,
        },
      });

      if (!businessUnit) {
        throw new Error('Business unit not found');
      }
    }

    // Verify location exists if provided
    if (finalLocationId) {
      const location = await prisma.location.findFirst({
        where: {
          id: finalLocationId,
          is_deleted: false,
          business_unit_id: finalBusinessUnitId!,
        },
      });

      if (!location) {
        throw new Error('Location not found');
      }
    }

    // Verify sub_location exists if provided
    if (finalSubLocationId) {
      const subLocation = await prisma.sub_location.findFirst({
        where: {
          id: finalSubLocationId,
          is_deleted: false,
          location_id: finalLocationId!,
        },
      });

      if (!subLocation) {
        throw new Error('Sub location not found');
      }
    }

    // Check for duplicate name within the same scope if name is being changed
    if (name !== undefined && name !== existingTimeSlotRange.name) {
      const duplicateName = await prisma.time_slot_range.findFirst({
        where: {
          id: { not: id },
          name,
          business_unit_id: finalBusinessUnitId ?? null,
          location_id: finalLocationId ?? null,
          sub_location_id: finalSubLocationId ?? null,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error(
          'Time slot range name already exists for this business unit, location, and sub location combination',
        );
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }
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
    if (business_unit_id !== undefined) {
      updateData.business_unit_id = business_unit_id ?? null;
    }
    if (location_id !== undefined) {
      updateData.location_id = location_id ?? null;
    }
    if (sub_location_id !== undefined) {
      updateData.sub_location_id = sub_location_id ?? null;
    }
    if (is_active !== undefined) {
      updateData.is_active = is_active;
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

