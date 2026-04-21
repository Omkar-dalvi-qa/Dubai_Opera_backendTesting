import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbModifiersService } from './modifiers.service';

const service = new FnbModifiersService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

export class FnbModifiersController {
  async listModifierCategories(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listModifierCategories(req);
      res.success(data, 'Modifier categories retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createModifierCategory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createModifierCategory(req);
      res.created(row, 'Modifier category created successfully');
    } catch (e) {
      next(e);
    }
  }

  async getModifierCategoryById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getModifierCategoryById(req, Number(req.params['id']));
      res.success(row, 'Modifier category retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Modifier category was not found') {
        notFound(res, 'Modifier category was not found');
        return;
      }
      next(e);
    }
  }

  async updateModifierCategory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateModifierCategory(req, Number(req.params['id']));
      res.success(row, 'Modifier category updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Modifier category was not found') {
        notFound(res, 'Modifier category was not found');
        return;
      }
      next(e);
    }
  }
}
