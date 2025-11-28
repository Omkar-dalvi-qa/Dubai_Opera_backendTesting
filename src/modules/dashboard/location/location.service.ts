import { Prisma } from '@prisma/client';

import { prisma } from '../../../config/prisma';
import { CreateLocationPayload, UpdateLocationPayload } from './location.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  isBusinessUnitUser,
  isLocationUser,
  isSubLocationUser,
} from '@/utils/commonFunctions';

function toDecimal(value: string | number | null | undefined) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return new Prisma.Decimal(typeof value === 'string' ? value : value.toString());
}

export class LocationService {
  async getAllLocations(query: any, user: AuthenticatedRequest['user']) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    const business_unit_id = query.business_unit_id ?? null;
    // if (business_unit_id && !business_unit.includes(business_unit_id)) {
    //   throw new Error('Business unit not found');
    // }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'code' }, { field: 'city' }, { field: 'country' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'string' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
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
      ...(isBusinessUnitUser(user.data_scope) ? { business_unit_id: business_unit_id ? business_unit_id : { in: business_unit } } : {}),
      ...(isLocationUser(user.data_scope) ? { id: { in: [] } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { id: { in: [] } } : {}),
    };

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
        id: true,
        name: true,
      }
      : undefined;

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
    let locationData = {};
    // const {  business_unit } = user.data_scope;
    if (id !== 'new') {
      const existingLocation = await prisma.location.findFirst({
        where: { id, is_deleted: false },
      });

      if (!existingLocation) {
        throw new Error('Location not found');
      }

      locationData = {
        ...existingLocation,
      };
    }

    // const businessUnitOptions = await prisma.business_unit.findMany({
    //   where: {
    //     is_deleted: false,
    //     is_active: true,
    //     ...(isBusinessUnitUser(user.data_scope) ? { id: { in: business_unit } } : {}),
    //     ...(isLocationUser(user.data_scope) ? { id: { in: [] } } : {}),
    //     ...(isSubLocationUser(user.data_scope) ? { id: { in: [] } } : {}),
    //   },
    //   select: {
    //     id: true,
    //     name: true,
    //   },
    // });

    // const dataToSend = {
    //   pageHeader: {
    //     title: 'Location',
    //     key: 'location',
    //   },
    //   formLayout: {
    //     type: 'grid',
    //     columns: 2,
    //   },
    //   formFields: [
    //     {
    //       key: 'business_unit_id',
    //       label: 'Business Unit',
    //       type: 'select',
    //       required: true,
    //       placeholder: 'Select business unit',
    //       options:
    //         businessUnitOptions.map(bu => ({
    //           label: bu.name,
    //           value: bu.id,
    //         })) ?? [],
    //     },
    //     {
    //       key: 'name',
    //       label: 'Name',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'Downtown Office',
    //     },
    //     {
    //       key: 'code',
    //       label: 'Code',
    //       type: 'text',
    //       required: false,
    //       placeholder: 'DT',
    //     },
    //     {
    //       key: 'city',
    //       label: 'City',
    //       type: 'text',
    //       required: false,
    //       placeholder: 'New York',
    //     },
    //     {
    //       key: 'country',
    //       label: 'Country',
    //       type: 'text',
    //       required: false,
    //       placeholder: 'United States',
    //     },
    //     {
    //       key: 'timezone',
    //       label: 'Timezone',
    //       type: 'text',
    //       required: false,
    //       placeholder: 'America/New_York',
    //     },
    //     {
    //       key: 'latitude',
    //       label: 'Latitude',
    //       type: 'text',
    //       required: false,
    //       placeholder: '40.7128',
    //     },
    //     {
    //       key: 'longitude',
    //       label: 'Longitude',
    //       type: 'text',
    //       required: false,
    //       placeholder: '-74.0060',
    //     },
    //     {
    //       key: 'is_active',
    //       label: 'Status',
    //       type: 'switch',
    //       required: true,
    //     },
    //   ],
    //   values: locationData,
    // };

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
    };

    const newLocation = await prisma.location.create({
      data: createData,
      select: undefined,
    });

    return newLocation;
  }

  async updateLocation(id: string, payload: UpdateLocationPayload) {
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
    } = payload;

    console.log("payload", business_unit_id);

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

    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    if (name && name !== existingLocation.name) {
      const duplicateName = await prisma.location.findFirst({
        where: {
          id: { not: id },
          business_unit_id: business_unit_id,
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
          business_unit_id: business_unit_id,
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

    const updatedLocation = await prisma.location.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, ...locationResponse } = updatedLocation;

    return locationResponse;
  }

  async deleteLocation(id: string) {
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
}
