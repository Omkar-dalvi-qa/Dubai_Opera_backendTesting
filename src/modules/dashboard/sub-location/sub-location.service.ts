import { prisma } from '../../../config/prisma';
import {
  GetAllSubLocationsParams,
  SubLocationPayload,
  UpdateSubLocationPayload,
} from './sub-location.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class SubLocationService {
  async getAllSubLocations(params: GetAllSubLocationsParams, user: AuthenticatedRequest['user']) {
    const { page, limit, search, sort, is_all, is_limited, location_id } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { organization, location } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    if (location_id && !location.includes(location_id)) {
      throw new Error('Location not found');
    }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'location_id', field: 'location_id', type: 'string' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.sub_location,
    });

    const where = {
      ...queryWhere,
      is_deleted: false,
      ...(location?.length > 0
        ? { location_id: location_id ? location_id : { in: location } }
        : {}),
    };

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
        }
      : {
          id: true,
          name: true,
          is_active: true,
          location_id: true,
          created_at: true,
          updated_at: true,
        };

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

  async getSubLocationById(id: string) {
    let subLocation = {};
    if (id !== 'new') {
      const subLocationData = await prisma.sub_location.findFirst({
        where: { id, is_deleted: false },
      });

      if (!subLocationData) {
        throw new Error('Sub location not found');
      }

      subLocation = {
        ...subLocationData,
      };
    }

    const dataToSend = {
      pageHeader: {
        title: 'Sub Location',
        key: 'sub_location',
      },
      formFields: [
        {
          key: 'location_id',
          label: 'Location',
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
          key: 'is_active',
          label: 'Status',
          type: 'switch',
          required: true,
        },
      ],
      values: subLocation,
    };

    return dataToSend;
  }

  async createSubLocation(payload: SubLocationPayload) {
    const { location_id, name, is_active = true } = payload;

    const location = await prisma.location.findFirst({
      where: {
        id: location_id,
        is_deleted: false,
      },
    });

    if (!location) {
      throw new Error('Location not found');
    }

    const duplicateName = await prisma.sub_location.findFirst({
      where: {
        location_id,
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Sub location name already exists for this location');
    }

    const subLocation = await prisma.sub_location.create({
      data: {
        location_id,
        name,
        is_active: is_active,
        is_deleted: false,
      },
    });

    return subLocation;
  }

  async updateSubLocation(id: string, payload: UpdateSubLocationPayload) {
    const { location_id, name, is_active } = payload;

    if (!location_id) {
      throw new Error('Location ID is required');
    }
    const existingSubLocation = await prisma.sub_location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingSubLocation) {
      throw new Error('Sub location not found');
    }

    const nextLocationId = payload.location_id ?? existingSubLocation.location_id;
    const nextName = payload.name ?? existingSubLocation.name;

    const location = await prisma.location.findFirst({
      where: {
        id: nextLocationId,
        is_deleted: false,
      },
    });

    if (!location) {
      throw new Error('Location not found');
    }

    const duplicateName = await prisma.sub_location.findFirst({
      where: {
        id: { not: id },
        location_id: nextLocationId,
        name: nextName,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Sub location name already exists for this location');
    }

    const updatedSubLocation = await prisma.sub_location.update({
      where: { id },
      data: {
        location_id,
        name: name ?? existingSubLocation.name,
        is_active: is_active ?? existingSubLocation.is_active,
      },
    });

    return updatedSubLocation;
  }

  async deleteSubLocation(id: string) {
    const existingSubLocation = await prisma.sub_location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingSubLocation) {
      throw new Error('Sub location not found');
    }

    const deletedSubLocation = await prisma.sub_location.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedSubLocation;
  }
}
