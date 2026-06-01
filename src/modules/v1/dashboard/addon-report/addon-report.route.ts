import { Router } from 'express';
import { AddonReportController } from './addon-report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getAddonReportQuerySchema } from './addon-report.validator';

const router = Router();
const controller = new AddonReportController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAddonReportQuerySchema,
  }),
  controller.getAddonReport,
);

router.get('/excel', verifyUserToken, controller.generateAddonReportExcel);

export default router;


