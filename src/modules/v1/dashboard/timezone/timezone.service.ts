import { prisma } from '@/config/prisma';
import { CreateTimezonePayload, UpdateTimezonePayload } from './timezone.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class TimezoneService {
  timezoneSelectFields = {
    id: true,
    name: true,
    country_id: true,
    country: {
      select: {
        id: true,
        name: true,
        code: true,
      },
    },
    abbreviation: true,
    is_dst: true,
    is_active: true,
    created_at: true,
    updated_at: true,
  };

  async getAllTimezones(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'abbreviation' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'is_dst', field: 'is_dst', type: 'boolean' },
        { key: 'country_id', field: 'country_id', type: 'string' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'abbreviation', field: 'abbreviation' },
        { key: 'is_active', field: 'is_active' },
        { key: 'is_dst', field: 'is_dst' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.timezone,
    });

    if (query.is_all === true || query.is_all === 'true') {
      where.AND.push({ is_active: true });
    }

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          name: true,
          abbreviation: true,
          country_id: true,
          country: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        }
      : this.timezoneSelectFields;

    const [timezones, total] = await Promise.all([
      prisma.timezone.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.timezone.count({ where }),
    ]);

    const countryOptions = await prisma.country.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
      },
    });

    const transform = timezones.map(t => ({ ...t, country: t.country?.name || null }));

    const dataToSend = {
      pageHeader: {
        title: 'Timezones',
        key: 'timezones',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        showDateRangeFilter: true,
        is_all_records: true,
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
          {
            key: 'is_dst',
            label: 'DST',
            type: 'boolean',
            options: [
              {
                label: 'Yes',
                value: true,
              },
              {
                label: 'No',
                value: false,
              },
            ],
          },
          {
            key: 'country_id',
            label: 'Country',
            type: 'select',
            options: countryOptions.map(c => ({
              label: c.name,
              value: c.id,
            })),
          },
        ],
      },
      tableHeader: [
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 250,
          sortable: true,
        },
        {
          key: 'abbreviation',
          title: 'Abbreviation',
          type: 'text',
          width: 120,
          sortable: true,
        },
        {
          key: 'country',
          title: 'Country',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'is_dst',
          title: 'DST',
          type: 'boolean',
          width: 100,
          sortable: true,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 100,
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
      data: transform,
    };

    return { timezones: dataToSend, total };
  }

  async getTimezoneById(id: number) {
    const timezoneData = await prisma.timezone.findFirst({
      where: { id, is_deleted: false },
      include: {
        country: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    if (!timezoneData) {
      throw new Error('Timezone was not found');
    }

    const timezone = {
      id: timezoneData.id,
      name: timezoneData.name,
      country_id: timezoneData.country_id,
      abbreviation: timezoneData.abbreviation,
      is_dst: timezoneData.is_dst,
      is_active: timezoneData.is_active,
      created_at: timezoneData.created_at,
      updated_at: timezoneData.updated_at,
      country: timezoneData.country ? {
            id: timezoneData.country.id,
            name: timezoneData.country.name,
            code: timezoneData.country.code,
      } : null,
    };

    return timezone;
  }

  async createTimezone(payload: CreateTimezonePayload) {
    const { name, country_id, abbreviation, is_dst, is_active } = payload;

    if (country_id) {
      const country = await prisma.country.findFirst({
        where: {
          id: country_id,
          is_deleted: false,
        },
      });

      if (!country) {
        throw new Error('Country was not found');
      }
    }

    const existingTimezone = await prisma.timezone.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (existingTimezone) {
      throw new Error('A timezone with this name already exists');
    }

    const newTimezone = await prisma.timezone.create({
      data: {
        name,
        country_id,
        abbreviation,
        is_dst: is_dst ?? false,
        is_active: is_active ?? true,
        is_deleted: false,
      },
      include: {
        country: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    return newTimezone;
  }

  async updateTimezone(id: number, payload: UpdateTimezonePayload) {
    const { name, country_id, abbreviation, is_dst, is_active } = payload;

    const existingTimezone = await prisma.timezone.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTimezone) {
      throw new Error('Timezone was not found');
    }

    if (country_id && country_id !== existingTimezone.country_id) {
      const country = await prisma.country.findFirst({
        where: {
          id: country_id,
          is_deleted: false,
        },
      });

      if (!country) {
        throw new Error('Country was not found');
      }
    }

    if (name && name !== existingTimezone.name) {
      const duplicateName = await prisma.timezone.findFirst({
        where: {
          id: { not: id },
          name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('A timezone with this name already exists');
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (country_id !== undefined) {
      updateData.country_id = country_id;
    }

    if (abbreviation !== undefined) {
      updateData.abbreviation = abbreviation;
    }

    if (is_dst !== undefined) {
      updateData.is_dst = is_dst;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    const updatedTimezone = await prisma.timezone.update({
      where: { id },
      data: updateData,
      include: {
        country: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    const { is_deleted, ...timezoneResponse } = updatedTimezone;

    return timezoneResponse;
  }

  async deleteTimezone(id: number) {
    const existingTimezone = await prisma.timezone.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingTimezone) {
      throw new Error('Timezone was not found');
    }

    const deletedTimezone = await prisma.timezone.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
      include: {
        country: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    const { is_deleted, ...timezoneResponse } = deletedTimezone;

    return timezoneResponse;
  }
}
