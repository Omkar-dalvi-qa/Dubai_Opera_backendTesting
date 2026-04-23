import { NextFunction, Response } from 'express';

import { CategoryService } from './categories.service';
import {
  CreateCategoryPayload,
  GetAllCategoriesParams,
  UpdateCategoryPayload,
} from './categories.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const categoryService = new CategoryService();
const CATEGORY_LIST_CACHE_PREFIX = 'categories:list:';
const CATEGORY_DETAILS_CACHE_PREFIX = 'categories:detail:';

export class CategoryController {
  async getCategoryProductTypes(
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const productTypes = categoryService.getCategoryProductTypes();
      res.success(productTypes, 'Category product types fetched successfully');
    } catch (error) {
      next(error);
    }
  }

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
        product_type,
      } = req.query;
      const { data: result } = await getOrSetListCache<{ categories: any; total: number }>(
        CATEGORY_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () =>
          categoryService.getAllCategories({
            page: Number(page),
            limit: Number(limit),
            search: String(search),
            is_all: Boolean(is_all),
            sort: String(sort),
            is_limited: Boolean(is_limited),
            is_active:
              is_active !== undefined && is_active !== null ? Boolean(is_active) : null,
            product_type:
              product_type !== undefined &&
              product_type !== null &&
              String(product_type).trim() !== ''
                ? (String(product_type) as GetAllCategoriesParams['product_type'])
                : null,
          }),
      );

      if (is_all) {
        res.success(result.categories.data, 'Categories fetched successfully');
      } else {
        res.paginated(
          result.categories,
          Number(page),
          Number(limit),
          Number(result.total),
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
      const { data: category } = await getOrSetDetailCache<Record<string, unknown>>(
        CATEGORY_DETAILS_CACHE_PREFIX,
        { id },
        () => categoryService.getCategoryById(Number(id)),
      );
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
      await setDetailAndInvalidateList(
        CATEGORY_DETAILS_CACHE_PREFIX,
        CATEGORY_LIST_CACHE_PREFIX,
        { id: category.id },
        category,
      );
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
      await setDetailAndInvalidateList(CATEGORY_DETAILS_CACHE_PREFIX, CATEGORY_LIST_CACHE_PREFIX, { id }, category);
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
      await deleteDetailAndInvalidateList(CATEGORY_DETAILS_CACHE_PREFIX, CATEGORY_LIST_CACHE_PREFIX, { id });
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
      await deleteManyDetailsAndInvalidateList(
        CATEGORY_DETAILS_CACHE_PREFIX,
        CATEGORY_LIST_CACHE_PREFIX,
        ids.map((categoryId) => ({ id: categoryId })),
      );
      res.success(
        result,
        `Category(s) deleted successfully (${result.count} deleted)`,
      );
    } catch (error) {
      next(error);
    }
  }
}
