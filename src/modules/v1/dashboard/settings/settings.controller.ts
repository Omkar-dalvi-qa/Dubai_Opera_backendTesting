import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { SettingsService } from './settings.service';
import { Request, Response, NextFunction } from 'express';

const settingsService = new SettingsService();

export class SettingsController {
  getSettings = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const settings = await settingsService.getSettings();
      res.success(settings, 'Settings fetched successfully');
    } catch (error: any) {
      console.log('getSettings error', error);
      next(error);
    }
  };

  updateSettings = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const updated = await settingsService.updateSettings(req);
      res.success(updated, 'Settings updated successfully');
    } catch (error: any) {
      console.log('updateSettings error', error);
      next(error);
    }
  };
}
