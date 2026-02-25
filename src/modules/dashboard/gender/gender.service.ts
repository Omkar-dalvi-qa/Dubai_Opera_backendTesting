import { prisma } from '@/config/prisma';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { GenderPayload, GetAllGendersParams, UpdateGenderPayload } from './gender.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class GenderService {
  async getAllGenders(params: GetAllGendersParams) {
    const { page, limit, search, sort, is_all, is_limited } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }, { field: 'code' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.genders,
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
          code: true,
        }
      : {
          id: true,
          name: true,
          code: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [genders, total] = await Promise.all([
      prisma.genders.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.genders.count({ where: whereClause }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Genders',
        key: 'genders',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'is_active',
            label: 'Status',
            type: 'boolean',
            options: [
              { label: 'Active', value: true },
              { label: 'Inactive', value: false },
            ],
          },
        ],
      },
      tableHeader: [
        { key: 'name', title: 'Name', type: 'text', width: 150, sortable: true },
        { key: 'code', title: 'Code', type: 'text', width: 120, sortable: true },
        { key: 'is_active', title: 'Active', type: 'boolean', width: 120, sortable: true },
        { key: 'created_at', title: 'Created At', type: 'date', width: 150, sortable: true },
        { key: 'updated_at', title: 'Updated At', type: 'date', width: 150, sortable: true },
      ],
      data: genders,
    };

    return { genders: dataToSend, total };
  }

  async getGenderById(id: number) {
    const genderData = await prisma.genders.findFirst({
      where: { id, is_deleted: false },
    });

    if (!genderData) {
      throw new Error('Gender was not found');
    }

    const gender = { ...genderData };

    return gender;
  }

  async createGender(payload: GenderPayload, user: AuthenticatedRequest['user']) {
    const { name, code, is_active = true } = payload;

    const organization_id = user.data_scope.organization;
    if (!organization_id) {
      throw new Error('User is not assigned to an organization');
    }

    const duplicateName = await prisma.genders.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });
    if (duplicateName) {
      throw new Error('A gender with this name already exists');
    }

    if (code) {
      const duplicateCode = await prisma.genders.findFirst({
        where: {
          code,
          is_deleted: false,
        },
      });
      if (duplicateCode) {
        throw new Error('A gender with this code already exists');
      }
    }

    const gender = await prisma.genders.create({
      data: {
        organization_id,
        name,
        code: code || null,
        is_active,
        is_deleted: false,
      },
    });

    return gender;
  }

  async updateGender(id: number, payload: UpdateGenderPayload) {
    const existingGender = await prisma.genders.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingGender) {
      throw new Error('Gender was not found');
    }

    if (payload.name && payload.name !== existingGender.name) {
      const duplicateName = await prisma.genders.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });
      if (duplicateName) {
        throw new Error('A gender with this name already exists');
      }
    }

    if (payload.code !== undefined && payload.code !== existingGender.code) {
      const duplicateCode = await prisma.genders.findFirst({
        where: {
          id: { not: id },
          code: payload.code,
          is_deleted: false,
        },
      });
      if (duplicateCode) {
        throw new Error('A gender with this code already exists');
      }
    }

    const updateData: any = {};
    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code || null;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedGender = await prisma.genders.update({
      where: { id },
      data: updateData,
    });

    return updatedGender;
  }

  async deleteGender(id: number) {
    const existingGender = await prisma.genders.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingGender) {
      throw new Error('Gender was not found');
    }

    const deletedGender = await prisma.genders.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedGender;
  }
}
