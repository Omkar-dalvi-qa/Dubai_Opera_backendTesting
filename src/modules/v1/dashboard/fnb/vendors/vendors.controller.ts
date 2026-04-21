import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbVendorsService } from './vendors.service';

const service = new FnbVendorsService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

export class FnbVendorsController {
  async listVendors(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listVendors(req);
      res.success(data, 'Vendors retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createVendor(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createVendor(req);
      res.created(row, 'Vendor created successfully');
    } catch (e) {
      next(e);
    }
  }

  async getVendorById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getVendorById(req, Number(req.params['id']));
      res.success(row, 'Vendor retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Vendor was not found') {
        notFound(res, 'Vendor was not found');
        return;
      }
      next(e);
    }
  }

  async updateVendor(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateVendor(req, Number(req.params['id']));
      res.success(row, 'Vendor updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Vendor was not found') {
        notFound(res, 'Vendor was not found');
        return;
      }
      next(e);
    }
  }

  async listRawMaterialVendors(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listRawMaterialVendors(req);
      res.success(data, 'Raw material vendor links retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createRawMaterialVendor(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createRawMaterialVendor(req);
      res.created(row, 'Raw material vendor link created successfully');
    } catch (e) {
      next(e);
    }
  }

  async updateRawMaterialVendor(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateRawMaterialVendor(req, Number(req.params['id']));
      res.success(row, 'Raw material vendor link updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Raw material vendor link was not found') {
        notFound(res, 'Raw material vendor link was not found');
        return;
      }
      next(e);
    }
  }

  async listVendorRates(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listVendorRates(req);
      res.success(data, 'Vendor rates retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createVendorRate(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createVendorRate(req);
      res.created(row, 'Vendor rate created successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Raw material vendor link was not found') {
        notFound(res, 'Raw material vendor link was not found');
        return;
      }
      next(e);
    }
  }

  async updateVendorRate(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateVendorRate(req, Number(req.params['id']));
      res.success(row, 'Vendor rate updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Vendor rate was not found') {
        notFound(res, 'Vendor rate was not found');
        return;
      }
      next(e);
    }
  }
}
