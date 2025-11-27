import { prisma } from '../../../config/prisma';
import { CreateCityPayload, UpdateCityPayload } from './cities.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class CityService {
  citySelectFields = {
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
    is_active: true,
    created_at: true,
    updated_at: true,
  };

  async getAllCities(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'country_id', field: 'country_id', type: 'string' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.city,
    });

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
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
        }
      : this.citySelectFields;

    const [cities, total] = await Promise.all([
      prisma.city.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.city.count({ where }),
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

    const transform = cities.map(c => ({ ...c, country: c.country.name }));

    const dataToSend = {
      pageHeader: {
        title: 'Cities',
        key: 'cities',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        showDateRangeFilter: true,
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
          width: 200,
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

    return { cities: dataToSend, total };
  }

  async getCityById(id: string) {
    let city = {};
    if (id !== 'new') {
      const cityData = await prisma.city.findFirst({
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

      if (!cityData) {
        throw new Error('City not found');
      }

      city = {
        name: cityData.name,
        country_id: cityData.country_id,
        is_active: cityData.is_active,
      };
    }

    // const countryOptions = await prisma.country.findMany({
    //   where: {
    //     is_deleted: false,
    //     is_active: true,
    //   },
    //   select: {
    //     id: true,
    //     name: true,
    //   },
    // });

    // const dataToSend = {
    //   pageHeader: {
    //     title: 'City',
    //     key: 'city',
    //   },
    //   formLayout: {
    //     type: 'grid',
    //     columns: 2,
    //   },
    //   formFields: [
    //     {
    //       key: 'name',
    //       label: 'Name',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'New York',
    //     },
    //     {
    //       key: 'country_id',
    //       label: 'Country',
    //       type: 'select',
    //       required: true,
    //       placeholder: 'Select country',
    //       options: countryOptions.map(c => ({
    //         label: c.name,
    //         value: c.id,
    //       })),
    //     },
    //     {
    //       key: 'is_active',
    //       label: 'Status',
    //       type: 'switch',
    //       required: true,
    //     },
    //   ],
    //   values: city,
    // };

    return city;
  }

  async createCity(payload: CreateCityPayload) {
    const { name, country_id, is_active } = payload;

    // Validate that country exists
    const country = await prisma.country.findFirst({
      where: {
        id: country_id,
        is_deleted: false,
      },
    });

    if (!country) {
      throw new Error('Country not found');
    }

    // Check if city with same name exists in the same country
    const existingCity = await prisma.city.findFirst({
      where: {
        name,
        country_id,
        is_deleted: false,
      },
    });

    if (existingCity) {
      throw new Error('City with the same name already exists in this country');
    }

    const newCity = await prisma.city.create({
      data: {
        name,
        country_id,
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

    return newCity;
  }

  async updateCity(id: string, payload: UpdateCityPayload) {
    const { name, country_id, is_active } = payload;

    const existingCity = await prisma.city.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingCity) {
      throw new Error('City not found');
    }

    // Validate country if being updated
    if (country_id && country_id !== existingCity.country_id) {
      const country = await prisma.country.findFirst({
        where: {
          id: country_id,
          is_deleted: false,
        },
      });

      if (!country) {
        throw new Error('Country not found');
      }
    }

    // Check for duplicate name in the same country
    if (name && name !== existingCity.name) {
      const targetCountryId = country_id || existingCity.country_id;
      const duplicateCity = await prisma.city.findFirst({
        where: {
          id: { not: id },
          name,
          country_id: targetCountryId,
          is_deleted: false,
        },
      });

      if (duplicateCity) {
        throw new Error('City with the same name already exists in this country');
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (country_id !== undefined) {
      updateData.country_id = country_id;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    const updatedCity = await prisma.city.update({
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

    const { is_deleted, ...cityResponse } = updatedCity;

    return cityResponse;
  }

  async deleteCity(id: string) {
    const existingCity = await prisma.city.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingCity) {
      throw new Error('City not found');
    }

    const deletedCity = await prisma.city.update({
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

    const { is_deleted, ...cityResponse } = deletedCity;

    return cityResponse;
  }
}
