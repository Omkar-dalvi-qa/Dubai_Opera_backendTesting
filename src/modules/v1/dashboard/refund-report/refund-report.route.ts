import { Router } from 'express';
import { RefundReportController } from './refund-report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getRefundReportQuerySchema } from './refund-report.validator';

const router = Router();
const controller = new RefundReportController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getRefundReportQuerySchema,
  }),
  controller.getRefundReport,
);

router.get('/excel', verifyUserToken, controller.generateRefundReportExcel);

export default router;


