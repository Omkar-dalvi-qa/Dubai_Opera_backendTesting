import { Router } from 'express';
import { TransactionReportEventController } from './transaction-report-event.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getTransactionReportEventQuerySchema } from './transaction-report-event.validator';

const router = Router();
const controller = new TransactionReportEventController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getTransactionReportEventQuerySchema,
  }),
  controller.getTransactionReport,
);

router.get('/excel', verifyUserToken, controller.generateTransactionReportExcel);

export default router;
