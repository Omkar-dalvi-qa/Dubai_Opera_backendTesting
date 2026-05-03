import { Router } from 'express';
import { OccupancyReportController } from './occupancy-report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getOccupancyReportQuerySchema } from './occupancy-report.validator';

const router = Router();
const controller = new OccupancyReportController();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getOccupancyReportQuerySchema,
  }),
  controller.getOccupancyReport,
);

router.get('/excel', verifyUserToken, controller.generateOccupancyReportExcel);

router.get('/pdf', verifyUserToken, controller.generateOccupancyReportPDF);

export default router;
