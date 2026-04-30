import { Router } from 'express';
import { VoucherReportController } from './voucher-report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getVoucherReportQuerySchema } from './voucher-report.validator';

const router = Router();
const controller = new VoucherReportController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({ query: getVoucherReportQuerySchema }),
  controller.getVoucherReport,
);

router.get(
  '/excel',
  verifyUserToken,
  validateRequest({ query: getVoucherReportQuerySchema }),
  controller.generateVoucherReportExcel,
);

export default router;