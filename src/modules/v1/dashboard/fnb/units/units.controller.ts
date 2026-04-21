import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbUnitsService } from './units.service';

const service = new FnbUnitsService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

export class FnbUnitsController {
  async listUnitsOfMeasurement(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listUnitsOfMeasurement(req);
      res.success(data, 'Units of measurement retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createUnitOfMeasurement(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createUnitOfMeasurement(req);
      res.created(row, 'Unit of measurement created successfully');
    } catch (e) {
      next(e);
    }
  }

  async updateUnitOfMeasurement(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateUnitOfMeasurement(req, Number(req.params['id']));
      res.success(row, 'Unit of measurement updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Unit of measurement was not found') {
        notFound(res, 'Unit of measurement was not found');
        return;
      }
      next(e);
    }
  }

  async listUnitConversions(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listUnitConversions(req);
      res.success(data, 'Unit conversions retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createUnitConversion(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createUnitConversion(req);
      res.created(row, 'Unit conversion created successfully');
    } catch (e) {
      next(e);
    }
  }

  async updateUnitConversion(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateUnitConversion(req, Number(req.params['id']));
      res.success(row, 'Unit conversion updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Unit conversion was not found') {
        notFound(res, 'Unit conversion was not found');
        return;
      }
      next(e);
    }
  }
}
