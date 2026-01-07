import { Response } from 'express';
import { AppService } from './app.service';
import { CreateAppPayload, UpdateAppPayload } from './app.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const appService = new AppService();

export class AppController {
  async getAllApps(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { is_all, page, limit } = req.query;
      const { apps, total } = await appService.getAllApps(req.query);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(apps.data, 'Apps fetched successfully');
      } else {
        res.paginated(apps, Number(page), Number(limit), Number(total), 'Apps fetched successfully');
      }
    } catch (error) {
      console.log('getAllApps error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getAppById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const app = await appService.getAppById(Number(id));
      res.success(app, 'App found successfully');
    } catch (error) {
      console.log('getAppById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createApp(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const appData: CreateAppPayload = req.body;
      const app = await appService.createApp(appData);
      res.created(app, 'App created successfully');
    } catch (error) {
      console.log('createApp error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateApp(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const appData: UpdateAppPayload = req.body;
      const app = await appService.updateApp(Number(id), appData);
      res.success(app, 'App updated successfully');
    } catch (error) {
      console.log('updateApp error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteApp(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const app = await appService.deleteApp(Number(id));
      res.success(app, 'App deleted successfully');
    } catch (error) {
      console.log('deleteApp error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

