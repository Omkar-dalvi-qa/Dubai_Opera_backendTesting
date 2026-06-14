import { Router } from 'express';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getTransactionReportQuerySchema } from '@/modules/v1/dashboard/transaction-report-opera/transaction-report-opera.validator';
import { getAddonReportQuerySchema } from '@/modules/v1/dashboard/addon-report/addon-report.validator';
import { PosReportController } from './pos-report.controller';

const router = Router();
const controller = new PosReportController();

router.get(
  '/daily-transactions',
  verifyUserToken,
  validateRequest({ query: getTransactionReportQuerySchema }),
  controller.getDailyTransactions,
);

router.get(
  '/daily-transactions/excel',
  verifyUserToken,
  controller.generateDailyTransactionsExcel,
);

router.get(
  '/ticket-scanned',
  verifyUserToken,
  validateRequest({ query: getTransactionReportQuerySchema }),
  controller.getTicketScanned,
);

router.get(
  '/ticket-scanned/excel',
  verifyUserToken,
  controller.generateTicketScannedExcel,
);

router.get(
  '/addon-transactions',
  verifyUserToken,
  validateRequest({ query: getAddonReportQuerySchema }),
  controller.getAddonTransactions,
);

router.get(
  '/addon-transactions/excel',
  verifyUserToken,
  controller.generateAddonTransactionsExcel,
);

export default router;
