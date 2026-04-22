import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbRecipesService } from './recipes.service';

const service = new FnbRecipesService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

export class FnbRecipesController {
  async listRecipes(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listRecipes(req);
      res.success(data, 'Recipes retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createRecipe(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createRecipe(req);
      res.created(row, 'Recipe created successfully');
    } catch (e) {
      next(e);
    }
  }

  async getRecipeById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getRecipeById(req, Number(req.params['id']));
      res.success(row, 'Recipe retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Recipe was not found') {
        notFound(res, 'Recipe was not found');
        return;
      }
      next(e);
    }
  }

  async updateRecipe(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateRecipe(req, Number(req.params['id']));
      res.success(row, 'Recipe updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Recipe was not found') {
        notFound(res, 'Recipe was not found');
        return;
      }
      next(e);
    }
  }

  async putRecipeItems(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.putRecipeItems(req, Number(req.params['id']));
      res.success(row, 'Recipe lines saved successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Recipe was not found') {
        notFound(res, 'Recipe was not found');
        return;
      }
      if (msg === 'Body must include lines array') {
        res.status(400).json({ success: false, message: msg });
        return;
      }
      next(e);
    }
  }
}
