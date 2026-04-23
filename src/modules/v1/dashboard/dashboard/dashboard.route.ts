import { Router } from 'express';
import { DashboardController } from './dashboard.controller';
import { getDashboardDataQuerySchema } from './dashboard.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const dashboardController = new DashboardController();

const router = Router();

router.get(
  '/filters',
  verifyUserToken,
  validateRequest({
    query: getDashboardDataQuerySchema,
  }),
  dashboardController.getDashboardFiltersData,
);

router.get(
  '/data',
  verifyUserToken,
  validateRequest({
    query: getDashboardDataQuerySchema,
  }),
  dashboardController.getDashboardData,
);

export default router;