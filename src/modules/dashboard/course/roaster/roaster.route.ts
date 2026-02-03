import { Router } from 'express';
import { RoasterController } from './roaster.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getRoasterDataQuerySchema, getScheduleDetailsParamsSchema, createScheduleSchema, reassignScheduleSchema, deleteScheduleParamsSchema } from './roaster.validator';

const roasterController = new RoasterController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getRoasterDataQuerySchema,
  }),
  roasterController.getRoasterData,
);

router.get(
  '/schedule/:id/details',
  verifyUserToken,
  validateRequest({
    params: getScheduleDetailsParamsSchema,
  }),
  roasterController.getScheduleDetails,
);

router.delete(
  '/schedule/:id',
  verifyUserToken,
  validateRequest({
    params: deleteScheduleParamsSchema,
  }),
  roasterController.deleteSchedule,
);

router.post(
  '/schedule',
  verifyUserToken,
  validateRequest({
    body: createScheduleSchema,
  }),
  roasterController.createSchedule,
);

router.post(
  '/schedule/reassign',
  verifyUserToken,
  validateRequest({
    body: reassignScheduleSchema,
  }),
  roasterController.reassignSchedule,
);

export default router;
