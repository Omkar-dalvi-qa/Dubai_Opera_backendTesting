import { NextFunction, Response } from 'express';
import { VoucherPromotionService } from './voucher-promotion.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const voucherPromotionService = new VoucherPromotionService();

export class VoucherPromotionController {
  async listBanks(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const banks = await voucherPromotionService.listBanks();
      res.success(banks, 'Banks fetched successfully');
    } catch (error: any) {
      next(error);
    }
  }

  async getOffersByBankAndCard(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const grouped = await voucherPromotionService.getOffersByBankAndCard(
        {
          bank_id: Number(req.body.bank_id),
          card_first6: String(req.body.card_first6).trim(),
          card_last4: String(req.body.card_last4).trim(),
        },
        req.user,
      );
      res.success(grouped, 'Offers fetched successfully');
    } catch (error: any) {
      next(error);
    }
  }

  async getOffers(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reservation_id } = req.params;

      const groupedOffers = await voucherPromotionService.getOffers(
        {
          reservation_id: Number(reservation_id),
        },
        req.user,
        req.posSession
      );

      res.success(groupedOffers, 'Offers fetched successfully');
    } catch (error: any) {
      next(error);
    }
  }

  async applyVoucher(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reservation_id } = req.params;

      const result = await voucherPromotionService.applyVoucher(
        {
          reservation_id: Number(reservation_id),
          voucher_id: req.body.voucher_id,
          voucher_code: req.body.voucher_code,
          card_number: req.body.card_number,
          bank_id: req.body.bank_id != null ? Number(req.body.bank_id) : undefined,
          card_first6:
            req.body.card_first6 != null ? String(req.body.card_first6).trim() : undefined,
          card_last4:
            req.body.card_last4 != null ? String(req.body.card_last4).trim() : undefined,
        },
        req.user,
        req.posSession
      );

      res.success(result, result.message);
    } catch (error: any) {
      next(error);
    }
  }

  async removeVoucher(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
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
      next(error);
    }
  }
}
