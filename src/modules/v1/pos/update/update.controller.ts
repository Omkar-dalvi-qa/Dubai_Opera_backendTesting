import { NextFunction, Request, Response } from 'express';
import { UpdateService } from './update.service';

const updateService = new UpdateService();

export class UpdateController {
  async getUpdateManifest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const manifest = await updateService.getUpdateManifest(req);
      res.success(manifest, 'Update manifest fetched successfully');
    } catch (error) {
      console.error('getUpdateManifest error:', error);
      const message =
        error instanceof Error ? error.message : 'Failed to fetch update manifest';

      if (message.includes('No MSI asset') || message.includes('No GitHub release')) {
        res.fail(message, 404);
        return;
      }

      if (message.includes('authentication failed') || message.includes('GITHUB_PAT_KEY')) {
        res.fail(message, 502);
        return;
      }

      next(error);
    }
  }

  async downloadLatestMsi(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await updateService.streamLatestMsi(res);
    } catch (error) {
      console.error('downloadLatestMsi error:', error);

      if (res.headersSent) {
        next(error);
        return;
      }

      const message =
        error instanceof Error ? error.message : 'Failed to download MSI update';

      if (message.includes('No MSI asset') || message.includes('No GitHub release')) {
        res.fail(message, 404);
        return;
      }

      if (message.includes('authentication failed') || message.includes('GITHUB_PAT_KEY')) {
        res.fail(message, 502);
        return;
      }

      next(error);
    }
  }
}
