import { prisma } from '../../../config/prisma';
import { CreateSubLocationPayload, UpdateSubLocationPayload } from './sub-location.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isLocationUser, isSubLocationUser } from '@/utils/commonFunctions';

export class SubLocationService {
  async getAllSubLocations(query: any, user: AuthenticatedRequest['user']) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { organization, location, business_unit } = user.data_scope;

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
        { key: 'location_id', field: 'location_id', type: 'string' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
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
      ...(isBusinessUnitUser(user.data_scope)
        ? { location_id: location_id ? location_id : { in: location } }
        : {}),
      ...(isLocationUser(user.data_scope)
        ? { location_id: location_id ? location_id : { in: location } }
        : {}),
      ...(isSubLocationUser(user.data_scope) ? { id: { in: [] } } : {}),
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

  async getSubLocationById(id: string) {
    let subLocation = {};
    // const { location, business_unit } = user.data_scope;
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
      email_primary,
    } = payload;

    const location = await prisma.location.findFirst({
      where: {
        id: location_id,
        is_deleted: false,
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

    const createData: any = {
      location_id,
      name,
      code: code ?? null,
      description: description ?? null,
      registration_number: registration_number ?? null,
      phone_primary: phone_primary ?? null,
      email_primary: email_primary ?? null,
      is_active: is_active ?? true,
      is_deleted: false,
    };

    const newSubLocation = await prisma.sub_location.create({
      data: createData,
      select: undefined,
    });

    return newSubLocation;
  }

  async updateSubLocation(id: string, payload: UpdateSubLocationPayload) {
    const {
      location_id,
      name,
      is_active,
      code,
      description,
      registration_number,
      phone_primary,
      email_primary,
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
    });

    if (!location) {
      throw new Error('Location not found');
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

    if (email_primary !== undefined) {
      updateData.email_primary = email_primary;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    const updatedSubLocation = await prisma.sub_location.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, ...subLocationResponse } = updatedSubLocation;

    return subLocationResponse;
  }

  async deleteSubLocation(id: string) {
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
}
