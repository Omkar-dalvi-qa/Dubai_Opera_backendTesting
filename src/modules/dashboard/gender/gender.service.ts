import { prisma } from '../../../config/prisma';
import { CreateGenderPayload, UpdateGenderPayload } from './gender.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class GenderService {
  genderSelectFields = {
    id: true,
    name: true,
    code: true,
    is_active: true,
    created_at: true,
    updated_at: true,
  };

  async getAllGenders(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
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
      modelWhereType: prisma.genders,
    });

    const where = {
      ...queryWhere,
      is_deleted: false,
    };

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          name: true,
        }
      : this.genderSelectFields;

    const [genders, total] = await Promise.all([
      prisma.genders.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.genders.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Genders',
        key: 'genders',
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
      data: genders,
    };

    return { genders: dataToSend, total };
  }

  async getGenderById(id: string) {
    let gender = {};
    if (id !== 'new') {
      const genderData = await prisma.genders.findFirst({
        where: { id, is_deleted: false },
      });

      if (!genderData) {
        throw new Error('Gender not found');
      }

      gender = {
        name: genderData.name,
        code: genderData.code,
        is_active: genderData.is_active,
      };
    }

    return gender;
  }

  async createGender(payload: CreateGenderPayload) {
    const { name, code, is_active } = payload;

    // Check if gender with same name exists
    const existingGender = await prisma.genders.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (existingGender) {
      throw new Error('Gender with the same name already exists');
    }

    const newGender = await prisma.genders.create({
      data: {
        name,
        code: code || null,
        is_active: is_active ?? true,
        is_deleted: false,
      },
    });

    return newGender;
  }

  async updateGender(id: string, payload: UpdateGenderPayload) {
    const { name, code, is_active } = payload;

    const existingGender = await prisma.genders.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingGender) {
      throw new Error('Gender not found');
    }

    // Check for duplicate name
    if (name && name !== existingGender.name) {
      const duplicateGender = await prisma.genders.findFirst({
        where: {
          id: { not: id },
          name,
          is_deleted: false,
        },
      });

      if (duplicateGender) {
        throw new Error('Gender with the same name already exists');
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (code !== undefined) {
      updateData.code = code || null;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    const updatedGender = await prisma.genders.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, ...genderResponse } = updatedGender;

    return genderResponse;
  }

  async deleteGender(id: string) {
    const existingGender = await prisma.genders.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingGender) {
      throw new Error('Gender not found');
    }

    const deletedGender = await prisma.genders.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...genderResponse } = deletedGender;

    return genderResponse;
  }
}


