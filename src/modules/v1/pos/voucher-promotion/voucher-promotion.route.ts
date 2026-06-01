import { Router } from 'express';
import { VoucherPromotionController } from './voucher-promotion.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import {
  getOffersParamsSchema,
  getOffersByBankCardBodySchema,
  // getOffersByProductParamsSchema,
  // getOffersByProductQuerySchema,
  applyVoucherSchema,
} from './voucher-promotion.validator';
import { requireActivePosSession } from '@/middleware/requireActivePosSession';

const voucherPromotionController = new VoucherPromotionController();

const router = Router();

router.get('/banks', verifyUserToken,requireActivePosSession, voucherPromotionController.listBanks);

router.post(
  '/offers/by-bank-card',
  verifyUserToken,
  requireActivePosSession,
  validateRequest({
    body: getOffersByBankCardBodySchema,
  }),
  voucherPromotionController.getOffersByBankAndCard,
);

// router.get(
//   '/offers/by-product/:product_id',
//   verifyUserToken,
//   requireActivePosSession,
//   validateRequest({
//     params: getOffersByProductParamsSchema,
//     query: getOffersByProductQuerySchema,
//   }),
//   voucherPromotionController.getOffersByProduct,
// );

router.get(
  '/offers/:reservation_id',
  verifyUserToken,
  requireActivePosSession,
  validateRequest({
    params: getOffersParamsSchema,
  }),
  voucherPromotionController.getOffers,
);

router.post(
  '/apply/:reservation_id',
  verifyUserToken,
  requireActivePosSession,
  validateRequest({
    params: getOffersParamsSchema,
    body: applyVoucherSchema,
  }),
  voucherPromotionController.applyVoucher,
);

router.delete(
  '/remove/:reservation_id',
  verifyUserToken,
  requireActivePosSession,
  validateRequest({
    params: getOffersParamsSchema,
  }),
  voucherPromotionController.removeVoucher,
);

export default router;
