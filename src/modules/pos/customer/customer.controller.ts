import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { Response } from 'express';
import { CustomerService } from './customer.service';

const customerService = new CustomerService();

export class CustomerController {
  async search(req: AuthenticatedRequest, res: Response): Promise<void> {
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

