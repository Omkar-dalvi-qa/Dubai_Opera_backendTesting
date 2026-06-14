import { Router } from 'express';
import { TransactionReportController } from './transaction-report-opera.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getTransactionReportQuerySchema, resendBookingEmailQuerySchema } from './transaction-report-opera.validator';

const router = Router();
const controller = new TransactionReportController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getTransactionReportQuerySchema,
  }),
  controller.getTransactionReport,
);

router.get('/excel', verifyUserToken, controller.generateTransactionReportExcel);

router.post(
  '/send-email',
  verifyUserToken,
  validateRequest({
    query: resendBookingEmailQuerySchema,
  }),
  controller.resendBookingConfirmationEmail,
);

export default router;


