import { prisma } from '@/config/prisma';
import {
  GetAllOrganizationsParams,
  OrganizationPayload,
  OrganizationSchedulerMode,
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
    
    if (is_all === true) {
      where.AND.push({ is_active: true });
    }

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
        currency: { select: { id: true, name: true, code: true } },
        timezone: { select: { id: true, name: true } },
        address_line1: true,
        phone_primary: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      };

    const [organizationsRaw, total] = await Promise.all([
      prisma.organization.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.organization.count({ where: whereClause }),
    ]);

    const organizations = organizationsRaw.map((org) => {
      const { currency, timezone: tz, ...rest } = org as any;
      return {
        ...rest,
        base_currency: currency?.name ?? currency?.code ?? null,
        timezone: tz?.name ?? null,
      };
    });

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
            label: 'Status',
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

  async getOrganizationById(id: number) {
    const organizationData = await prisma.organization.findFirst({
      where: { id, is_deleted: false },
      include: {
        currency: { select: { id: true, name: true, code: true } },
        timezone: { select: { id: true, name: true } },
      },
    });

    if (!organizationData) {
      throw new Error('Organization was not found');
    }

    const { currency, timezone: tz, ...rest } = organizationData as any;
    const organization = {
      ...rest,
      base_currency: currency?.name ?? currency?.code ?? null,
      timezone: tz?.name ?? null,
    };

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
        {
          key: 'has_fnb',
          label: 'Food & beverage (FNB)',
          type: 'switch',
          required: false,
        },
        {
          key: 'has_event',
          label: 'Events',
          type: 'switch',
          required: false,
        },
        {
          key: 'has_course',
          label: 'Courses',
          type: 'switch',
          required: false,
        },
        {
          key: 'has_cashcard',
          label: 'Cash card',
          type: 'switch',
          required: false,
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
      timezone_id,
      address_line1,
      phone_primary,
      email_primary,
      is_active = true,
      has_movie_scheduler = false,
      has_calender_scheduler = false,
      has_location = false,
      has_sublocation = false,
      has_fnb = false,
      has_event = false,
      has_course = false,
      has_cashcard = false,
    } = payload;

    let movie = has_movie_scheduler ?? false;
    let calendar = has_calender_scheduler ?? false;
    if (calendar) movie = false;
    if (movie) calendar = false;

    if (code) {
      const existingByCode = await prisma.organization.findFirst({
        where: {
          code,
          is_deleted: false,
        },
      });

      if (existingByCode) {
        throw new Error('An organization with this code already exists');
      }
    }

    const organization = await prisma.organization.create({
      data: {
        name,
        code: code ?? null,
        registration_number: registration_number ?? null,
        description: description ?? null,
        logo_url: logo_url ?? null,
        timezone_id: timezone_id ?? null,
        address_line1: address_line1 ?? null,
        phone_primary: phone_primary ?? null,
        email_primary: email_primary ?? null,
        has_movie_scheduler: movie,
        has_calender_scheduler: calendar,
        has_location: has_location ?? false,
        has_sublocation: has_sublocation ?? false,
        has_fnb: has_fnb ?? false,
        has_event: has_event ?? false,
        has_course: has_course ?? false,
        has_cashcard: has_cashcard ?? false,
        is_active: is_active,
        is_deleted: false,
      },
    });

    return organization;
  }

  async updateOrganization(id: number, payload: UpdateOrganizationPayload) {
    const existingOrganization = await prisma.organization.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingOrganization) {
      throw new Error('Organization was not found');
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
          throw new Error('An organization with this code already exists');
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
      if (payload.base_currency == null || payload.base_currency === '') {
        updateData.currency_id = null;
      } else {
        const currency = await prisma.currency.findFirst({
          where: {
            OR: [
              { code: payload.base_currency },
              { name: payload.base_currency },
            ],
            is_deleted: false,
          },
        });
        updateData.currency_id = currency?.id ?? null;
      }
    }
    if (payload.timezone_id !== undefined) {
      updateData.timezone_id = payload.timezone_id ?? null;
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
    if (payload.has_location !== undefined) {
      updateData.has_location = payload.has_location;
    }
    if (payload.has_sublocation !== undefined) {
      updateData.has_sublocation = payload.has_sublocation;
    }
    if (payload.has_movie_scheduler !== undefined) {
      updateData.has_movie_scheduler = payload.has_movie_scheduler;
    }
    if (payload.has_calender_scheduler !== undefined) {
      updateData.has_calender_scheduler = payload.has_calender_scheduler;
    }
    if (payload.has_fnb !== undefined) {
      updateData.has_fnb = payload.has_fnb;
    }
    if (payload.has_event !== undefined) {
      updateData.has_event = payload.has_event;
    }
    if (payload.has_course !== undefined) {
      updateData.has_course = payload.has_course;
    }
    if (payload.has_cashcard !== undefined) {
      updateData.has_cashcard = payload.has_cashcard;
    }

    if (updateData.has_calender_scheduler === true) {
      updateData.has_movie_scheduler = false;
    }
    if (updateData.has_movie_scheduler === true) {
      updateData.has_calender_scheduler = false;
    }

    const updatedOrganization = await prisma.organization.update({
      where: { id },
      data: updateData,
    });

    return updatedOrganization;
  }

  async getSchedulerMode(organizationId: number): Promise<OrganizationSchedulerMode> {
    const org = await prisma.organization.findFirst({
      where: { id: organizationId, is_deleted: false },
      select: { has_movie_scheduler: true, has_calender_scheduler: true },
    });

    if (!org) {
      throw new Error('Organization was not found');
    }

    const calendar = Boolean(org.has_calender_scheduler);
    const movie = Boolean(org.has_movie_scheduler);
    return {
      has_movie_scheduler: movie,
      has_calender_scheduler: calendar,
      use_calendar_view: calendar,
      use_timeline_scheduler: movie && !calendar,
    };
  }

  async deleteOrganization(id: number) {
    const existingOrganization = await prisma.organization.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingOrganization) {
      throw new Error('Organization was not found');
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
