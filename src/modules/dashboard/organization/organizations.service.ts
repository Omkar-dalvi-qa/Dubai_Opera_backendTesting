import { prisma } from '../../../config/prisma';
import {
  GetAllOrganizationsParams,
  OrganizationPayload,
  UpdateOrganizationPayload,
} from './organizations.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class OrganizationsService {
  async getAllOrganizations(params: GetAllOrganizationsParams) {
    const { page, limit, search, sort, is_all, is_limited } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [
        { field: 'name' },
        { field: 'code' },
        { field: 'address_line1' },
        { field: 'phone_primary' },
      ],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.organization,
    });

    const whereClause = {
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
          code: true,
          base_currency: true,
          timezone: true,
          address_line1: true,
          phone_primary: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [organizations, total] = await Promise.all([
      prisma.organization.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.organization.count({ where: whereClause }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Organizations',
        key: 'organizations',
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
          key: 'base_currency',
          title: 'Base Currency',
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
          key: 'address_line1',
          title: 'Address',
          type: 'text',
          width: 200,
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
      data: organizations,
    };

    return { organizations: dataToSend, total };
  }

  async getOrganizationById(id: string) {
    let organization = {};
    if (id !== 'new') {
      const organizationData = await prisma.organization.findFirst({
        where: { id, is_deleted: false },
      });

      if (!organizationData) {
        throw new Error('Organization not found');
      }

      organization = {
        ...organizationData,
      };
    }

    const dataToSend = {
      pageHeader: {
        title: 'Organization',
        key: 'organization',
      },
      formLayout: {
        type: 'grid',
        columns: 2,
      },
      formFields: [
        {
          key: 'name',
          label: 'Name',
          type: 'text',
          required: true,
          placeholder: 'Acme Corporation',
        },
        {
          key: 'code',
          label: 'Code',
          type: 'text',
          required: false,
          placeholder: 'ACME',
        },
        {
          key: 'base_currency',
          label: 'Base Currency',
          type: 'text',
          required: false,
          placeholder: 'USD',
        },
        {
          key: 'timezone',
          label: 'Timezone',
          type: 'text',
          required: false,
          placeholder: 'America/New_York',
        },
        {
          key: 'address_line1',
          label: 'Address',
          type: 'text',
          required: false,
          placeholder: '123 Main Street',
        },
        {
          key: 'phone_primary',
          label: 'Phone',
          type: 'text',
          required: false,
          placeholder: '+1234567890',
        },
        {
          key: 'is_active',
          label: 'Status',
          type: 'switch',
          required: true,
        },
      ],
      values: organization,
    };

    return dataToSend;
  }

  async createOrganization(payload: OrganizationPayload) {
    const {
      name,
      code,
      registration_number,
      description,
      logo_url,
      base_currency,
      timezone,
      address_line1,
      phone_primary,
      email_primary,
      is_active = true,
    } = payload;

    if (code) {
      const existingByCode = await prisma.organization.findFirst({
        where: {
          code,
          is_deleted: false,
        },
      });

      if (existingByCode) {
        throw new Error('Organization code already exists');
      }
    }

    const organization = await prisma.organization.create({
      data: {
        name,
        code: code ?? null,
        registration_number: registration_number ?? null,
        description: description ?? null,
        logo_url: logo_url ?? null,
        base_currency: base_currency ?? null,
        timezone: timezone ?? null,
        address_line1: address_line1 ?? null,
        phone_primary: phone_primary ?? null,
        email_primary: email_primary ?? null,
        is_active: is_active,
        is_deleted: false,
      },
    });

    return organization;
  }

  async updateOrganization(id: string, payload: UpdateOrganizationPayload) {
    const existingOrganization = await prisma.organization.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingOrganization) {
      throw new Error('Organization not found');
    }

    if (payload.code !== undefined && payload.code !== existingOrganization.code) {
      if (payload.code) {
        const duplicateCode = await prisma.organization.findFirst({
          where: {
            id: { not: id },
            code: payload.code,
            is_deleted: false,
          },
        });

        if (duplicateCode) {
          throw new Error('Organization code already exists');
        }
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code ?? null;
    }
    if (payload.registration_number !== undefined) {
      updateData.registration_number = payload.registration_number ?? null;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.logo_url !== undefined) {
      updateData.logo_url = payload.logo_url ?? null;
    }
    if (payload.base_currency !== undefined) {
      updateData.base_currency = payload.base_currency ?? null;
    }
    if (payload.timezone !== undefined) {
      updateData.timezone = payload.timezone ?? null;
    }
    if (payload.address_line1 !== undefined) {
      updateData.address_line1 = payload.address_line1 ?? null;
    }
    if (payload.phone_primary !== undefined) {
      updateData.phone_primary = payload.phone_primary ?? null;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }
    if (payload.email_primary !== undefined) {
      updateData.email_primary = payload.email_primary ?? null;
    }

    const updatedOrganization = await prisma.organization.update({
      where: { id },
      data: updateData,
    });

    return updatedOrganization;
  }

  async deleteOrganization(id: string) {
    const existingOrganization = await prisma.organization.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingOrganization) {
      throw new Error('Organization not found');
    }

    const deletedOrganization = await prisma.organization.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedOrganization;
  }
}
