import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbCatalogService } from './catalog.service';

const service = new FnbCatalogService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

export class FnbCatalogController {
  async listFoodCategories(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listFoodCategories(req);
      res.success(data, 'Food categories retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createFoodCategory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createFoodCategory(req);
      res.created(row, 'Food category created successfully');
    } catch (e) {
      next(e);
    }
  }

  async getFoodCategoryById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getFoodCategoryById(req, Number(req.params['id']));
      res.success(row, 'Food category retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Food category was not found') {
        notFound(res, 'Food category was not found');
        return;
      }
      next(e);
    }
  }

  async updateFoodCategory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateFoodCategory(req, Number(req.params['id']));
      res.success(row, 'Food category updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Food category was not found') {
        notFound(res, 'Food category was not found');
        return;
      }
      next(e);
    }
  }

  async getFoodCategoryContent(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.getFoodCategoryContent(req, Number(req.params['id']));
      res.success(data, 'Food category content retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Food category was not found') {
        notFound(res, 'Food category was not found');
        return;
      }
      next(e);
    }
  }

  async putFoodCategoryContent(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.putFoodCategoryContent(req, Number(req.params['id']));
      res.success(data, 'Food category content saved successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Food category was not found') {
        notFound(res, 'Food category was not found');
        return;
      }
      if (msg === 'Body must include rows array') {
        res.status(400).json({ success: false, message: msg });
        return;
      }
      next(e);
    }
  }

  async listStations(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listStations(req);
      res.success(data, 'Stations retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createStation(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createStation(req);
      res.created(row, 'Station created successfully');
    } catch (e) {
      next(e);
    }
  }

  async getStationById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getStationById(req, Number(req.params['id']));
      res.success(row, 'Station retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Station was not found') {
        notFound(res, 'Station was not found');
        return;
      }
      next(e);
    }
  }

  async updateStation(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateStation(req, Number(req.params['id']));
      res.success(row, 'Station updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Station was not found') {
        notFound(res, 'Station was not found');
        return;
      }
      next(e);
    }
  }

  async listVipPrograms(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listVipPrograms(req);
      res.success(data, 'VIP programs retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createVipProgram(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createVipProgram(req);
      res.created(row, 'VIP program created successfully');
    } catch (e) {
      next(e);
    }
  }

  async getVipProgramById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getVipProgramById(req, Number(req.params['id']));
      res.success(row, 'VIP program retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'VIP program was not found') {
        notFound(res, 'VIP program was not found');
        return;
      }
      next(e);
    }
  }

  async updateVipProgram(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateVipProgram(req, Number(req.params['id']));
      res.success(row, 'VIP program updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'VIP program was not found') {
        notFound(res, 'VIP program was not found');
        return;
      }
      next(e);
    }
  }
}
