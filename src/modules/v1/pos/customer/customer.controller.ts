import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { NextFunction, Response } from 'express';
import { CustomerService } from './customer.service';

const customerService = new CustomerService();

export class CustomerController {
  async search(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { mobile, email, page, limit } = req.query as {
        mobile?: string;
        email?: string;
        page?: string;
        limit?: string;
      };

      const customers = await customerService.searchCustomers(req.user, {
        mobile,
        email,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      });

      res.success(customers, 'Customers fetched successfully');
    } catch (error) {
      console.log('searchCustomers error:', error);
      next(error);
    }
  }

  async createCustomer(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body;
      const customer = await customerService.createCustomer(req.user, payload);
      res.created(customer, 'Customer created successfully');
    } catch (error) {
      console.log('createCustomer error:', error);
      next(error);
    }
  }
}
