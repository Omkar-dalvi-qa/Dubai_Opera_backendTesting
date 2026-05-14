import { Router } from 'express';
import { GiftCardBuyReportController } from './giftcard-buy-report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getGiftCardBuyReportQuerySchema } from './giftcard-buy-report.validator';

const router = Router();
const controller = new GiftCardBuyReportController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getGiftCardBuyReportQuerySchema,
  }),
  controller.getGiftCardBuyReport,
);

router.get('/excel', verifyUserToken, controller.generateGiftCardBuyReportExcel);

export default router;


