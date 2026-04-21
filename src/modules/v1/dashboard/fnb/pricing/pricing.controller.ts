import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbPricingService } from './pricing.service';

const service = new FnbPricingService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

function badRequest(res: Response, message: string): void {
  res.status(400).json({ success: false, message });
}

export class FnbPricingController {
  async updateCostPrice(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateCostPrice(req, Number(req.params['id']));
      res.success(row, 'Cost price updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Cost price was not found') {
        notFound(res, 'Cost price was not found');
        return;
      }
      next(e);
    }
  }

  async listRateCards(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listRateCards(req);
      res.success(data, 'Rate cards retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createRateCard(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createRateCard(req);
      res.created(row, 'Rate card created successfully');
    } catch (e) {
      next(e);
    }
  }

  async updateRateCard(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateRateCard(req, Number(req.params['id']));
      res.success(row, 'Rate card updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Rate card was not found') {
        notFound(res, 'Rate card was not found');
        return;
      }
      next(e);
    }
  }

  async putRateCardSplits(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.putRateCardSplits(req, Number(req.params['id']));
      res.success(data, 'Rate card splits saved successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Rate card was not found') {
        notFound(res, msg);
        return;
      }
      if (msg === 'Body must include rows array') {
        badRequest(res, msg);
        return;
      }
      next(e);
    }
  }

  async listPrices(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listPrices(req);
      res.success(data, 'Prices retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createPrice(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createPrice(req);
      res.created(row, 'Price created successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Item was not found' || msg === 'Rate card was not found') {
        notFound(res, msg ?? 'Not found');
        return;
      }
      next(e);
    }
  }

  async updatePrice(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updatePrice(req, Number(req.params['id']));
      res.success(row, 'Price updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Price was not found') {
        notFound(res, 'Price was not found');
        return;
      }
      next(e);
    }
  }

  async getPriceAdditions(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.getPriceAdditions(req, Number(req.params['id']));
      res.success(data, 'Price additions retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Price was not found') {
        notFound(res, 'Price was not found');
        return;
      }
      next(e);
    }
  }

  async putPriceAdditions(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.putPriceAdditions(req, Number(req.params['id']));
      res.success(data, 'Price additions saved successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Price was not found') {
        notFound(res, msg);
        return;
      }
      if (msg === 'Body must include rows array') {
        badRequest(res, msg);
        return;
      }
      next(e);
    }
  }

  async listDynamicPricing(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listDynamicPricing(req);
      res.success(data, 'Dynamic pricing rules retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createDynamicPricing(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createDynamicPricing(req);
      res.created(row, 'Dynamic pricing rule created successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Item was not found') {
        notFound(res, 'Item was not found');
        return;
      }
      next(e);
    }
  }

  async updateDynamicPricing(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateDynamicPricing(req, Number(req.params['id']));
      res.success(row, 'Dynamic pricing rule updated successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Dynamic pricing rule was not found' || msg === 'Item was not found') {
        notFound(res, msg ?? 'Not found');
        return;
      }
      next(e);
    }
  }
}
