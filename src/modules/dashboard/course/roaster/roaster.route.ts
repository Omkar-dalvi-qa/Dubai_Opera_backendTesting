import { Router } from 'express';
import { RoasterController } from './roaster.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getRoasterDataQuerySchema, createScheduleSchema } from './roaster.validator';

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

router.post(
  '/schedule',
  verifyUserToken,
  validateRequest({
    body: createScheduleSchema,
  }),
  roasterController.createSchedule,
);

export default router;
