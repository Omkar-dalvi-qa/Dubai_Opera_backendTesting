import { Router } from 'express';
import { HoldSessionReportController } from './hold-session-report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getHoldSessionReportQuerySchema } from './hold-session-report.validator';

const router = Router();
const controller = new HoldSessionReportController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getHoldSessionReportQuerySchema,
  }),
  controller.getHoldSessionReport,
);

router.get('/excel', verifyUserToken, controller.generateHoldSessionReportExcel);

export default router;
