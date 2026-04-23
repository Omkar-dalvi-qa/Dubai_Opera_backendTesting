import { Router } from 'express';
import { BankReportController } from './bank-report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getBankReportQuerySchema } from './bank-report.validator';

const router = Router();
const controller = new BankReportController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getBankReportQuerySchema,
  }),
  controller.getBankReport,
);

router.get('/excel', verifyUserToken, controller.generateBankReportExcel);

export default router;


