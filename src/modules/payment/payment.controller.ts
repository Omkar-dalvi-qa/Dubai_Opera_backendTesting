import type { NextFunction, Request, Response } from 'express';
import { PaymentService } from './payment.service';

export class PaymentController {
  private readonly service = new PaymentService();

  async createToken(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await this.service.createJwtToken();
      res.success(data, 'Token created');
    } catch (err) {
      next(err);
    }
  }

  async initiate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await this.service.initiatePayment(req.body as Record<string, unknown>);
      res.success(data, 'Payment initiated');
    } catch (err) {
      next(err);
    }
  }

  async getStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await this.service.getPaymentStatus(req.body as Record<string, unknown>);
      res.success(data, 'Payment status fetched');
    } catch (err) {
      next(err);
    }
  }
}

