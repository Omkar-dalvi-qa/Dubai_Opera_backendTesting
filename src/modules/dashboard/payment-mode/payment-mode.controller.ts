import { Response } from 'express';

import { PaymentModeService } from './payment-mode.service';
import { CreatePaymentModePayload, UpdatePaymentModePayload } from './payment-mode.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const paymentModeService = new PaymentModeService();

export class PaymentModeController {
  async getAllPaymentModes(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        is_active,
      } = req.query;

      const { paymentModes, total } = await paymentModeService.getAllPaymentModes({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: is_active !== undefined && is_active !== null ? Boolean(is_active) : null,
      });

      if (is_all) {
        res.success(paymentModes.data, 'Payment modes fetched successfully');
      } else {
        res.paginated(
          paymentModes,
          Number(page),
          Number(limit),
          Number(total),
          'Payment modes fetched successfully',
        );
      }
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getPaymentModeById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const paymentMode = await paymentModeService.getPaymentModeById(String(id));
      res.success(paymentMode, 'Payment mode found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createPaymentMode(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload: CreatePaymentModePayload = req.body;
      const paymentMode = await paymentModeService.createPaymentMode(payload);
      res.created(paymentMode, 'Payment mode created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updatePaymentMode(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdatePaymentModePayload = req.body;
      const paymentMode = await paymentModeService.updatePaymentMode(String(id), payload);
      res.success(paymentMode, 'Payment mode updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deletePaymentMode(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const paymentMode = await paymentModeService.deletePaymentMode(String(id));
      res.success(paymentMode, 'Payment mode deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

