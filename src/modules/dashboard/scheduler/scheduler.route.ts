import { Router } from 'express';

import { SchedulerController } from './scheduler.controller';
import {
  productIdParamsSchema,
  createScheduleBodySchema,
  getSchedulesQuerySchema,
  getProductPriceCardQuerySchema,
  updateProductPriceCardBodySchema,
  getSchedulesGridQuerySchema,
  getScheduleDatesQuerySchema,
  scheduleIdParamsSchema,
} from './scheduler.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const schedulerController = new SchedulerController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getSchedulesQuerySchema,
  }),
  schedulerController.getSchedules,
);

router.get(
  '/grid',
  verifyUserToken,
  validateRequest({
    query: getSchedulesGridQuerySchema,
  }),
  schedulerController.getSchedulesGrid,
);

router.get(
  '/dates',
  verifyUserToken,
  validateRequest({
    query: getScheduleDatesQuerySchema,
  }),
  schedulerController.getScheduleDates,
);

router.get(
  '/products/:productId/time-slots',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
  }),
  schedulerController.getProductTimeSlots,
);

router.get(
  '/products/:productId/price-card',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
    query: getProductPriceCardQuerySchema,
  }),
  schedulerController.getProductPriceCard,
);

router.put(
  '/products/:productId/price-card',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
    body: updateProductPriceCardBodySchema,
  }),
  schedulerController.updateProductPriceCard,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createScheduleBodySchema,
  }),
  schedulerController.createSchedule,
);

router.patch(
  '/:scheduleId/status',
  verifyUserToken,
  schedulerController.updateScheduleStatus,
);

router.put(
  '/:scheduleId/status',
  verifyUserToken,
  schedulerController.updateScheduleStatus,
);

router.get(
  '/:scheduleId/date-range',
  verifyUserToken,
  validateRequest({
    params: scheduleIdParamsSchema,
  }),
  schedulerController.getScheduleDateRange,
);

export default router;
