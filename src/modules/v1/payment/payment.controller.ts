import type { NextFunction, Request, Response } from 'express';
import { isUpgAddonCallbackOrderId, PaymentService } from './payment.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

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

  async initiateRedirect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as Record<string, unknown>;
      const { jwt_token } = await this.service.createJwtToken();
      const data = await this.service.initiateRedirectPayment({ ...payload, jwt_token });
      res.success(data, 'Payment redirect initiated');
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

  async upgPayment(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const reservationId = String(req.params['reservation_id'] ?? '').trim();
      if (!reservationId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reservationId)) {
        res.fail('reservation_id must be a valid UUID', 400);
        return;
      }
      const data = await this.service.upgPaymentForReservation(req, reservationId, {
        customer_name: (req.body as any)?.customer_name,
        email: (req.body as any)?.email,
        phone: (req.body as any)?.phone,
        payment_mode_id: (req.body as any)?.payment_mode_id,
        user_id: req.user?.id,
        encrypted_card: (req.body as any)?.encrypted_upg ?? (req.body as any)?.encrypted_card,
        channel: 'pos',
      });
      res.success(data, 'Payment initiated');
    } catch (err) {
      next(err);
    }
  }

  async callback(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const orderId = typeof req.query['OrderId'] === 'string' ? req.query['OrderId'] : '';
      if (isUpgAddonCallbackOrderId(orderId)) {
        await this.service.handleUpgAddonCallback(req, res);
        return;
      }
      await this.service.handleUpgCallback(req, res);
    } catch (err) {
      next(err);
    }
  }

  async validatePayLaterLink(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reservationId = String(req.params['reservation_id'] ?? '').trim();
      if (!reservationId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reservationId)) {
        res.fail('reservation_id must be a valid UUID', 400);
        return;
      }
      const data = await this.service.validatePayLaterLink(reservationId);
      res.success(data, 'Pay later link is valid');
    } catch (err) {
      next(err);
    }
  }

  async redirectPayLaterLink(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reservationId = String(req.params['reservation_id'] ?? '').trim();
      const token =
        typeof req.query['token'] === 'string' && req.query['token'].trim() !== ''
          ? String(req.query['token']).trim()
          : undefined;
      if (!reservationId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reservationId)) {
        res.fail('reservation_id must be a valid number', 400);
        return;
      }
      const url = await this.service.getPayLaterRedirectUrl(reservationId, token);
      res.redirect(302, url);
    } catch (err) {
      next(err);
    }
  }
}
