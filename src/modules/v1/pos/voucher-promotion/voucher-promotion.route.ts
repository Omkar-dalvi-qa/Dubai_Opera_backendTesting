import { Router } from 'express';
import { VoucherPromotionController } from './voucher-promotion.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import {
  getOffersParamsSchema,
  getOffersByBankCardBodySchema,
  applyVoucherSchema,
} from './voucher-promotion.validator';

const voucherPromotionController = new VoucherPromotionController();

const router = Router();

router.get('/banks', verifyUserToken, voucherPromotionController.listBanks);

router.post(
  '/offers/by-bank-card',
  verifyUserToken,
  validateRequest({
    body: getOffersByBankCardBodySchema,
  }),
  voucherPromotionController.getOffersByBankAndCard,
);

router.get(
  '/offers/:reservation_id',
  verifyUserToken,
  validateRequest({
    params: getOffersParamsSchema,
  }),
  voucherPromotionController.getOffers,
);

router.post(
  '/apply/:reservation_id',
  verifyUserToken,
  validateRequest({
    params: getOffersParamsSchema,
    body: applyVoucherSchema,
  }),
  voucherPromotionController.applyVoucher,
);

router.delete(
  '/remove/:reservation_id',
  verifyUserToken,
  validateRequest({
    params: getOffersParamsSchema,
  }),
  voucherPromotionController.removeVoucher,
);

export default router;
