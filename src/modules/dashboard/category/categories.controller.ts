import { NextFunction, Response } from 'express';

import { CategoryService } from './categories.service';
import { CreateCategoryPayload, UpdateCategoryPayload } from './categories.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const categoryService = new CategoryService();

export class CategoryController {
  async getAllCategories(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        is_active,
      } = req.query;

      const { categories, total } = await categoryService.getAllCategories({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: is_active !== undefined && is_active !== null ? Boolean(is_active) : null,
      });

      if (is_all) {
        res.success(categories.data, 'Categories fetched successfully');
      } else {
        res.paginated(
          categories,
          Number(page),
          Number(limit),
          Number(total),
          'Categories fetched successfully',
        );
      }
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async getCategoryById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const category = await categoryService.getCategoryById(Number(id));
      res.success(category, 'Category found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createCategory(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreateCategoryPayload = req.body;
      const category = await categoryService.createCategory(payload);
      res.created(category, 'Category created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateCategory(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateCategoryPayload = req.body;
      const category = await categoryService.updateCategory(Number(id), payload);
      res.success(category, 'Category updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteCategory(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const category = await categoryService.deleteCategory(Number(id));
      res.success(category, 'Category deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteCategoryBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('At least one valid category ID is required');
      }
      const result = await categoryService.deleteCategoryBulk(ids);
      res.success(
        result,
        `Category(s) deleted successfully (${result.count} deleted)`,
      );
    } catch (error) {
      next(error);
    }
  }
}
