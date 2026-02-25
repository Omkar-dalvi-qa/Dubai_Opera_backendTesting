import { prisma } from '../../../config/prisma';
import { CreateCountryPayload, UpdateCountryPayload } from './countries.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class CountryService {
  async getAllCountries(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'code' }, { field: 'iso_code' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.country,
    });

    if (query.is_all === 'true' || query.is_all === true) {
      where.AND.push({ is_active: true });
    }

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          name: true,
          code: true,
          iso_code: true,
        }
      : undefined;

    const [countries, total] = await Promise.all([
      prisma.country.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.country.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Countries',
        key: 'countries',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        // showDateRangeFilter: true,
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
        ],
      },
      tableHeader: [
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 200,
          sortable: true,
        },
        {
          key: 'code',
          title: 'Code',
          type: 'text',
          width: 100,
          sortable: true,
        },
        {
          key: 'iso_code',
          title: 'ISO Code',
          type: 'text',
          width: 100,
          sortable: false,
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
      data: countries,
    };

    return { countries: dataToSend, total };
  }

  async getCountryById(id: number) {
    let country = {};
    const countryData = await prisma.country.findFirst({
      where: { id: id, is_deleted: false },
      include: {
        cities: {
          select: {
            id: true,
            name: true,
          },
        },
        countryDenominations: {
          select: {
            value: true,
            is_active: true,
          },
        },
        currency: {
          select: {
            id: true,
            name: true,
            code: true,
            symbol: true,
          },
        },
      },
    });

    if (!countryData) {
      throw new Error('Country was not found');
    }

    country = {
      // ...countryData
      name: countryData.name,
      code: countryData.code,
      iso_code: countryData.iso_code,
      is_active: countryData.is_active,
      created_at: countryData.created_at,
      updated_at: countryData.updated_at,
      cities: countryData.cities.map(city => ({
        id: city.id,
        name: city.name,
      })),
      denominations: countryData.countryDenominations.map(denomination => ({
        value: denomination.value,
        is_active: denomination.is_active,
      })),
      currency_id: countryData.currency_id,
      currency: countryData.currency ? {
        id: countryData.currency.id,
        name: countryData.currency.name,
        code: countryData.currency.code,
        symbol: countryData.currency.symbol,
      } : null,
    };

    return country;
  }

  async createCountry(payload: CreateCountryPayload) {
    const { name, code, iso_code, is_active, denominations, currency_id } = payload;

    const existingCountry = await prisma.country.findFirst({
      where: {
        code,
        is_deleted: false,
      },
    });

    if (existingCountry) {
      throw new Error('A country with this name or code already exists');
    }

    const newCountry = await prisma.country.create({
      data: {
        name,
        code,
        iso_code: iso_code ?? null,
        is_active: is_active ?? true,
        is_deleted: false,
        currency_id: currency_id ?? null,
        countryDenominations: {
          create: denominations.map(denomination => ({
            value: denomination.value,
            is_active: denomination.is_active,
            is_deleted: false,
          })),
        },
      },
    });

    return newCountry;
  }

  async updateCountry(id: number, payload: UpdateCountryPayload) {
    const { name, code, iso_code, is_active, denominations, currency_id } = payload;

    const existingCountry = await prisma.country.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingCountry) {
      throw new Error('Country was not found');
    }

    if (code && code !== existingCountry.code) {
      const duplicateCode = await prisma.country.findFirst({
        where: {
          id: { not: id },
          code: code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('A country with this code already exists');
      }
    }

    if (name && name !== existingCountry.name) {
      const duplicateName = await prisma.country.findFirst({
        where: {
          id: { not: id },
          name: name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('A country with this name already exists');
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (code !== undefined) {
      updateData.code = code;
    }

    if (iso_code !== undefined) {
      updateData.iso_code = iso_code ?? null;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    if (currency_id !== undefined) {
      updateData.currency_id = currency_id ?? null;
    }

    if (denominations !== undefined) {
      updateData.countryDenominations = {
        deleteMany: {},
        create: denominations.map(denomination => ({
          value: denomination.value,
          is_active: denomination.is_active,
          is_deleted: false,
        })),
      };
    }

    const updatedCountry = await prisma.country.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, ...countryResponse } = updatedCountry;

    return countryResponse;
  }

  async deleteCountry(id: number) {
    const existingCountry = await prisma.country.findFirst({
      where: { id: id, is_deleted: false },
    });

    if (!existingCountry) {
      throw new Error('Country was not found');
    }

    const deletedCountry = await prisma.country.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...countryResponse } = deletedCountry;

    return countryResponse;
  }

  async deleteCountryBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.country.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      select: { id: true },
    });

    const existingIds = existing.map((c) => c.id);
    let count = 0;

    for (const row of existing) {
      await prisma.country.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}
