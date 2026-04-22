import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbRawMaterialsService } from './raw-materials.service';

const service = new FnbRawMaterialsService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

export class FnbRawMaterialsController {
  async listRawMaterialCategories(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listRawMaterialCategories(req);
      res.success(data, 'Raw material categories retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createRawMaterialCategory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createRawMaterialCategory(req);
      res.created(row, 'Raw material category created successfully');
    } catch (e) {
      next(e);
    }
  }

  async getRawMaterialCategoryById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getRawMaterialCategoryById(req, Number(req.params['id']));
      res.success(row, 'Raw material category retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Raw material category was not found') {
        notFound(res, 'Raw material category was not found');
        return;
      }
      next(e);
    }
  }

  async updateRawMaterialCategory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateRawMaterialCategory(req, Number(req.params['id']));
      res.success(row, 'Raw material category updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Raw material category was not found') {
        notFound(res, 'Raw material category was not found');
        return;
      }
      next(e);
    }
  }

  async listRawMaterials(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listRawMaterials(req);
      res.success(data, 'Raw materials retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createRawMaterial(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createRawMaterial(req);
      res.created(row, 'Raw material created successfully');
    } catch (e) {
      next(e);
    }
  }

  async getRawMaterialById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getRawMaterialById(req, Number(req.params['id']));
      res.success(row, 'Raw material retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Raw material was not found') {
        notFound(res, 'Raw material was not found');
        return;
      }
      next(e);
    }
  }

  async updateRawMaterial(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateRawMaterial(req, Number(req.params['id']));
      res.success(row, 'Raw material updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Raw material was not found') {
        notFound(res, 'Raw material was not found');
        return;
      }
      next(e);
    }
  }

  async getUomFromRawMaterial(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getUomFromRawMaterial(req, Number(req.params['id']));
      res.success(row, 'Default UOM resolved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Raw material was not found') {
        notFound(res, 'Raw material was not found');
        return;
      }
      next(e);
    }
  }
}
