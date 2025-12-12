import { Response } from 'express';
import { VoucherPromotionService } from './voucher-promotion.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const voucherPromotionService = new VoucherPromotionService();

export class VoucherPromotionController {
  async getOffers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { reservation_id } = req.params;

      const { offers } = await voucherPromotionService.getOffers(
        {
          reservation_id: Number(reservation_id),
        },
        req.user,
      );

      res.success(offers, 'Offers fetched successfully');
    } catch (error: any) {
      res.fail(error.message || 'Failed to fetch offers', 500);
    }
  }

  async applyVoucher(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { reservation_id } = req.params;

      const result = await voucherPromotionService.applyVoucher(
        {
          reservation_id: Number(reservation_id),
          voucher_id: req.body.voucher_id,
          voucher_code: req.body.voucher_code,
          product_id: req.body.product_id,
        },
        req.user,
      );

      res.success(result, result.message);
    } catch (error: any) {
      res.fail(error.message || 'Failed to apply voucher', 500);
    }
  }

  async removeVoucher(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { reservation_id } = req.params;

      const result = await voucherPromotionService.removeVoucher(
        {
          reservation_id: Number(reservation_id),
        },
        req.user,
      );

      res.success(result, result.message);
    } catch (error: any) {
      res.fail(error.message || 'Failed to remove voucher', 500);
    }
  }
}
