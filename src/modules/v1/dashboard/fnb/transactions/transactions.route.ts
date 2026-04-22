import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbTransactionsController } from './transactions.controller';
import { transactionIdParamsSchema } from './transactions.validator';

const controller = new FnbTransactionsController();
const router = Router();

router.post('/transactions/export', controller.exportTransactions.bind(controller));
router.get('/transactions', controller.listTransactions.bind(controller));
router.get(
  '/transactions/:id',
  validateRequest({ params: transactionIdParamsSchema }),
  controller.getTransactionById.bind(controller),
);

export default router;
