import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { OrganiserService } from './organiser.service';

const organiserService = new OrganiserService();

export class OrganiserController {

  async loginOrganiser(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await organiserService.loginOrganiser(req);
      res.success(data, 'Organiser login successful');
    } catch (error) {
      next(error);
    }
  }

  async getOrganiserProducts(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await organiserService.getOrganiserProducts(req);
      res.success(data, 'Organiser products fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getOrganiserAnalytics(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { product_id } = req.params as { product_id: string };
      const productId = Number(product_id);
      const data = await organiserService.getOrganiserAnalytics(req, productId);
      res.success(data, 'Organiser analytics fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getOrganiserRevenue(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await organiserService.getOrganiserRevenue(req);
      res.success(data, 'Organiser revenue fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getOrganiserSales(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await organiserService.getOrganiserSales(req);
      res.success(data, 'Organiser sales fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getOrganiserChannels(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await organiserService.getOrganiserChannels(req);
      res.success(data, 'Organiser channels fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getOrganiserOccupancy(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await organiserService.getOrganiserOccupancy(req);
      res.success(data, 'Organiser occupancy fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
