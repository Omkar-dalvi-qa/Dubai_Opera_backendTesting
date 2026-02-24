import { prisma } from '../../../config/prisma';
import { CreateSubLocationPayload, UpdateSubLocationPayload } from './sub-location.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isLocationUser, isSubLocationUser } from '@/utils/commonFunctions';
import { updateScheduleCapacityRecords } from '@/utils/capacity.service';

export class SubLocationService {
  async getAllSubLocations(query: any, user: AuthenticatedRequest['user']) { 
    const { skip, take } = getPaginationOptions(query, 10);

    const { organization, location, business_unit, sub_location } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    const location_id = query.location_id ?? null;
    // if (location_id && !location.includes(location_id)) {
    //   throw new Error('Location not found');
    // }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'location_id', field: 'location_id', type: 'number' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.sub_location,
    });

    if (query.is_all === true || query.is_all === 'true') {
      queryWhere.AND.push({ is_active: true });
    }

    const where = {
      ...queryWhere,
      ...(isBusinessUnitUser(user.data_scope)
        ? {
            location: {
              business_unit_id: { in: business_unit },
            },
          }
        : {}),
      ...(isLocationUser(user.data_scope)
        ? { location_id: location_id ? location_id : { in: location } }
        : {}),
      ...(isSubLocationUser(user.data_scope) ? { id: { in: sub_location } } : {}),
    };

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          name: true,
        }
      : undefined;

    const [subLocations, total] = await Promise.all([
      prisma.sub_location.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.sub_location.count({ where }),
    ]);

    const locationOptions = await prisma.location.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        ...(isLocationUser(user.data_scope) ? { id: { in: location } } : {}),
        ...(isBusinessUnitUser(user.data_scope) ? { business_unit_id: { in: business_unit } } : {}),
        ...(isSubLocationUser(user.data_scope) ? { id: { in: [] } } : {}),
      },
      select: {
        id: true,
        name: true,
      },
    });

    const dataToSend = {
      pageHeader: {
        title: 'Sub Locations',
        key: 'sub_locations',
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
          ...(locationOptions.length > 0
            ? [
                {
                  key: 'location_id',
                  label: 'Location',
                  type: 'select',
                  options:
                    locationOptions.map(loc => ({
                      label: loc.name,
                      value: loc.id,
                    })) ?? [],
                },
              ]
            : []),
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
      data: subLocations,
    };

    return { subLocations: dataToSend, total };
  }

  async getSubLocationById(id: number) {
    const subLocationData = await prisma.sub_location.findFirst({
      where: { id, is_deleted: false },
      include: {
        venueCapacities: {
          where: {
            is_deleted: false,
            venue_type: 'SUB_LOCATION',
          },
          select: {
            id: true,
            ticket_class_id: true,
            fixed_capacity: true,
            is_active: true,
            sort_order: true,
          },
        },
      },
    });

    if (!subLocationData) {
      throw new Error('Sub location not found');
    }

    const { venueCapacities, ...subLocationDataWithoutRelations } = subLocationData;

    const subLocation = {
      ...subLocationDataWithoutRelations,
      classes: venueCapacities
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        .map(vc => ({
          ticket_class_id: vc.ticket_class_id,
          sort_order: vc.sort_order,
          fixed_capacity: vc.fixed_capacity,
          is_active: vc.is_active,
        })),
    };

    // const locationOptions = await prisma.location.findMany({
    //   where: {
    //     is_deleted: false,
    //     is_active: true,
    //     ...(isLocationUser(user.data_scope) ? { id: { in: location } } : {}),
    //     ...(isBusinessUnitUser(user.data_scope) ? { business_unit_id: { in: business_unit } } : {}),
    //     ...(isSubLocationUser(user.data_scope) ? { id: { in: [] } } : {}),
    //   },
    //   select: {
    //     id: true,
    //     name: true,
    //   },
    // });

    // const dataToSend = {
    //   pageHeader: {
    //     title: 'Sub Location',
    //     key: 'sub_location',
    //   },
    //   formLayout: {
    //     type: 'grid',
    //     columns: 2,
    //   },
    //   formFields: [
    //     {
    //       key: 'location_id',
    //       label: 'Location',
    //       type: 'select',
    //       required: true,
    //       placeholder: 'Select location',
    //       options:
    //         locationOptions.map(loc => ({
    //           label: loc.name,
    //           value: loc.id,
    //         })) ?? [],
    //     },
    //     {
    //       key: 'name',
    //       label: 'Name',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'Building A',
    //     },
    //     {
    //       key: 'is_active',
    //       label: 'Status',
    //       type: 'switch',
    //       required: true,
    //     },
    //   ],
    //   values: subLocation,
    // };

    return subLocation;
  }

  async createSubLocation(payload: CreateSubLocationPayload) {
    const {
      location_id,
      name,
      is_active,
      code,
      description,
      registration_number,
      phone_primary,
      phone_country_code,
      email_primary,
      capacity_type,
      cumulative_capacity,
      classes,
    } = payload;

    const location = await prisma.location.findFirst({
      where: {
        id: location_id,
        is_deleted: false,
      },
      include: {
        business_unit: {
          select: {
            organization_id: true,
          },
        },
      },
    });

    if (!location) {
      throw new Error('Location not found');
    }

    const existingSubLocation = await prisma.sub_location.findFirst({
      where: {
        location_id,
        name,
        is_deleted: false,
      },
    });

    if (existingSubLocation) {
      throw new Error('Sub location already exists');
    }

    // Validate capacity fields
    if (capacity_type === undefined || cumulative_capacity === undefined) {
      throw new Error('Capacity Type and Cumulative Capacity are required');
    }

    if (cumulative_capacity < 0) {
      throw new Error('Cumulative Capacity must be a non-negative number');
    }

    // Validate ticket classes if provided
    if (classes && classes.length > 0) {
      const ticketClassIds = classes.map((c: { ticket_class_id: number }) => c.ticket_class_id);
      const ticketClasses = await prisma.ticket_class.findMany({
        where: {
          id: { in: ticketClassIds },
          organization_id: location.business_unit.organization_id,
          is_deleted: false,
        },
        select: {
          id: true,
        },
      });

      for (const classItem of classes as Array<{
        ticket_class_id: number;
        fixed_capacity?: number;
        is_active: boolean;
      }>) {
        if (!ticketClasses.some(tc => tc.id === classItem.ticket_class_id)) {
          throw new Error(`Invalid Ticket Class_id ${classItem.ticket_class_id} provided`);
        }

        if (capacity_type === 'FIXED' && classItem.fixed_capacity === undefined) {
          throw new Error(
            `Fixed Capacity is required for Ticket Class Id ${classItem.ticket_class_id} when capacity_type is FIXED`,
          );
        }

        if (
          classItem.fixed_capacity !== undefined &&
          (classItem.fixed_capacity < 0 || classItem.fixed_capacity > cumulative_capacity)
        ) {
          throw new Error(
            `Fixed Capacity for Ticket Class Id ${classItem.ticket_class_id} must be between 0 and Cumulative Capacity`,
          );
        }
      }
    }

    const createData: any = {
      location_id,
      name,
      code: code ?? null,
      description: description ?? null,
      registration_number: registration_number ?? null,
      phone_primary: phone_primary ?? null,
      phone_country_code: phone_country_code ?? null,
      email_primary: email_primary ?? null,
      is_active: is_active ?? true,
      is_deleted: false,
      capacity_type: capacity_type,
      cumulative_capacity: cumulative_capacity,
    };

    const newSubLocation = await prisma.sub_location.create({
      data: createData,
      select: undefined,
    });

    // Create venue capacities if classes are provided
    if (classes && classes.length > 0) {
      await prisma.venue_capacity.createMany({
        data: classes.map((classItem, index) => ({
          venue_type: 'SUB_LOCATION',
          sub_location_id: newSubLocation.id,
          ticket_class_id: classItem.ticket_class_id,
          // Normalize sort_order from array index (1-based)
          sort_order: index + 1,
          fixed_capacity: classItem.fixed_capacity ?? null,
          is_active: classItem.is_active ?? true,
          is_deleted: false,
        })),
      });
    }

    return newSubLocation;
  }

  async updateSubLocation(id: number, payload: UpdateSubLocationPayload) {
    const {
      location_id,
      name,
      is_active,
      code,
      description,
      registration_number,
      phone_primary,
      phone_country_code,
      email_primary,
      capacity_type,
      cumulative_capacity,
      classes,
    } = payload;

    const existingSubLocation = await prisma.sub_location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingSubLocation) {
      throw new Error('Sub location not found');
    }

    const nextLocationId = location_id ?? existingSubLocation.location_id;

    const location = await prisma.location.findFirst({
      where: {
        id: nextLocationId,
        is_deleted: false,
      },
      include: {
        business_unit: {
          select: {
            organization_id: true,
          },
        },
      },
    });

    if (!location) {
      throw new Error('Location not found');
    }

    // Validate capacity fields if provided
    const finalCapacityType = capacity_type ?? existingSubLocation.capacity_type;
    const finalCumulativeCapacity =
      cumulative_capacity !== undefined
        ? cumulative_capacity
        : existingSubLocation.cumulative_capacity;

    if (cumulative_capacity !== undefined && cumulative_capacity < 0) {
      throw new Error('Cumulative Capacity must be a non-negative number');
    }

    // Validate ticket classes if provided
    if (classes && classes.length > 0) {
      const ticketClassIds = classes
        .map((c: { ticket_class_id?: number }) => c.ticket_class_id)
        .filter((id: number | undefined): id is number => id !== undefined);
      const ticketClasses = await prisma.ticket_class.findMany({
        where: {
          id: { in: ticketClassIds },
          organization_id: location.business_unit.organization_id,
          is_deleted: false,
        },
        select: {
          id: true,
        },
      });

      for (const classItem of classes) {
        if (
          classItem.ticket_class_id &&
          !ticketClasses.some(tc => tc.id === classItem.ticket_class_id)
        ) {
          throw new Error(`Invalid Ticket Class Id ${classItem.ticket_class_id} provided`);
        }

        if (
          finalCapacityType === 'FIXED' &&
          classItem.ticket_class_id &&
          classItem.fixed_capacity === undefined
        ) {
          throw new Error(
            `Fixed Capacity is required for Ticket Class Id ${classItem.ticket_class_id} when Capacity Type is FIXED`,
          );
        }

        if (
          classItem.fixed_capacity !== undefined &&
          (classItem.fixed_capacity < 0 || classItem.fixed_capacity > finalCumulativeCapacity)
        ) {
          throw new Error(
            `Fixed Capacity for Ticket Class Id ${classItem.ticket_class_id} must be between 0 and Cumulative Capacity`,
          );
        }
      }
    }

    if (name && name !== existingSubLocation.name) {
      const duplicateName = await prisma.sub_location.findFirst({
        where: {
          id: { not: id },
          location_id: nextLocationId,
          name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Sub location with the same name already exists for this location');
      }
    }

    const updateData: any = {};

    if (location_id !== undefined) {
      updateData.location_id = location_id;
    }

    if (name !== undefined) {
      updateData.name = name;
    }

    if (code !== undefined) {
      updateData.code = code;
    }

    if (description !== undefined) {
      updateData.description = description;
    }

    if (registration_number !== undefined) {
      updateData.registration_number = registration_number;
    }

    if (phone_primary !== undefined) {
      updateData.phone_primary = phone_primary;
    }

    if (phone_country_code !== undefined) {
      updateData.phone_country_code = phone_country_code;
    }

    if (email_primary !== undefined) {
      updateData.email_primary = email_primary;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    if (capacity_type !== undefined) {
      updateData.capacity_type = capacity_type;
    }

    if (cumulative_capacity !== undefined) {
      updateData.cumulative_capacity = cumulative_capacity;
    }

    const updatedSubLocation = await prisma.sub_location.update({
      where: { id },
      data: updateData,
    });

    // Handle venue capacities (classes)
    if (classes !== undefined) {
      // Get all existing venue capacities for this sub location (including deleted ones)
      const existingVenueCapacities = await prisma.venue_capacity.findMany({
        where: {
          sub_location_id: id,
          venue_type: 'SUB_LOCATION',
        },
      });

      const newTicketClassIds = classes
        .map((c: { ticket_class_id?: number }) => c.ticket_class_id)
        .filter((id: number | undefined): id is number => id !== undefined);

      // Update or create venue capacities for classes in the payload
      if (classes.length > 0) {
        for (const [index, classItem] of classes.entries()) {
          if (classItem.ticket_class_id) {
            const existing = existingVenueCapacities.find(
              vc => vc.ticket_class_id === classItem.ticket_class_id,
            );

            if (existing) {
              // Update existing record (restore if deleted)
              await prisma.venue_capacity.update({
                where: { id: existing.id },
                data: {
                  // Normalize sort_order from array index (1-based)
                  sort_order: index + 1,
                  fixed_capacity: classItem.fixed_capacity ?? null,
                  is_active: classItem.is_active ?? true,
                  is_deleted: false,
                },
              });
            } else {
              // Create new record
              await prisma.venue_capacity.create({
                data: {
                  venue_type: 'SUB_LOCATION',
                  sub_location_id: id,
                  ticket_class_id: classItem.ticket_class_id,
                  sort_order: index + 1,
                  fixed_capacity: classItem.fixed_capacity ?? null,
                  is_active: classItem.is_active ?? true,
                  is_deleted: false,
                },
              });
            }
          }
        }
      }

      // Soft delete venue capacities that are not in the new classes list
      const toDelete = existingVenueCapacities.filter(
        vc => !newTicketClassIds.includes(vc.ticket_class_id),
      );

      if (toDelete.length > 0) {
        await prisma.venue_capacity.updateMany({
          where: {
            id: { in: toDelete.map(vc => vc.id) },
          },
          data: {
            is_deleted: true,
            is_active: false,
          },
        });
      }
    }

    // Update schedule capacity records if capacity was changed
    if (
      capacity_type !== undefined ||
      cumulative_capacity !== undefined ||
      classes !== undefined
    ) {
      try {
        await updateScheduleCapacityRecords({ subLocationId: id });
      } catch (error) {
        console.error('Error updating schedule capacity records:', error);
        // Don't throw - log error but don't fail the update
      }
    }

    const { is_deleted, ...subLocationResponse } = updatedSubLocation;

    return subLocationResponse;
  }

  async deleteSubLocation(id: number) {
    const existingSubLocation = await prisma.sub_location.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingSubLocation) {
      throw new Error('Sub location not found');
    }

    const deletedSubLocation = await prisma.sub_location.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...subLocationResponse } = deletedSubLocation;

    return subLocationResponse;
  }

  async deleteSubLocationBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.sub_location.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      select: { id: true },
    });

    const existingIds = existing.map((s) => s.id);
    let count = 0;

    for (const row of existing) {
      await prisma.sub_location.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}
