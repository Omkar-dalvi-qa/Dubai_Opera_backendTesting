import type { NextFunction, Request, Response } from 'express';
import { InternalDataService } from './internal-data.service';

export class InternalDataController {
  private readonly service = new InternalDataService();

  async getPublishedEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await this.service.getPublishedEvents(req.query as Record<string, unknown>);
      res.success(data, 'Published events fetched');
    } catch (err) {
      next(err);
    }
  }

  async getBookingRecords(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await this.service.getBookingRecords(req.query as Record<string, unknown>);
      res.success(data, 'Booking records fetched');
    } catch (err) {
      next(err);
    }
  }

  async getCustomers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await this.service.getCustomers(req.query as Record<string, unknown>);
      res.success(data, 'Customers fetched');
    } catch (err) {
      next(err);
    }
  }
}
