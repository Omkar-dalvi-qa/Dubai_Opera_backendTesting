import { prisma } from '@/config/prisma';
import {
  GetAllCategoriesParams,
  CreateCategoryPayload,
  UpdateCategoryPayload,
} from './categories.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

function generateSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export class CategoryService {
  private readonly categoryProductTypes = [
    'SINGLE',
    'BUNDLE',
    'COURSE',
    'PRIVATE_SESSION',
    'EVENT',
    'CASH_CARD',
  ] as const;

  getCategoryProductTypes() {
    return this.categoryProductTypes.map(value => ({
      value,
      label: value.replace(/_/g, ' '),
    }));
  }

  async getAllCategories(params: GetAllCategoriesParams) {
    const { page, limit, search, sort, is_all, is_limited, is_active, product_type } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }, { field: 'slug' }, { field: 'description' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'slug', field: 'slug' },
        { key: 'id', field: 'id' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.category,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const where: any = {
      ...queryWhere,
      is_deleted: false,
    };

    if (is_active !== undefined && is_active !== null) {
      where.is_active = is_active;
    }

    if (product_type) {
      if (!where.AND) {
        where.AND = [];
      }
      where.AND.push({ product_type });
    }

    const selectFields = is_limited
      ? {
          id: true,
          product_type: true,
          name: true,
          slug: true,
        }
      : {
          id: true,
          product_type: true,
          name: true,
          slug: true,
          description: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.category.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Categories',
        key: 'categories',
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
          key: 'product_type',
          title: 'Product Type',
          type: 'text',
          width: 200,
          sortable: true,
        },
        {
          key: 'slug',
          title: 'Slug',
          type: 'text',
          width: 200,
          sortable: true,
        },
        {
          key: 'description',
          title: 'Description',
          type: 'text',
          width: 250,
          sortable: false,
        },
        {
          key: 'is_active',
          title: 'Status',
          type: 'boolean',
          width: 100,
          sortable: true,
        },
      ],
      data: categories,
    };

    return { categories: dataToSend, total };
  }

  async getCategoryById(id: number) {
    let category = {};
      const categoryData = await prisma.category.findFirst({
        where: {
          id: id,
          is_deleted: false,
        },
      });

      if (!categoryData) {
        throw new Error('Category was not found');
      }

    category = categoryData;

    return category;
  }

  async createCategory(payload: CreateCategoryPayload) {
    const { name, description, product_type, is_active = true } = payload;

    if (!name) {
      throw new Error('Name is required');
    }

    // Generate slug from name if not provided
    const finalSlug = generateSlug(name);

    // Check for duplicate slug (considering unique constraint with is_deleted)
    const duplicateSlug = await prisma.category.findFirst({
      where: {
        slug: finalSlug,
        is_deleted: false,
      },
    });

    if (duplicateSlug) {
      throw new Error('A category with this slug already exists');
    }

    // Check for duplicate name
    const duplicateName = await prisma.category.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('A category with this name already exists');
    }

    const category = await prisma.category.create({
      data: {
        product_type: product_type || null,
        name,
        slug: finalSlug,
        description: description ?? null,
        is_active,
        is_deleted: false,
      },
    });

    return category;
  }

  async updateCategory(id: number, payload: UpdateCategoryPayload) {
    const existingCategory = await prisma.category.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingCategory) {
      throw new Error('Category was not found');
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      // Check for duplicate name if name is being updated
      const duplicateName = await prisma.category.findFirst({
        where: {
            id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('A category with this name already exists');
      }
      updateData.name = payload.name;
    }

    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.product_type !== undefined) {
      updateData.product_type = payload.product_type || null;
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

  async deleteCategory(id: number) {
    const existingCategory = await prisma.category.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingCategory) {
      throw new Error('Category was not found');
    }

    // Check if category is used in any products
    // const productCategoryCount = await prisma.product_category.count({
    //   where: {
    //     category_id: id,
    //   },
    // });

    // if (productCategoryCount > 0) {
    //   throw new Error('Cannot delete category as it is associated with products');
    // }

    // Soft delete
    const deletedCategory = await prisma.category.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedCategory;
  }

  async deleteCategoryBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.category.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      select: { id: true },
    });

    const existingIds = existing.map((c) => c.id);
    let count = 0;

    for (const row of existing) {
      await prisma.category.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}
