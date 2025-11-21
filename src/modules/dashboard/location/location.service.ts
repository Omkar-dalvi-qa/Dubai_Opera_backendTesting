import { Prisma } from '@prisma/client';

import { prisma } from '../../../config/prisma';
import { GetAllLocationsParams, LocationPayload, UpdateLocationPayload } from './location.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

function toDecimal(value: string | number | null | undefined) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return new Prisma.Decimal(typeof value === 'string' ? value : value.toString());
}

export class LocationService {
  async getAllLocations(params: GetAllLocationsParams, user: AuthenticatedRequest['user']) {
    const { page, limit, search, sort, is_all, is_limited, business_unit_id } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    if (business_unit_id && !business_unit.includes(business_unit_id)) {
      throw new Error('Business unit not found');
    }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }, { field: 'code' }, { field: 'city' }, { field: 'country' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'string' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.location,
    });

    const where = {
      ...queryWhere,
      is_deleted: false,
      ...(business_unit.length > 0 && {
        business_unit_id: business_unit_id ? business_unit_id : { in: business_unit },
      }),
    };

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
        }
      : {
          id: true,
          name: true,
          code: true,
          city: true,
          country: true,
          timezone: true,
          latitude: true,
          longitude: true,
          is_active: true,
          business_unit_id: true,
          created_at: true,
          updated_at: true,
        };

    const [locations, total] = await Promise.all([
      prisma.location.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.location.count({ where }),
    ]);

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
      data: locations,
    };

    return { locations: dataToSend, total };
  }

  async getLocationById(id: string) {
    let location = {};
    if (id !== 'new') {
      const locationData = await prisma.location.findFirst({
        where: { id, is_deleted: false },
      });

      if (!locationData) {
        throw new Error('Location not found');
      }

      location = {
        ...locationData,
      };
    }

    const dataToSend = {
      pageHeader: {
        title: 'Location',
        key: 'location',
      },
      formFields: [
        {
          key: 'business_unit_id',
          label: 'Business Unit',
          type: 'select',
          required: true,
        },
        {
          key: 'name',
          label: 'Name',
          type: 'text',
          required: true,
        },
        {
          key: 'code',
          label: 'Code',
          type: 'text',
          required: false,
        },
        {
          key: 'city',
          label: 'City',
          type: 'text',
          required: false,
        },
        {
          key: 'country',
          label: 'Country',
          type: 'text',
          required: false,
        },
        {
          key: 'timezone',
          label: 'Timezone',
          type: 'text',
          required: false,
        },
        {
          key: 'latitude',
          label: 'Latitude',
          type: 'text',
          required: false,
        },
        {
          key: 'longitude',
          label: 'Longitude',
          type: 'text',
          required: false,
        },
        {
          key: 'is_active',
          label: 'Status',
          type: 'switch',
          required: true,
        },
      ],
      values: location,
    };

    return dataToSend;
  }

  async createLocation(payload: LocationPayload) {
    const {
      business_unit_id,
      name,
      code,
      city,
      country,
      timezone,
      latitude,
      longitude,
      is_active = true,
    } = payload;

    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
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

    const duplicateName = await prisma.location.findFirst({
      where: {
        business_unit_id,
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Location name already exists for this business unit');
    }

    const location = await prisma.location.create({
      data: {
        business_unit_id,
        name,
        code: code ?? null,
        city: city ?? null,
        country: country ?? null,
        timezone: timezone ?? null,
        latitude: toDecimal(latitude),
        longitude: toDecimal(longitude),
        is_active: is_active,
        is_deleted: false,
      },
    });

    return location;
  }

  async updateLocation(id: string, payload: UpdateLocationPayload) {
    const existingLocation = await prisma.location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingLocation) {
      throw new Error('Location not found');
    }

    const nextBusinessUnitId = payload.business_unit_id ?? existingLocation.business_unit_id;
    const nextName = payload.name ?? existingLocation.name;
    const nextCode = payload.code ?? existingLocation.code ?? undefined;

    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: nextBusinessUnitId,
        is_deleted: false,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    if (nextCode) {
      const duplicateCode = await prisma.location.findFirst({
        where: {
          id: { not: id },
          business_unit_id: nextBusinessUnitId,
          code: nextCode,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Location code already exists for this business unit');
      }
    }

    const duplicateName = await prisma.location.findFirst({
      where: {
        id: { not: id },
        business_unit_id: nextBusinessUnitId,
        name: nextName,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Location name already exists for this business unit');
    }

    const updateData: Prisma.locationUpdateInput = {};

    if (payload.business_unit_id !== undefined) {
      // updateData.business_unit_id = payload.business_unit_id;
    }
    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code ?? null;
    }
    if (payload.city !== undefined) {
      updateData.city = payload.city ?? null;
    }
    if (payload.country !== undefined) {
      updateData.country = payload.country ?? null;
    }
    if (payload.timezone !== undefined) {
      updateData.timezone = payload.timezone ?? null;
    }
    if (payload.latitude !== undefined) {
      updateData.latitude = toDecimal(payload.latitude);
    }
    if (payload.longitude !== undefined) {
      updateData.longitude = toDecimal(payload.longitude);
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedLocation = await prisma.location.update({
      where: { id },
      data: updateData,
    });

    return updatedLocation;
  }

  async deleteLocation(id: string) {
    const existingLocation = await prisma.location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingLocation) {
      throw new Error('Location not found');
    }

    const deletedLocation = await prisma.location.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedLocation;
  }
}
