import { NextFunction, Request, Response } from 'express';
import { OfferService } from './offer.service';

const offerService = new OfferService();

export class OfferController {
  async getHealth(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await offerService.getHealth();
      res.success(data, 'Offer external module is healthy');
    } catch (error) {
      next(error);
    }
  }
}
