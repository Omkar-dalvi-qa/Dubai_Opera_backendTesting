import { prisma } from '../../../config/prisma';
import { CreateCountryPayload, UpdateCountryPayload } from './countries.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class CountryService {
  countryWithoutPassword = {
    id: true,
    name: true,
    code: true,
    iso_code: true,
    is_active: true,
    created_at: true,
    updated_at: true,
  };

  async getAllCountries(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'name' },
        { field: 'code' },
        { field: 'iso_code' },
      ],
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
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.country,
    });

    const isLimited = query.is_limited === "true" || query.is_limited === true;
    const selectFields = isLimited
      ? {
        id: true,
        name: true,
        code: true,
      }
      : this.countryWithoutPassword;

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

  async getCountryById(id: string) {
    let country = {};
    if (id !== 'new') {
      const countryData = await prisma.country.findFirst({
        where: { id, is_deleted: false },
      });

      if (!countryData) {
        throw new Error('Country not found');
      }

      country = {
        ...countryData,
      };
    }

    const dataToSend = {
      pageHeader: {
        title: 'Country',
        key: 'country',
      },
      formFields: [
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
          required: true,
        },
        {
          key: 'iso_code',
          label: 'ISO Code',
          type: 'text',
          required: false,
        },
        {
          key: 'is_active',
          label: 'Status',
          type: 'switch',
          required: true,
        },
      ],
      values: country,
    };

    return dataToSend;
  }

  async createCountry(payload: CreateCountryPayload) {
    const {
      name,
      code,
      iso_code,
      is_active,
    } = payload;

    const existingCountry = await prisma.country.findFirst({
      where: {
        code,
        is_deleted: false,
      },
    });

    if (existingCountry) {
      throw new Error('Country already exists');
    }

    const newCountry = await prisma.country.create({
      data: {
        name,
        code,
        iso_code: iso_code ?? null,
        is_active: is_active ?? true,
        is_deleted: false,
      },
      select: this.countryWithoutPassword,
    });

    return newCountry;
  }

  async updateCountry(id: string, payload: UpdateCountryPayload) {
    const {
      name,
      code,
      iso_code,
      is_active,
    } = payload;

    const existingCountry = await prisma.country.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingCountry) {
      throw new Error('Country not found');
    }

    if (code && code !== existingCountry.code) {
      const duplicateCode = await prisma.country.findFirst({
        where: {
          id: { not: id },
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Country with the same code already exists');
      }
    }

    if (name && name !== existingCountry.name) {
      const duplicateName = await prisma.country.findFirst({
        where: {
          id: { not: id },
          name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Country with the same name already exists');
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

    const updatedCountry = await prisma.country.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, ...countryResponse } = updatedCountry;

    return countryResponse;
  }

  async deleteCountry(id: string) {
    const existingCountry = await prisma.country.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingCountry) {
      throw new Error('Country not found');
    }

    const deletedCountry = await prisma.country.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...countryResponse } = deletedCountry;

    return countryResponse;
  }
}

