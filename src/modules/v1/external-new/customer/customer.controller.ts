import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { CustomerService } from './customer.service';

const customerService = new CustomerService();

export class CustomerController {
  async upsertCustomer(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as {
        first_name: string;
        last_name: string;
        mobile: string;
        email: string;
        emaar_id: string;
      };
      const data = await customerService.upsertCustomer(req, payload);
      res.success(data, 'Customer updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async getCart(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = req.query as { emaar_id?: string; email?: string };
      const data = await customerService.getCart(req, q);
      res.success(data, 'Cart fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getBookingHistory(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = req.query as { emaar_id?: string; email?: string; type?: 'past' | 'upcoming' };
      const data = await customerService.getBookingHistory(req, q);
      res.success(data, 'Booking history fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getEventsByProductIds(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const data = await customerService.getEventsByProductIdsForDistributor(req);
      res.success(data, 'Events fetched successfully');
    } catch (error) {
      console.log('getEventsByProductIds error:', error);
      next(error);
    }
  }
}
