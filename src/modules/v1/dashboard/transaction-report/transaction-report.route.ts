import { Router } from 'express';
import { TransactionReportController } from './transaction-report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getTransactionReportQuerySchema } from './transaction-report.validator';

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

export default router;


