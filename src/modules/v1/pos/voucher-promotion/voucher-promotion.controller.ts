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
      const total =
        (Array.isArray((grouped as any)?.bank_offers) ? (grouped as any).bank_offers.length : 0) +
        (Array.isArray((grouped as any)?.other_offers) ? (grouped as any).other_offers.length : 0);
      res.success(
        grouped,
        total > 0 ? 'Offers fetched successfully' : 'No eligible offers found for this card',
      );
    } catch (error: any) {
      next(error);
    }
  }

  async getOffers(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reservation_id } = req.params;

      const groupedOffers = await voucherPromotionService.getOffers(
        {
          reservation_id: String(reservation_id ?? ''),
        },
        req.user,
        req.posSession
      );

      res.success(groupedOffers, 'Offers fetched successfully');
    } catch (error: any) {
      next(error);
    }
  }

  // async getOffersByProduct(
  //   req: AuthenticatedRequest,
  //   res: Response,
  //   next: NextFunction,
  // ): Promise<void> {
  //   try {
  //     const { product_id } = req.params as { product_id: string };
  //     const { schedule_id } = req.query as unknown as { schedule_id: string };
  //     const fallbackScheduleId = 14;
  //     const scheduleIdNum = Number(schedule_id);
  //     const scheduleIdFinal =
  //       Number.isFinite(scheduleIdNum) && scheduleIdNum > 0 ? scheduleIdNum : fallbackScheduleId;

  //     const grouped = await voucherPromotionService.getOffersByProduct(
  //       {
  //         product_id: Number(product_id),
  //         schedule_id: scheduleIdFinal,
  //       },
  //       req.user,
  //     );
  //     res.success(grouped, 'Offers fetched successfully');
  //   } catch (error: any) {
  //     next(error);
  //   }
  // }

  async applyVoucher(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reservation_id } = req.params;

      const result = await voucherPromotionService.applyVoucher(
        {
          reservation_id: String(reservation_id ?? ''),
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
          reservation_id: String(reservation_id ?? ''),
        },
        req.user,
      );

      res.success(result, result.message);
    } catch (error: any) {
      next(error);
    }
  }
}
