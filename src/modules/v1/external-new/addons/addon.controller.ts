import { NextFunction, Response } from 'express';
import { ExternalRequest } from '@/middleware/externalAuth';
import { AddonService } from './addon.service';
import type {
  PostCheckoutAddonsCheckoutPayload,
  PostCheckoutAddonsReservePayload,
} from './addon.types';

const addonService = new AddonService();

export class AddonController {
  async getValidReservationAddons(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const data = await addonService.getValidReservationAddons(req);
      res.success(data, 'Valid reservation addons fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getAddonsByOrderId(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { order_id } = req.params as { order_id: string };
      const data = await addonService.getAddonsByOrderId(req, order_id);
      res.success(data, 'Valid reservation addons fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async reservePostCheckoutAddons(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_id } = req.params as { order_id: string };
      const payload = req.body as PostCheckoutAddonsReservePayload;
      const result = await addonService.reservePostCheckoutAddons(req, order_id, payload);
      res.success(result, 'Add-on amount calculated');
    } catch (error) {
      next(error);
    }
  }

  async checkoutPostCheckoutAddons(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_id } = req.params as { order_id: string };
      const payload = req.body as PostCheckoutAddonsCheckoutPayload;
      const result = await addonService.checkoutPostCheckoutAddons(req, order_id, payload);
      res.success(result, 'Add-ons paid and applied successfully');
    } catch (error) {
      next(error);
    }
  }
}
