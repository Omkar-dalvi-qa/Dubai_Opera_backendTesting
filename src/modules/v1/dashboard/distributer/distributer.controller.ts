import type { Response, NextFunction } from 'express';

import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { DistributerService } from './distributer.service';
import type { DistributorPayload } from './distributer.types';

const distributerService = new DistributerService();

export class DistributerController {
  async getAll(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit = 10 } = req.query;
      const { data, total } = await distributerService.getAll(req.query);

      const isAll = String(req.query['is_all']) === 'true';
      console.log('data====>', isAll);
      if (isAll) {
        res.success(data, 'Distributers fetched successfully');
      } else {
        res.paginated(
          data,
          Number(page),
          Number(limit),
          Number(total),
          'Distributers fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const distributor = await distributerService.getById(Number(id));
      res.success(distributor, 'Distributer fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: DistributorPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const distributor = await distributerService.create(payload, organization_id);
      res.created(distributor, 'Distributer created successfully');
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: DistributorPayload = req.body;
      const distributor = await distributerService.update(Number(id), payload);
      res.success(distributor, 'Distributer updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const distributor = await distributerService.delete(Number(id));
      res.success(distributor, 'Distributer deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteBulk(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await distributerService.deleteBulk(ids);
      res.success(result, `Distributer(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      next(error);
    }
  }
}
