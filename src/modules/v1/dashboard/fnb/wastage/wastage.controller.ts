import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbWastageService } from './wastage.service';

const service = new FnbWastageService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

export class FnbWastageController {
  async listWastage(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listWastage(req);
      res.success(data, 'Wastage records retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createWastage(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createWastage(req);
      res.created(row, 'Wastage created successfully');
    } catch (e) {
      next(e);
    }
  }

  async updateWastage(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateWastage(req, Number(req.params['id']));
      res.success(row, 'Wastage updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Wastage was not found') {
        notFound(res, 'Wastage was not found');
        return;
      }
      next(e);
    }
  }

  async putWastageLines(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.putWastageLines(req, Number(req.params['id']));
      res.success(row, 'Wastage lines saved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Wastage was not found') {
        notFound(res, 'Wastage was not found');
        return;
      }
      next(e);
    }
  }

  async listGoodsReturns(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listGoodsReturns(req);
      res.success(data, 'Goods returns retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createGoodsReturn(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createGoodsReturn(req);
      res.created(row, 'Goods return created successfully');
    } catch (e) {
      next(e);
    }
  }
}
