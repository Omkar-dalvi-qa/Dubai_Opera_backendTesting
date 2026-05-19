import { Router } from 'express';
import { VoucherPromotionController } from './voucher-promotion.controller';
import {
  createVoucherPromotionBodySchema,
  getAllVoucherPromotionsQuerySchema,
  updateVoucherPromotionBodySchema,
  voucherPromotionIdParamsSchema,
  deleteBulkVoucherPromotionQuerySchema,
  validatePriceCardApplicabilityBodySchema,
  getValidVouchersForProductQuerySchema,
  getEventScheduleOptionsQuerySchema,
} from './voucher-promotion.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const voucherPromotionController = new VoucherPromotionController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllVoucherPromotionsQuerySchema,
  }),
  voucherPromotionController.getAllVoucherPromotions,
);

router.post(
  '/validate-price-card-applicability',
  verifyUserToken,
  validateRequest({
    body: validatePriceCardApplicabilityBodySchema,
  }),
  voucherPromotionController.validatePriceCardApplicability,
);

router.get(
  '/valid-for-product/:id',
  verifyUserToken,
  validateRequest({
    params: voucherPromotionIdParamsSchema,
    query: getValidVouchersForProductQuerySchema,
  }),
  voucherPromotionController.getValidVouchersForProduct,
);

router.get(
  '/event-schedule-options',
  verifyUserToken,
  validateRequest({
    query: getEventScheduleOptionsQuerySchema,
  }),
  voucherPromotionController.getEventScheduleOptions,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: voucherPromotionIdParamsSchema,
  }),
  voucherPromotionController.getVoucherPromotionById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createVoucherPromotionBodySchema,
  }),
  voucherPromotionController.createVoucherPromotion,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: voucherPromotionIdParamsSchema,
    body: updateVoucherPromotionBodySchema,
  }),
  voucherPromotionController.updateVoucherPromotion,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkVoucherPromotionQuerySchema,
  }),
  voucherPromotionController.deleteVoucherPromotionBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: voucherPromotionIdParamsSchema,
  }),
  voucherPromotionController.deleteVoucherPromotion,
);

export default router;









