import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbInventoryService } from './inventory.service';

const service = new FnbInventoryService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

export class FnbInventoryController {
  async listStores(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listStores(req);
      res.success(data, 'Stores retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createStore(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createStore(req);
      res.created(row, 'Store created successfully');
    } catch (e) {
      next(e);
    }
  }

  async updateStore(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateStore(req, Number(req.params['id']));
      res.success(row, 'Store updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Store was not found') {
        notFound(res, 'Store was not found');
        return;
      }
      next(e);
    }
  }

  async listStock(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listStock(req);
      res.success(data, 'Stock retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async updateStock(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateStock(req, Number(req.params['id']));
      res.success(row, 'Stock updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Stock row was not found') {
        notFound(res, 'Stock row was not found');
        return;
      }
      next(e);
    }
  }

  async listStockIn(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listStockIn(req);
      res.success(data, 'Stock-in retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createStockIn(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createStockIn(req);
      res.created(row, 'Stock-in created successfully');
    } catch (e) {
      next(e);
    }
  }

  async updateStockIn(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateStockIn(req, Number(req.params['id']));
      res.success(row, 'Stock-in updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Stock-in row was not found') {
        notFound(res, 'Stock-in row was not found');
        return;
      }
      next(e);
    }
  }

  async listTransferStockLogs(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listTransferStockLogs(req);
      res.success(data, 'Transfer stock logs retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createTransferStock(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createTransferStock(req);
      res.created(row, 'Transfer recorded successfully');
    } catch (e) {
      next(e);
    }
  }

  async createPhysicalStock(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createPhysicalStock(req);
      res.created(row, 'Physical stock snapshot created successfully');
    } catch (e) {
      next(e);
    }
  }

  async listStockLogs(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listStockLogs(req);
      res.success(data, 'Stock logs retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async listStockDeductionLogs(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listStockDeductionLogs(req);
      res.success(data, 'Stock deduction logs retrieved successfully');
    } catch (e) {
      next(e);
    }
  }
}
