import { Prisma } from '@prisma/client';

import { prisma } from '../../../config/prisma';
import { CreateLocationPayload, UpdateLocationPayload } from './location.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isLocationUser, isSubLocationUser } from '@/utils/commonFunctions';
import { updateScheduleCapacityRecords } from '@/utils/capacity.service';

function toDecimal(value: string | number | null | undefined) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return new Prisma.Decimal(typeof value === 'string' ? value : value.toString());
}

export class LocationService {
  async getAllLocations(query: any, user: AuthenticatedRequest['user']) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { organization, business_unit ,location} = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    const business_unit_id = query.business_unit_id ?? null;
    // if (business_unit_id && !business_unit.includes(business_unit_id)) {
    //   throw new Error('Business unit not found');
    // }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'code' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.location,
    });

    if (query.is_all === true || query.is_all === 'true') {
      queryWhere.AND.push({ is_active: true });
    }

    const where = {
      ...queryWhere,
      is_deleted: false,
      ...(isBusinessUnitUser(user.data_scope)
        ? { business_unit_id: business_unit_id ? business_unit_id : { in: business_unit } }
        : {}),
      ...(isLocationUser(user.data_scope) ? { id: { in: location } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { id: { in: ['__NO_VALUE__'] } } : {}),
    };

    const isLimited = query.is_limited === 'true' || query.is_limited === true;

    const [locations, total] = await Promise.all([
      isLimited
        ? prisma.location.findMany({
            skip,
            take,
            where,
            orderBy,
            select: {
              id: true,
              name: true,
            },
          })
        : prisma.location.findMany({
            skip,
            take,
            where,
            orderBy,
            include: {
              city: {
                select: {
                  id: true,
                  name: true,
                },
              },
              country: {
                select: {
                  id: true,
                  name: true,
                },
              },
              business_unit: {
                select: {
                  id: true,
                  name: true,
                },
              },
              timezone: {
                select: {
                  id: true,
                  name: true,
                  abbreviation: true,
                },
              },
            },
          }),
      prisma.location.count({ where }),
    ]);

    const businessUnitOptions = await prisma.business_unit.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        ...(isBusinessUnitUser(user.data_scope) ? { id: { in: business_unit } } : {}),
        ...(isLocationUser(user.data_scope) ? { id: { in: [] } } : {}),
        ...(isSubLocationUser(user.data_scope) ? { id: { in: [] } } : {}),
      },
      select: {
        id: true,
        name: true,
      },
    });

    const dataToSend = {
      pageHeader: {
        title: 'Locations',
        key: 'locations',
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
          ...(businessUnitOptions.length > 0
            ? [
                {
                  key: 'business_unit_id',
                  label: 'Business Unit',
                  type: 'select',
                  options:
                    businessUnitOptions.map(bu => ({
                      label: bu.name,
                      value: bu.id,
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
          key: 'code',
          title: 'Code',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'city',
          title: 'City',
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
          key: 'country',
          title: 'Country',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'timezone',
          title: 'Timezone',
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
      data: isLimited
        ? locations
        : locations.map((loc: any) => ({
            ...loc,
            city: loc.city?.name || null,
            business_unit: loc.business_unit?.name || null,
            country: loc.country?.name || null,
            
            timezone: loc.timezone ? `${loc.timezone.name}${loc.timezone.abbreviation ? ` (${loc.timezone.abbreviation})` : ''}` : null,
          })),
    };

    return { locations: dataToSend, total };
  }

  async getLocationById(id: number) {
    const existingLocation = await prisma.location.findFirst({
      where: { id, is_deleted: false },
        include: {
          location_tax_types: {
            where: {
              is_deleted: false,
              is_active: true,
            },
          },
          venueCapacities: {
            where: {
              is_deleted: false,
              venue_type: 'LOCATION',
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

    if (!existingLocation) {
      throw new Error('Location not found');
    }
    console.log("exisitnglocation", existingLocation)

    const { location_tax_types, venueCapacities, ...locationDataWithoutRelations } =
      existingLocation;

    const locationData = {
      ...locationDataWithoutRelations,
      tax_type_id: location_tax_types.map((t: any) => t.tax_type_id),
      classes: venueCapacities
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        .map(vc => ({
          ticket_class_id: vc.ticket_class_id,
          sort_order: vc.sort_order,
          fixed_capacity: vc.fixed_capacity,
          is_active: vc.is_active,
        })),
    };

    return locationData;
  }

  async createLocation(payload: CreateLocationPayload) {
    const {
      business_unit_id,
      name,
      code,
      city_id,
      country_id,
      timezone_id,
      latitude,
      longitude,
      is_active,
      tax_type_id,
      registration_number,
      phone_primary,
      phone_country_code,
      email_primary,
      logo_url,
      description,
      address_line1,
      capacity_type,
      cumulative_capacity,
      classes,
    } = payload;

    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
      },
      select: {
        organization_id: true,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    const existingLocation = await prisma.location.findFirst({
      where: {
        business_unit_id,
        name,
        is_deleted: false,
      },
    });

    if (existingLocation) {
      throw new Error('Location already exists');
    }

    if (code) {
      const duplicateCode = await prisma.location.findFirst({
        where: {
          business_unit_id,
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Location code already exists for this business unit');
      }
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
      const ticketClassIds = classes.map(c => c.ticket_class_id);
      const ticketClasses = await prisma.ticket_class.findMany({
        where: {
          id: { in: ticketClassIds as number[] },
          organization_id: businessUnit.organization_id,
          is_deleted: false,
        },
        select: {
          id: true,
        },
      });

      for (const classItem of classes) {
        if (!ticketClasses.some(tc => tc.id === classItem.ticket_class_id)) {
          throw new Error(`Invalid ticket_class_id ${classItem.ticket_class_id} provided`);
        }

        if (capacity_type === 'FIXED' && classItem.fixed_capacity === undefined) {
          throw new Error(
            `Fixed Capacity is required for Ticket Class Id ${classItem.ticket_class_id} when Capacity type is FIXED`,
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
      business_unit_id,
      name,
      code: code ?? null,
      city_id: city_id ?? null,
      country_id: country_id ?? null,
      timezone_id: timezone_id ?? null,
      latitude: toDecimal(latitude),
      longitude: toDecimal(longitude),
      is_active: is_active ?? true,
      is_deleted: false,
      registration_number: registration_number ?? null,
      phone_primary: phone_primary ?? null,
      phone_country_code: phone_country_code ?? null,
      email_primary: email_primary ?? null,
      logo_url: logo_url ?? null,
      description: description ?? null,
      address_line1: address_line1 ?? null,
      capacity_type: capacity_type,
      cumulative_capacity: cumulative_capacity,
      location_tax_types: {
        create: tax_type_id?.map(t => ({
          tax_type_id: t,
          is_active: true,
          is_deleted: false,
        })),
      },
    };

    const newLocation = await prisma.location.create({
      data: createData,
      select: undefined,
    });

    // Create venue capacities if classes are provided
    if (classes && classes.length > 0) {
      await prisma.venue_capacity.createMany({
        data: classes.map((classItem, index) => ({
          venue_type: 'LOCATION',
          location_id: newLocation.id,
          ticket_class_id: classItem.ticket_class_id,
          // Normalize sort_order from array index (1-based)
          sort_order: index + 1,
          fixed_capacity: classItem.fixed_capacity ?? null,
          is_active: classItem.is_active ?? true,
          is_deleted: false,
        })),
      });
    }

    return newLocation;
  }

  async updateLocation(id: number, payload: UpdateLocationPayload) {
    const {
      business_unit_id,
      name,
      code,
      city_id,
      country_id,
      timezone_id,
      latitude,
      longitude,
      is_active,
      tax_type_id,
      registration_number,
      phone_primary,
      phone_country_code,
      email_primary,
      logo_url,
      description,
      address_line1,
      capacity_type,
      cumulative_capacity,
      classes,
    } = payload;

    console.log('payload', business_unit_id);

    const existingLocation = await prisma.location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingLocation) {
      throw new Error('Location not found');
    }

    // const nextBusinessUnitId = business_unit_id
    const nextCode = code ?? existingLocation.code ?? undefined;

    const finalBusinessUnitId = business_unit_id ?? existingLocation.business_unit_id;
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: finalBusinessUnitId,
        is_deleted: false,
      },
      select: {
        organization_id: true,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    // Validate capacity fields if provided
    const finalCapacityType = capacity_type ?? existingLocation.capacity_type;
    const finalCumulativeCapacity =
      cumulative_capacity !== undefined ? cumulative_capacity : existingLocation.cumulative_capacity;

    if (cumulative_capacity !== undefined && cumulative_capacity < 0) {
      throw new Error('Cumulative Capacity must be a non-negative number');
    }

    // Validate ticket classes if provided
    if (classes && classes.length > 0) {
      const ticketClassIds = classes
        .map(c => c.ticket_class_id)
        .filter((id): id is number => id !== undefined);
      const ticketClasses = await prisma.ticket_class.findMany({
        where: {
          id: { in: ticketClassIds },
          organization_id: businessUnit.organization_id,
          is_deleted: false,
        },
        select: {
          id: true,
        },
      });

      for (const classItem of classes) {
        if (classItem.ticket_class_id && !ticketClasses.some(tc => tc.id === classItem.ticket_class_id)) {
          throw new Error(`Invalid Ticket Class Id ${classItem.ticket_class_id} provided`);
        }

        if (
          finalCapacityType === 'FIXED' &&
          classItem.ticket_class_id &&
          classItem.fixed_capacity === undefined
        ) {
          throw new Error(
            `Fixed Capacity is required for Ticket Class Id ${classItem.ticket_class_id} when Capacity type is FIXED`,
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

    if (name && name !== existingLocation.name) {
      const duplicateName = await prisma.location.findFirst({
        where: {
          id: { not: id },
          business_unit_id: finalBusinessUnitId,
          name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Location with the same name already exists for this business unit');
      }
    }

    if (nextCode && nextCode !== existingLocation.code) {
      const duplicateCode = await prisma.location.findFirst({
        where: {
          id: { not: id },
          business_unit_id: finalBusinessUnitId,
          code: nextCode,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Location with the same code already exists for this business unit');
      }
    }

    const updateData: any = {};

    if (business_unit_id !== undefined) {
      updateData.business_unit_id = business_unit_id;
    }

    if (name !== undefined) {
      updateData.name = name;
    }

    if (code !== undefined) {
      updateData.code = code ?? null;
    }

    if (city_id !== undefined) {
      updateData.city_id = city_id ?? null;
    }

    if (country_id !== undefined) {
      updateData.country_id = country_id ?? null;
    }

    if (timezone_id !== undefined) {
      updateData.timezone_id = timezone_id ?? null;
    }

    if (latitude !== undefined) {
      updateData.latitude = toDecimal(latitude);
    }

    if (longitude !== undefined) {
      updateData.longitude = toDecimal(longitude);
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    if (registration_number !== undefined) {
      updateData.registration_number = registration_number ?? null;
    }

    if (phone_primary !== undefined) {
      updateData.phone_primary = phone_primary ?? null;
    }

    if (phone_country_code !== undefined) {
      updateData.phone_country_code = phone_country_code ?? null;
    }

    if (email_primary !== undefined) {
      updateData.email_primary = email_primary ?? null;
    }

    if (logo_url !== undefined) {
      updateData.logo_url = logo_url ?? null;
    }

    if (description !== undefined) {
      updateData.description = description ?? null;
    }

    if (address_line1 !== undefined) {
      updateData.address_line1 = address_line1 ?? null;
    }

    if (capacity_type !== undefined) {
      updateData.capacity_type = capacity_type;
    }

    if (cumulative_capacity !== undefined) {
      updateData.cumulative_capacity = cumulative_capacity;
    }

    console.log('updateData1', updateData);

    const updatedLocation = await prisma.location.update({
      where: { id },
      data: updateData,
    });

    await prisma.location_tax_type.deleteMany({
      where: {
        location_id: id,
      },
    });

    if (tax_type_id && tax_type_id.length > 0) {
      await prisma.location_tax_type.createMany({
        data: tax_type_id!.map((t: number) => ({
          location_id: id,
          tax_type_id: t,
          is_active: true,
          is_deleted: false,
        })),
      });
    }

    // Handle venue capacities (classes)
    if (classes !== undefined) {
      // Get all existing venue capacities for this location (including deleted ones)
      const existingVenueCapacities = await prisma.venue_capacity.findMany({
        where: {
          location_id: id,
          venue_type: 'LOCATION',
        },
      });

      const newTicketClassIds = classes
        .map(c => c.ticket_class_id)
        .filter((id): id is number => id !== undefined);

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
                  venue_type: 'LOCATION',
                  location_id: id,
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
        await updateScheduleCapacityRecords({ locationId: id });
      } catch (error) {
        console.error('Error updating schedule capacity records:', error);
        // Don't throw - log error but don't fail the update
      }
    }

    const { is_deleted, ...locationResponse } = updatedLocation;

    return locationResponse;
  }

  async deleteLocation(id: number) {
    const existingLocation = await prisma.location.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingLocation) {
      throw new Error('Location not found');
    }

    const deletedLocation = await prisma.location.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...locationResponse } = deletedLocation;

    return locationResponse;
  }

  async deleteLocationBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.location.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      select: { id: true },
    });

    const existingIds = existing.map((l) => l.id);
    let count = 0;

    for (const row of existing) {
      await prisma.location.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}
