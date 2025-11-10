import { prisma } from '../../../config/prisma';
import {
  CategoryPayload,
  GetAllCategoriesParams,
  UpdateCategoryPayload,
} from './categories.types';

export class CategoryService {
  async getAllCategories(params: GetAllCategoriesParams) {
    const { page, limit, search, is_all, sortBy, sortOrder } = params;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: any = {
      is_deleted: false,
      ...(is_all ? {} : { is_active: true }),
    };

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [categories, total] = await prisma.$transaction([
      prisma.category.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.category.count({ where: whereClause }),
    ]);

    return {
      categories,
      total,
    };
  }

  async getCategoryById(id: string) {
    const category = await prisma.category.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!category) {
      throw new Error('Category not found');
    }

    return category;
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

