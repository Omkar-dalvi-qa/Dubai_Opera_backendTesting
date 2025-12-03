import { Router } from 'express';

import { SchedulerController } from './scheduler.controller';
import { productIdParamsSchema, createScheduleBodySchema, getSchedulesQuerySchema } from './scheduler.validator';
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
  '/products/:productId/time-slots',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
  }),
  schedulerController.getProductTimeSlots,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createScheduleBodySchema,
  }),
  schedulerController.createSchedule,
);

export default router;
