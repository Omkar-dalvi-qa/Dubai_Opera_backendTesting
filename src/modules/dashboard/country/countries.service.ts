import { prisma } from '../../../config/prisma';
import { GetAllCountriesParams, CountryPayload, UpdateCountryPayload } from './countries.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class CountryService {
  async getAllCountries(params: GetAllCountriesParams) {
    const { page, limit, search, sort, is_all, is_limited } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [
        { field: 'name' },
        { field: 'code' },
        { field: 'iso_code' },
      ],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.country,
    });

   

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
          code: true,
        }
      : {
          id: true,
          name: true,
          code: true,
          iso_code: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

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

  async createCountry(payload: CountryPayload) {
    const { name, code, iso_code, is_active = true } = payload;

    // Check for duplicate code (considering is_deleted)
    const duplicateCode = await prisma.country.findFirst({
      where: {
        code,
        is_deleted: false,
      },
    });

    if (duplicateCode) {
      throw new Error('Country code already exists');
    }

    // Check for duplicate name
    const duplicateName = await prisma.country.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Country name already exists');
    }

    const country = await prisma.country.create({
      data: {
        name,
        code,
        iso_code: iso_code ?? null,
        is_active,
        is_deleted: false,
      },
    });

    return country;
  }

  async updateCountry(id: string, payload: UpdateCountryPayload) {
    const existingCountry = await prisma.country.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingCountry) {
      throw new Error('Country not found');
    }

    if (payload.code !== undefined && payload.code !== existingCountry.code) {
      const duplicateCode = await prisma.country.findFirst({
        where: {
          id: { not: id },
          code: payload.code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Country code already exists');
      }
    }

    if (payload.name !== undefined && payload.name !== existingCountry.name) {
      const duplicateName = await prisma.country.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Country name already exists');
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code;
    }
    if (payload.iso_code !== undefined) {
      updateData.iso_code = payload.iso_code ?? null;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedCountry = await prisma.country.update({
      where: { id },
      data: updateData,
    });

    return updatedCountry;
  }

  async deleteCountry(id: string) {
    const existingCountry = await prisma.country.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingCountry) {
      throw new Error('Country not found');
    }

    const deletedCountry = await prisma.country.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedCountry;
  }
}

