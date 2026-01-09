import { NextFunction, Response } from 'express';
import { AppService } from './app.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const appService = new AppService();

export class AppController {
  async getLatestVersionByPlatform(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { platform } = req.query;

      if (!platform || (platform !== 'ANDROID' && platform !== 'WINDOWS')) {
        res.fail('Platform is required and must be either ANDROID or WINDOWS');
        return;
      }

      const latestVersion = await appService.getLatestVersionByPlatform(
        platform as 'ANDROID' | 'WINDOWS',
      );

      if (!latestVersion) {
        res.fail('No active app or version found for this platform');
        return;
      }

      res.success(latestVersion, 'Latest app version fetched successfully');
    } catch (error) {
      console.log('getLatestVersionByPlatform error:', error);
      next(error);
    }
  }
}
