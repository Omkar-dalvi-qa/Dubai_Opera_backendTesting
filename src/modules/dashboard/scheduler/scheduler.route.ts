import { Router } from 'express';

import { SchedulerController } from './scheduler.controller';
import {
  productIdParamsSchema,
  createScheduleBodySchema,
  getSchedulesQuerySchema,
  exportSchedulesQuerySchema,
  getProductPriceCardQuerySchema,
  updateProductPriceCardBodySchema,
  getSchedulesGridQuerySchema,
  getScheduleDatesQuerySchema,
  scheduleIdParamsSchema,
  updateSchedulePriceCardBodySchema,
  updateScheduleStatusBodySchema,
  createScheduleWithConfigurationsBodySchema,
  buildDateRangeConfigurationsBodySchema,
} from './scheduler.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const schedulerController = new SchedulerController();

const router = Router();

router.get(
  '/export',
  verifyUserToken,
  validateRequest({
    query: exportSchedulesQuerySchema,
  }),
  schedulerController.exportSchedules,
);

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

router.get(
  '/:scheduleId/price-card',
  verifyUserToken,
  validateRequest({
    params: scheduleIdParamsSchema,
  }),
  schedulerController.getSchedulePriceCard,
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

router.post(
  '/with-configurations',
  verifyUserToken,
  validateRequest({
    body: createScheduleWithConfigurationsBodySchema,
  }),
  schedulerController.createScheduleWithConfigurations,
);

router.post(
  '/build-date-range-configurations',
  verifyUserToken,
  validateRequest({
    body: buildDateRangeConfigurationsBodySchema,
  }),
  schedulerController.buildDateRangeConfigurations,
);

router.patch(
  '/:scheduleId/status',
  verifyUserToken,
  validateRequest({
    params: scheduleIdParamsSchema,
    body: updateScheduleStatusBodySchema,
  }),
  schedulerController.updateScheduleStatus,
);

router.put(
  '/:scheduleId/status',
  verifyUserToken,
  validateRequest({
    params: scheduleIdParamsSchema,
    body: updateScheduleStatusBodySchema,
  }),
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

router.put(
  '/:scheduleId/price-card',
  verifyUserToken,
  validateRequest({
    params: scheduleIdParamsSchema,
    body: updateSchedulePriceCardBodySchema,
  }),
  schedulerController.updateSchedulePriceCard,
);

export default router;
