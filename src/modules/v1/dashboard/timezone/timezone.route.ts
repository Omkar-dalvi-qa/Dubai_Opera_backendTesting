import { Router } from 'express';

import { TimezoneController } from './timezone.controller';
import {
  createTimezoneBodySchema,
  getAllTimezonesQuerySchema,
  timezoneIdParamsSchema,
  updateTimezoneBodySchema,
} from './timezone.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const timezoneController = new TimezoneController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllTimezonesQuerySchema,
  }),
  timezoneController.getAllTimezones,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: timezoneIdParamsSchema,
  }),
  timezoneController.getTimezoneById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createTimezoneBodySchema,
  }),
  timezoneController.createTimezone,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: timezoneIdParamsSchema,
    body: updateTimezoneBodySchema,
  }),
  timezoneController.updateTimezone,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: timezoneIdParamsSchema,
  }),
  timezoneController.deleteTimezone,
);

export default router;
