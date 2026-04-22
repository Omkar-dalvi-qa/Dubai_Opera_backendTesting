import { NextFunction, Response } from 'express';
import { AppService } from './app.service';
import { CreateAppPayload, UpdateAppPayload } from './app.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const appService = new AppService();

export class AppController {
  async getAllApps(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { is_all, page, limit } = req.query;
      const { apps, total } = await appService.getAllApps(req.query);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(apps.data, 'Apps fetched successfully');
      } else {
        res.paginated(
          apps,
          Number(page),
          Number(limit),
          Number(total),
          'Apps fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllApps error:', error);
      next(error);
    }
  }

  async getAppById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const app = await appService.getAppById(Number(id));
      res.success(app, 'App found successfully');
    } catch (error) {
      console.log('getAppById error:', error);
      next(error);
    }
  }

  async createApp(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const appData: CreateAppPayload = req.body;
      const app = await appService.createApp(appData);
      res.created(app, 'App created successfully');
    } catch (error) {
      console.log('createApp error:', error);
      next(error);
    }
  }

  async updateApp(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const appData: UpdateAppPayload = req.body;
      const app = await appService.updateApp(Number(id), appData);
      res.success(app, 'App updated successfully');
    } catch (error) {
      console.log('updateApp error:', error);
      next(error);
    }
  }

  async deleteApp(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const app = await appService.deleteApp(Number(id));
      res.success(app, 'App deleted successfully');
    } catch (error) {
      console.log('deleteApp error:', error);
      next(error);
    }
  }
}
