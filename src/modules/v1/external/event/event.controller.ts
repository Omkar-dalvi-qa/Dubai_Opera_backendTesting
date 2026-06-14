import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { MasterService } from './event.service';

const masterService = new MasterService();

export class MasterController {
 

  async getAllEventSeries(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await masterService.getAllEventSeries(req);
      res.success(data, 'Event series fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getSeriesBySlug(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const data = await masterService.getSeriesBySlug(req, slug);
      res.success(data, 'Event series fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getAllEventSeasons(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await masterService.getAllEventSeasons(req);
      res.success(data, 'Event seasons fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getSeasonBySlug(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const data = await masterService.getSeasonBySlug(req, slug);
      res.success(data, 'Event season fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
