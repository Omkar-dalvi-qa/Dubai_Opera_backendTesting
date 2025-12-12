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
}
