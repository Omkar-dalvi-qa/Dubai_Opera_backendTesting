import { Router } from 'express';
import { DETReportController } from './det-report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getDETReportQuerySchema } from './det-report.validator';

const router = Router();
const controller = new DETReportController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getDETReportQuerySchema,
  }),
  controller.getDETReport,
);

router.get('/excel', verifyUserToken, controller.generateDETReportExcel);

export default router;


