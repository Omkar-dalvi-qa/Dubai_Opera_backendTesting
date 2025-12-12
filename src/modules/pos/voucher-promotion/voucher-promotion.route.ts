import { Router } from 'express';
import { VoucherPromotionController } from './voucher-promotion.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getOffersParamsSchema, applyVoucherSchema } from './voucher-promotion.validator';

const voucherPromotionController = new VoucherPromotionController();

const router = Router();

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
