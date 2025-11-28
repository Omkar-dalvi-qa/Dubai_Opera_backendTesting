import { prisma } from '../../../config/prisma';
import {
  CreateCategoryPayload,
  UpdateCategoryPayload,
} from './categories.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class CategoryService {
  async getAllCategories(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'name' },
        { field: 'description' },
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
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.category,
    });

    const whereClause = {
      ...where,
      is_deleted: false,
    };

    const isLimited = query.is_limited === "true" || query.is_limited === true;
    const selectFields = isLimited
      ? {
        id: true,
        name: true,
      }
      : undefined;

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
        where: { id: Number(id), is_deleted: false },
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
          placeholder: 'Conferences',
        },
        {
          key: 'description',
          label: 'Description',
          type: 'textarea',
          required: false,
          placeholder: 'Professional conferences and seminars',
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

  async createCategory(payload: CreateCategoryPayload) {
    const {
      name,
      description,
      is_active,
    } = payload;

    const existingCategory = await prisma.category.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (existingCategory) {
      throw new Error('Category already exists');
    }

    const createData: any = {
      name,
      description: description ?? null,
      is_active: is_active ?? true,
      is_deleted: false,
    };

    const newCategory = await prisma.category.create({
      data: createData,
      select: undefined,
    });

    return newCategory;
  }

  async updateCategory(id: string, payload: UpdateCategoryPayload) {
    const {
      name,
      description,
      is_active,
    } = payload;

    const existingCategory = await prisma.category.findFirst({
      where: {
        id: Number(id),
        is_deleted: false,
      },
    });

    if (!existingCategory) {
      throw new Error('Category not found');
    }

    if (name && name !== existingCategory.name) {
      const duplicateName = await prisma.category.findFirst({
        where: {
          id: { not: Number(id) },
          name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Category with the same name already exists');
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (description !== undefined) {
      updateData.description = description ?? null;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    const updatedCategory = await prisma.category.update({
      where: { id: Number(id) },
      data: updateData,
    });

    const { is_deleted, ...categoryResponse } = updatedCategory;

    return categoryResponse;
  }

  async deleteCategory(id: string) {
    const existingCategory = await prisma.category.findFirst({
      where: { id: Number(id), is_deleted: false },
    });

    if (!existingCategory) {
      throw new Error('Category not found');
    }

    const deletedCategory = await prisma.category.update({
      where: { id: Number(id) },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...categoryResponse } = deletedCategory;

    return categoryResponse;
  }
}

