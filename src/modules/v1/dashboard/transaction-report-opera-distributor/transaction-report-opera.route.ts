import { Router } from 'express';
import { TransactionReportOperaDistributorController } from './transaction-report-opera.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getTransactionReportQuerySchema } from '../transaction-report-opera/transaction-report-opera.validator';

const router = Router();
const controller = new TransactionReportOperaDistributorController();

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
