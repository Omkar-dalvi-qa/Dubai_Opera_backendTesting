import { Router } from 'express';
import { TransactionReportOperaTicketSoldTodayController } from './transaction-report-opera.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getTransactionReportQuerySchema } from '../transaction-report-opera/transaction-report-opera.validator';

const router = Router();
const controller = new TransactionReportOperaTicketSoldTodayController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getTransactionReportQuerySchema,
  }),
  controller.getTransactionReport,
);

router.get('/excel', verifyUserToken, controller.generateTransactionReportExcel);

export default router;
