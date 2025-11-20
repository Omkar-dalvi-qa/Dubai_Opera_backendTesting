import { prisma } from '../../../config/prisma';
import {
  CategoryPayload,
  GetAllCategoriesParams,
  UpdateCategoryPayload,
} from './categories.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class CategoryService {
  async getAllCategories(params: GetAllCategoriesParams) {
    const { page, limit, search, sort, is_all, is_limited } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [
        { field: 'name' },
        { field: 'description' },
      ],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.category,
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
          description: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.category.count({ where: whereClause }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Categories',
        key: 'categories',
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
          key: 'description',
          title: 'Description',
          type: 'text',
          width: 200,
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
      data: categories,
    };

    return { categories: dataToSend, total };
  }

  async getCategoryById(id: string) {
    let category = {};
    if (id !== 'new') {
      const categoryData = await prisma.category.findFirst({
        where: { id, is_deleted: false },
      });

      if (!categoryData) {
        throw new Error('Category not found');
      }

      category = {
        ...categoryData,
      };
    }

    const dataToSend = {
      pageHeader: {
        title: 'Category',
        key: 'category',
      },
      formFields: [
        {
          key: 'name',
          label: 'Name',
          type: 'text',
          required: true,
        },
        {
          key: 'description',
          label: 'Description',
          type: 'textarea',
          required: false,
        },
        {
          key: 'is_active',
          label: 'Status',
          type: 'switch',
          required: true,
        },
      ],
      values: category,
    };

    return dataToSend;
  }

  async createCategory(payload: CategoryPayload) {
    const { name, description, is_active = true } = payload;

    const duplicateName = await prisma.category.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Category name already exists');
    }

    const category = await prisma.category.create({
      data: {
        name,
        description: description ?? null,
        is_active,
        is_deleted: false,
      },
    });

    return category;
  }

  async updateCategory(id: string, payload: UpdateCategoryPayload) {
    const existingCategory = await prisma.category.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingCategory) {
      throw new Error('Category not found');
    }

    if (payload.name !== undefined && payload.name !== existingCategory.name) {
      const duplicateName = await prisma.category.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Category name already exists');
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedCategory = await prisma.category.update({
      where: { id },
      data: updateData,
    });

    return updatedCategory;
  }

  async deleteCategory(id: string) {
    const existingCategory = await prisma.category.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingCategory) {
      throw new Error('Category not found');
    }

    const deletedCategory = await prisma.category.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedCategory;
  }
}

