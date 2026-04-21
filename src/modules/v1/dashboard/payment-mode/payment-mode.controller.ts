import { NextFunction, Response } from 'express';

import { PaymentModeService } from './payment-mode.service';
import { CreatePaymentModePayload, UpdatePaymentModePayload } from './payment-mode.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  deleteDetailAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const paymentModeService = new PaymentModeService();
const PAYMENT_MODE_LIST_CACHE_PREFIX = 'payment-modes:list:';
const PAYMENT_MODE_DETAILS_CACHE_PREFIX = 'payment-modes:detail:';

export class PaymentModeController {
  async getAllPaymentModes(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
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
      const { data: result } = await getOrSetListCache<{ paymentModes: any; total: number }>(
        PAYMENT_MODE_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => paymentModeService.getAllPaymentModes({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: is_active !== undefined && is_active !== null ? Boolean(is_active) : null,
      }),
      );

      if (is_all) {
        res.success(result.paymentModes.data, 'Payment modes fetched successfully');
      } else {
        res.paginated(
          result.paymentModes,
          Number(page),
          Number(limit),
          Number(result.total),
          'Payment modes fetched successfully',
        );
      }
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async getPaymentModeById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const { data: paymentMode } = await getOrSetDetailCache<Record<string, unknown>>(
        PAYMENT_MODE_DETAILS_CACHE_PREFIX,
        { id },
        () => paymentModeService.getPaymentModeById(Number(id)),
      );
      res.success(paymentMode, 'Payment mode found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createPaymentMode(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreatePaymentModePayload = req.body;
      const paymentMode = await paymentModeService.createPaymentMode(payload);
      await setDetailAndInvalidateList(
        PAYMENT_MODE_DETAILS_CACHE_PREFIX,
        PAYMENT_MODE_LIST_CACHE_PREFIX,
        { id: paymentMode.id },
        paymentMode,
      );
      res.created(paymentMode, 'Payment mode created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updatePaymentMode(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdatePaymentModePayload = req.body;
      const paymentMode = await paymentModeService.updatePaymentMode(Number(id), payload);
      await setDetailAndInvalidateList(
        PAYMENT_MODE_DETAILS_CACHE_PREFIX,
        PAYMENT_MODE_LIST_CACHE_PREFIX,
        { id },
        paymentMode,
      );
      res.success(paymentMode, 'Payment mode updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deletePaymentMode(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const paymentMode = await paymentModeService.deletePaymentMode(Number(id));
      await deleteDetailAndInvalidateList(PAYMENT_MODE_DETAILS_CACHE_PREFIX, PAYMENT_MODE_LIST_CACHE_PREFIX, { id });
      res.success(paymentMode, 'Payment mode deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
