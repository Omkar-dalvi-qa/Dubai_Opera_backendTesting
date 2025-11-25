import { prisma } from '../../../config/prisma';
import { CreateBusinessUnitPayload, UpdateBusinessUnitPayload } from './business-unit.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  isBusinessUnitUser,
  isLocationUser,
  isOrganizationUser,
  isSubLocationUser,
} from '@/utils/commonFunctions';

export class BusinessUnitService {
  async getAllBusinessUnits(query: any, user: AuthenticatedRequest['user']) {
    const { skip, take } = getPaginationOptions(query, 10);

    console.log('user=======>', JSON.stringify(user || { not: 'user' }, null, 2));

    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'name' },
        { field: 'code' },
        { field: 'city' },
        { field: 'country' },
        { field: 'phone_primary' },
      ],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'organization_id', field: 'organization_id', type: 'string' },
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
      modelWhereType: prisma.business_unit,
    });

    const where = {
      ...queryWhere,
      is_deleted: false,
      ...(isBusinessUnitUser(user.data_scope) ? { business_unit_id: { in: business_unit } } : {}),
      ...(isOrganizationUser(user.data_scope) ? { organization_id: organization } : {}),
      ...(isLocationUser(user.data_scope) ? { id: { in: ['__NO_VALUE__'] } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { id: { in: ['__NO_VALUE__'] } } : {}),
    };

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          name: true,
        }
      : undefined;

    const [businessUnits, total] = await Promise.all([
      prisma.business_unit.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.business_unit.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Business Units',
        key: 'business_units',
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
          key: 'description',
          title: 'Description',
          type: 'text',
          width: 200,
          sortable: false,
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
          key: 'phone_primary',
          title: 'Phone',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'is_franchise',
          title: 'Franchise',
          type: 'boolean',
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
      data: businessUnits,
    };

    return { businessUnits: dataToSend, total };
  }

  async getBusinessUnitById(id: string, organization_id: string) {
    let businessUnit = {};
    if (id !== 'new') {
      const businessUnitData = await prisma.business_unit.findFirst({
        where: { id, is_deleted: false },
        include: {
          business_unit_role_mapper: {
            where: {
              is_deleted: false,
              is_active: true,
            },
            select: {
              role: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      });

      if (!businessUnitData) {
        throw new Error('Business unit not found');
      }

      const { business_unit_role_mapper, ...businessUnitDataWithoutRoles } = businessUnitData;

      businessUnit = {
        ...businessUnitDataWithoutRoles,
        roles: business_unit_role_mapper.map(r => r.role.id),
      };
    }

    const roles = await prisma.roles.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        organization_id: organization_id,
      },
    });

    const dataToSend = {
      pageHeader: {
        title: 'Business Unit',
        key: 'business_unit',
      },
      formLayout: {
        type: 'grid',
        columns: 2,
      },
      formFields: [
        // {
        //   key: 'organization_id',
        //   label: 'Organization',
        //   type: 'select',
        //   required: true,
        // },
        {
          key: 'roles',
          label: 'Roles',
          type: 'multi-select',
          required: true,
          placeholder: 'Select roles',
          options: roles.map(r => ({
            label: r.name,
            value: r.id,
          })),
        },
        {
          key: 'name',
          label: 'Name',
          type: 'text',
          required: true,
          placeholder: 'North Region',
        },
        {
          key: 'code',
          label: 'Code',
          type: 'text',
          required: false,
          placeholder: 'NR',
        },
        {
          key: 'description',
          label: 'Description',
          type: 'textarea',
          required: false,
          placeholder: 'Business unit covering northern operations',
        },
        {
          key: 'address_line1',
          label: 'Address',
          type: 'text',
          required: false,
          placeholder: '123 Main Street',
        },
        {
          key: 'city',
          label: 'City',
          type: 'text',
          required: false,
          placeholder: 'New York',
        },
        {
          key: 'country',
          label: 'Country',
          type: 'text',
          required: false,
          placeholder: 'United States',
        },
        {
          key: 'timezone',
          label: 'Timezone',
          type: 'text',
          required: false,
          placeholder: 'America/New_York',
        },
        {
          key: 'phone_primary',
          label: 'Phone',
          type: 'text',
          required: false,
          placeholder: '+1234567890',
        },
        {
          key: 'is_franchise',
          label: 'Franchise',
          type: 'switch',
          required: false,
        },
        {
          key: 'is_active',
          label: 'Status',
          type: 'switch',
          required: true,
        },
      ],
      values: businessUnit,
    };

    return dataToSend;
  }

  async createBusinessUnit(payload: CreateBusinessUnitPayload, organization_id: string) {
    const {
      name,
      code,
      description,
      address_line1,
      city,
      country,
      timezone,
      phone_primary,
      is_franchise,
      is_active,
      roles,
    } = payload;

    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    if (roles.length === 0) {
      throw new Error('At least one role is required');
    }

    const roleData = await prisma.roles.findMany({
      where: {
        id: { in: roles },
        is_deleted: false,
        organization_id: organization_id,
      },
      select: {
        id: true,
      },
    });

    for (const role of roles) {
      if (!roleData.some(r => r.id === role)) {
        throw new Error(`Invalid role id ${role} provided`);
      }
    }

    const existingBusinessUnit = await prisma.business_unit.findFirst({
      where: {
        organization_id: organization_id,
        name,
        is_deleted: false,
      },
    });

    if (existingBusinessUnit) {
      throw new Error('Business unit already exists');
    }

    if (code) {
      const duplicateCode = await prisma.business_unit.findFirst({
        where: {
          organization_id: organization_id,
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Business unit code already exists for this organization');
      }
    }

    const createData: any = {
      organization_id: organization_id,
      name,
      code: code ?? null,
      description: description ?? null,
      address_line1: address_line1 ?? null,
      city: city ?? null,
      country: country ?? null,
      timezone: timezone ?? null,
      phone_primary: phone_primary ?? null,
      is_franchise: is_franchise ?? false,
      is_active: is_active ?? true,
      is_deleted: false,
      business_unit_role_mapper: {
        create: roleData.map(r => ({
          role_id: r.id,
          organization_id: organization_id,
          is_active: true,
          is_deleted: false,
        })),
      },
    };

    const newBusinessUnit = await prisma.business_unit.create({
      data: createData,
      select: undefined,
    });

    return newBusinessUnit;
  }

  async updateBusinessUnit(
    id: string,
    payload: UpdateBusinessUnitPayload,
    organization_id: string,
  ) {
    const {
      name,
      code,
      description,
      address_line1,
      city,
      country,
      timezone,
      phone_primary,
      is_franchise,
      is_active,
      roles,
    } = payload;

    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    if (roles.length === 0) {
      throw new Error('At least one role is required');
    }

    const roleData = await prisma.roles.findMany({
      where: {
        id: { in: roles },
        is_deleted: false,
        organization_id: organization_id,
        is_active: true,
      },
      select: {
        id: true,
      },
    });

    for (const role of roles) {
      if (!roleData.some(r => r.id === role)) {
        throw new Error(`Invalid role id ${role} provided`);
      }
    }

    const existingBusinessUnit = await prisma.business_unit.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingBusinessUnit) {
      throw new Error('Business unit not found');
    }

    const nextCode = code ?? existingBusinessUnit.code ?? undefined;

    // Combined duplication check for name and code
    if (
      (name && name !== existingBusinessUnit.name) ||
      (nextCode && nextCode !== existingBusinessUnit.code)
    ) {
      const duplicate = await prisma.business_unit.findFirst({
        where: {
          id: { not: id },
          organization_id: organization_id,
          OR: [
            name && name !== existingBusinessUnit.name ? { name } : undefined,
            nextCode && nextCode !== existingBusinessUnit.code ? { code: nextCode } : undefined,
          ].filter(Boolean) as any, // Ensure only provided fields
          is_deleted: false,
        },
      });

      if (duplicate) {
        if (name && name !== existingBusinessUnit.name && duplicate.name === name) {
          throw new Error('Business unit with the same name already exists for this organization');
        }
        if (nextCode && nextCode !== existingBusinessUnit.code && duplicate.code === nextCode) {
          throw new Error('Business unit with the same code already exists for this organization');
        }
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (code !== undefined) {
      updateData.code = code ?? null;
    }

    if (description !== undefined) {
      updateData.description = description ?? null;
    }

    if (address_line1 !== undefined) {
      updateData.address_line1 = address_line1 ?? null;
    }

    if (city !== undefined) {
      updateData.city = city ?? null;
    }

    if (country !== undefined) {
      updateData.country = country ?? null;
    }

    if (timezone !== undefined) {
      updateData.timezone = timezone ?? null;
    }

    if (phone_primary !== undefined) {
      updateData.phone_primary = phone_primary ?? null;
    }

    if (is_franchise !== undefined) {
      updateData.is_franchise = is_franchise;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    const updatedBusinessUnit = await prisma.business_unit.update({
      where: { id },
      data: updateData,
    });

    await prisma.business_unit_role_mapper.updateMany({
      where: {
        business_unit_id: id,
        organization_id: organization_id,
      },
      data: {
        is_active: false,
        is_deleted: true,
      },
    });

    for (const role of roleData) {
      await prisma.business_unit_role_mapper.upsert({
        where: {
          business_unit_id_organization_id_role_id: {
            business_unit_id: id,
            organization_id: organization_id,
            role_id: role.id,
          },
        },
        create: {
          business_unit_id: id,
          organization_id: organization_id,
          role_id: role.id,
          is_active: true,
          is_deleted: false,
        },
        update: {
          is_active: true,
          is_deleted: false,
        },
      });
    }

    const { is_deleted, ...businessUnitResponse } = updatedBusinessUnit;

    return businessUnitResponse;
  }

  async deleteBusinessUnit(id: string) {
    const existingBusinessUnit = await prisma.business_unit.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingBusinessUnit) {
      throw new Error('Business unit not found');
    }

    const deletedBusinessUnit = await prisma.business_unit.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...businessUnitResponse } = deletedBusinessUnit;

    return businessUnitResponse;
  }
}
