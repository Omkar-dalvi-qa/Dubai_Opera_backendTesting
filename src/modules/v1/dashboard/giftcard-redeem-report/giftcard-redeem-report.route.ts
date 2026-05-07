import { Router } from 'express';
import { GiftCardRedeemReportController } from './giftcard-redeem-report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getGiftCardRedeemReportQuerySchema } from './giftcard-redeem-report.validator';

const router = Router();
const controller = new GiftCardRedeemReportController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getGiftCardRedeemReportQuerySchema,
  }),
  controller.getGiftCardRedeemReport,
);

router.get('/excel', verifyUserToken, controller.generateGiftCardRedeemReportExcel);

export default router;
