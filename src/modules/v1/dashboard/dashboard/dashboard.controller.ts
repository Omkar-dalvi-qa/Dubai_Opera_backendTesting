import { NextFunction, Response } from 'express';
import { DashboardService } from './dashboard.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const dashboardService = new DashboardService();

export class DashboardController {
  async getDashboardFiltersData(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await dashboardService.getDashboardFiltersData(req.query as any, req.user);

      res.success(result, 'Dashboard filter data fetched successfully');

    } catch (error) {
      console.log('getDashboardFiltersData error:', error);
      next(error);
    }
  }
  async getDashboardData(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await dashboardService.getDashboardData(req.query as any, req.user);

      res.success(result, 'Dashboard data fetched successfully');
      
    } catch (error) {
      console.log('getDashboardData error:', error);
      next(error);
    }
  }
}
