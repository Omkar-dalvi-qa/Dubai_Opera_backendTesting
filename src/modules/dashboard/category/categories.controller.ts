import { Request, Response } from 'express';

import { CategoryService } from './categories.service';
import { CategoryPayload, UpdateCategoryPayload } from './categories.types';

const categoryService = new CategoryService();

export class CategoryController {
  async getAllCategories(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
      } = req.query;

      const { categories, total } = await categoryService.getAllCategories({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      });

      if (is_all) {
        res.success(
          categories.data,
          'Categories fetched successfully'
        )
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getCategoryById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const category = await categoryService.getCategoryById(String(id));
      res.success(category, 'Category found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createCategory(req: Request, res: Response): Promise<void> {
    try {
      const payload: CategoryPayload = req.body;
      const category = await categoryService.createCategory(payload);
      res.created(category, 'Category created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateCategory(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateCategoryPayload = req.body;
      const category = await categoryService.updateCategory(String(id), payload);
      res.success(category, 'Category updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteCategory(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const category = await categoryService.deleteCategory(String(id));
      res.success(category, 'Category deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

