import { Router } from 'express';

import { CastAndCrewController } from './cast-and-crew.controller';
import {
  createCastAndCrewBodySchema,
  getAllCastAndCrewQuerySchema,
  castAndCrewIdParamsSchema,
  updateCastAndCrewBodySchema,
  deleteBulkCastAndCrewQuerySchema,
} from './cast-and-crew.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new CastAndCrewController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllCastAndCrewQuerySchema,
  }),
  controller.getAllCastAndCrew.bind(controller),
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: castAndCrewIdParamsSchema,
  }),
  controller.getCastAndCrewById.bind(controller),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createCastAndCrewBodySchema,
  }),
  controller.createCastAndCrew.bind(controller),
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: castAndCrewIdParamsSchema,
    body: updateCastAndCrewBodySchema,
  }),
  controller.updateCastAndCrew.bind(controller),
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkCastAndCrewQuerySchema,
  }),
  controller.deleteCastAndCrewBulk.bind(controller),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: castAndCrewIdParamsSchema,
  }),
  controller.deleteCastAndCrew.bind(controller),
);

export default router;
