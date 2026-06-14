import { NextFunction, Request, Response } from 'express';
import { AddonService } from './addon.service';

const addonService = new AddonService();
export class AddonController {
  async getValidReservationAddons(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await addonService.getValidReservationAddons(req);
      res.success(data, 'Valid reservation addons fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
