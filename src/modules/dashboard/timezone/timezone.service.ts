import { prisma } from '../../../config/prisma';
import { CreateTimezonePayload, UpdateTimezonePayload } from './timezone.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class TimezoneService {
  async getAllTimezones(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'abbreviation' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'is_dst', field: 'is_dst', type: 'boolean' },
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
        }
      : undefined;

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
      data: timezones,
    };

    return { timezones: dataToSend, total };
  }

  async getTimezoneById(id: number) {
    const timezoneData = await prisma.timezone.findFirst({
      where: { id, is_deleted: false },
    });

    if (!timezoneData) {
      throw new Error('Timezone was not found');
    }

    const timezone = {
      name: timezoneData.name,
      abbreviation: timezoneData.abbreviation,
      is_dst: timezoneData.is_dst,
      is_active: timezoneData.is_active,
      created_at: timezoneData.created_at,
      updated_at: timezoneData.updated_at,
    };

    return timezone;
  }

  async createTimezone(payload: CreateTimezonePayload) {
    const { name, abbreviation, is_dst, is_active } = payload;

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
        abbreviation,
        is_dst: is_dst ?? false,
        is_active: is_active ?? true,
        is_deleted: false,
      },
    });

    return newTimezone;
  }

  async updateTimezone(id: number, payload: UpdateTimezonePayload) {
    const { name, abbreviation, is_dst, is_active } = payload;

    const existingTimezone = await prisma.timezone.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTimezone) {
      throw new Error('Timezone was not found');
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
    });

    const { is_deleted, ...timezoneResponse } = deletedTimezone;

    return timezoneResponse;
  }
}
