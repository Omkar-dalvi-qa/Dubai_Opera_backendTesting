import { prisma } from '../../../config/prisma';
import {
  BusinessUnitPayload,
  GetAllBusinessUnitsParams,
  UpdateBusinessUnitPayload,
} from './business-unit.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class BusinessUnitService {
  async getAllBusinessUnits(params: GetAllBusinessUnitsParams, user: AuthenticatedRequest['user']) {
    const { page, limit, search, sort, is_all, is_limited} = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { organization, business_unit } = user.data_scope;

    if(!organization){
      throw new Error('User is not assigned to any organization');
    }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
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
      organization_id: organization,
      ...(business_unit.length > 0
        ? {
          business_unit_id: { in: business_unit },
          organization_id: organization,
        }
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
          code: true,
          description: true,
          address_line1: true,
          city: true,
          country: true,
          timezone: true,
          phone_primary: true,
          is_franchise: true,
          is_active: true,
          organization_id: true,
          created_at: true,
          updated_at: true,
        };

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

  async getBusinessUnitById(id: string) {
    let businessUnit = {};
    if (id !== 'new') {
      const businessUnitData = await prisma.business_unit.findFirst({
        where: { id, is_deleted: false },
      });

      if (!businessUnitData) {
        throw new Error('Business unit not found');
      }

      businessUnit = {
        ...businessUnitData,
      };
    }

    const dataToSend = {
      pageHeader: {
        title: 'Business Unit',
        key: 'business_unit',
      },
      formFields: [
        {
          key: 'organization_id',
          label: 'Organization',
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
          key: 'description',
          label: 'Description',
          type: 'textarea',
          required: false,
        },
        {
          key: 'address_line1',
          label: 'Address',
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
          key: 'phone_primary',
          label: 'Phone',
          type: 'text',
          required: false,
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

  async createBusinessUnit(payload: BusinessUnitPayload) {
    const {
      organization_id,
      name,
      code,
      description,
      address_line1,
      city,
      country,
      timezone,
      phone_primary,
      is_franchise = false,
      is_active = true,
    } = payload;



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

    const duplicateName = await prisma.business_unit.findFirst({
      where: {
        organization_id: organization_id,
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Business unit name already exists for this organization');
    }

    const businessUnit = await prisma.business_unit.create({
      data: {
        organization_id: organization_id,
        name,
        code: code ?? null,
        description: description ?? null,
        address_line1: address_line1 ?? null,
        city: city ?? null,
        country: country ?? null,
        timezone: timezone ?? null,
        phone_primary: phone_primary ?? null,
        is_franchise,
        is_active: is_active,
        is_deleted: false,
      },
    });

    return businessUnit;
  }

  async updateBusinessUnit(id: string, payload: UpdateBusinessUnitPayload) {
    const existingBusinessUnit = await prisma.business_unit.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingBusinessUnit) {
      throw new Error('Business unit not found');
    }

    const nextOrganizationId =
      payload.organization_id !== undefined
        ? String(payload.organization_id)
        : existingBusinessUnit.organization_id;
    const nextName = payload.name ?? existingBusinessUnit.name;
    const nextCode = payload.code ?? existingBusinessUnit.code ?? undefined;

    if (nextCode) {
      const duplicateCode = await prisma.business_unit.findFirst({
        where: {
          id: { not: id },
          organization_id: nextOrganizationId,
          code: nextCode,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Business unit code already exists for this organization');
      }
    }

    const duplicateName = await prisma.business_unit.findFirst({
      where: {
        id: { not: id },
        organization_id: nextOrganizationId,
        name: nextName,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Business unit name already exists for this organization');
    }

    const updateData: any = {};

    if (payload.organization_id !== undefined) {
      updateData.organization_id = payload.organization_id;
    }
    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code ?? null;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.address_line1 !== undefined) {
      updateData.address_line1 = payload.address_line1 ?? null;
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
    if (payload.phone_primary !== undefined) {
      updateData.phone_primary = payload.phone_primary ?? null;
    }
    if (payload.is_franchise !== undefined) {
      updateData.is_franchise = payload.is_franchise;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedBusinessUnit = await prisma.business_unit.update({
      where: { id },
      data: updateData,
    });

    return updatedBusinessUnit;
  }

  async deleteBusinessUnit(id: string) {
    const existingBusinessUnit = await prisma.business_unit.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingBusinessUnit) {
      throw new Error('Business unit not found');
    }

    const deletedBusinessUnit = await prisma.business_unit.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedBusinessUnit;
  }
}

