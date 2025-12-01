import { Request, Response } from 'express';

import { CategoryService } from './categories.service';
import { CreateCategoryPayload, UpdateCategoryPayload } from './categories.types';

const categoryService = new CategoryService();

export class CategoryController {
  async getAllCategories(req: Request, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query
    try {
      // const { categories, total } = await categoryService.getAllCategories(req.query);

      const isAll = String(is_all) === "true";
      if (isAll) {
        res.success(
          // categories.data,
          {},
          'Categories fetched successfully'
        )
      } else {
        res.paginated(
          // categories,
          {},
          Number(page),
          Number(limit),
          // Number(total),
          0,
          'Categories fetched successfully',
        );
      }
    } catch (error) {
      console.log("getAllCategories error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getCategoryById(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const category = await categoryService.getCategoryById(String(id));
      res.success(category, 'Category found successfully');
    } catch (error) {
      console.log("getCategoryById error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createCategory(req: Request, res: Response) {
    try {
      const categoryData: CreateCategoryPayload = req.body;
      const category = await categoryService.createCategory(categoryData);
      res.created(category, 'Category created successfully');
    } catch (error) {
      console.log("createCategory error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateCategory(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const categoryData: UpdateCategoryPayload = req.body;
      const category = await categoryService.updateCategory(String(id), categoryData);
      res.success(category, 'Category updated successfully');
    } catch (error) {
      console.log("updateCategory error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteCategory(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const category = await categoryService.deleteCategory(String(id));
      res.success(category, 'Category deleted successfully');
    } catch (error) {
      console.log("deleteCategory error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

