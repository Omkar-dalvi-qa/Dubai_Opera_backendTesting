import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { MasterService } from './master.service';

const masterService = new MasterService();

export class MasterController {
  async getAllEventCategories(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await masterService.getAllEventCategories(req);
      res.success(data, 'Event categories fetched successfully');
    } catch (error) {
      next(error);
    }
  }

    async getAllEventScreens(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
      try {
        const data = await masterService.getAllEventScreens(req);
        res.success(data, 'Event screens fetched successfully');
      } catch (error) {
        next(error);
      }
    }

    async getAllEventSeasons(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
      try {
        const data = await masterService.getAllEventSeasons(req);
        res.success(data, 'Event screens fetched successfully');
      } catch (error) {
        next(error);
      }
    }
    async getAllEventSeries(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
      try {
        const data = await masterService.getAllEventSeries(req);
        res.success(data, 'Event screens fetched successfully');
      } catch (error) {
        next(error);
      }
    }

  async getAllPaymentModes(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await masterService.getAllPaymentModes(req);
      res.success(data, 'Payment modes fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
