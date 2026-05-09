import { NextFunction, Request, Response } from 'express';
import { AddonService } from './addon.service';

const addonService = new AddonService();

export class AddonController {
  async getHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await addonService.getHealth();
      res.success(data, 'Addon external module is healthy');
    } catch (error) {
      next(error);
    }
  }
}
