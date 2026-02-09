import { Router } from 'express';
import { RoasterController } from './roaster.controller';
import { validateRequest } from '@/middleware/validateRequest';
import { getSchedulesQuerySchema, createScheduleSchema, deleteScheduleParamsSchema, moveBlockSchema, copyTemplateToDateSchema } from './roaster.validator';
import { verifyUserToken } from '@/middleware/authmiddleware';

const roasterController = new RoasterController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({ query: getSchedulesQuerySchema }),
  roasterController.getSchedules.bind(roasterController),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({ body: createScheduleSchema }),
  roasterController.createSchedule.bind(roasterController),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({ params: deleteScheduleParamsSchema }),
  roasterController.deleteSchedule.bind(roasterController),
);

router.patch(
  '/move',
  verifyUserToken,
  validateRequest({ body: moveBlockSchema }),
  roasterController.moveBlock.bind(roasterController),
);

router.post(
  '/copy-from-template',
  verifyUserToken,
  validateRequest({ body: copyTemplateToDateSchema }),
  roasterController.copyTemplateToDate.bind(roasterController),
);

export default router;
