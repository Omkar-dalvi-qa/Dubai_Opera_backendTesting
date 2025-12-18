import type { Response } from 'express';

import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { DistributerService } from './distributer.service';
import type { DistributorPayload } from './distributer.types';

const distributerService = new DistributerService();

export class DistributerController {
  async getAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { page = 1, limit = 10 } = req.query;
      const { data, total } = await distributerService.getAll(req.query);

      const isAll = String(req.query['is_all']) === 'true';
      if (isAll) {
        res.success(data, 'Distributers fetched successfully');
      } else {
        res.paginated(
          {
            pageHeader: {
              title: 'Distributers',
              key: 'distributers',
              showSearch: true,
              showAdd: true,
              addType: 'page',
              showDateRangeFilter: false,
              filterBy: [],
            },
            tableHeader: [
              { key: 'name', title: 'Name', type: 'text', sortable: true },
              { key: 'location', title: 'Location', type: 'text', sortable: false },
              { key: 'contact_name', title: 'Contact', type: 'text', sortable: false },
            ],
            data,
          },
          Number(page),
          Number(limit),
          Number(total),
          'Distributers fetched successfully',
        );
      }
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const distributor = await distributerService.getById(String(id));
      res.success(distributor, 'Distributer fetched successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload: DistributorPayload = req.body;
      const distributor = await distributerService.create(payload);
      res.created(distributor, 'Distributer created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: DistributorPayload = req.body;
      const distributor = await distributerService.update(String(id), payload);
      res.success(distributor, 'Distributer updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async delete(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const distributor = await distributerService.delete(String(id));
      res.success(distributor, 'Distributer deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
