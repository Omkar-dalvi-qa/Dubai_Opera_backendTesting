import { Request, Response } from 'express';

import { CategoryService } from './categories.service';
import { CategoryPayload, UpdateCategoryPayload } from './categories.types';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';

const categoryService = new CategoryService();

export class CategoryController {
  async getAllCategories(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      const { categories, total } = await categoryService.getAllCategories({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
      });

      paginatedResponse(
        res,
        categories,
        Number(page),
        Number(limit),
        Number(total),
        'Categories fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getCategoryById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const category = await categoryService.getCategoryById(String(id));
      successResponse(res, category, 'Category found successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async createCategory(req: Request, res: Response): Promise<void> {
    try {
      const payload: CategoryPayload = req.body;
      const category = await categoryService.createCategory(payload);
      createdResponse(res, category, 'Category created successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async updateCategory(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateCategoryPayload = req.body;
      const category = await categoryService.updateCategory(String(id), payload);
      successResponse(res, category, 'Category updated successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async deleteCategory(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const category = await categoryService.deleteCategory(String(id));
      successResponse(res, category, 'Category deleted successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }
}

