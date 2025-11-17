import { Router } from 'express';

import { SubLocationController } from './sub-location.controller';
import {
  createSubLocationBodySchema,
  getAllSubLocationsQuerySchema,
  subLocationIdParamsSchema,
  updateSubLocationBodySchema,
} from './sub-location.validator';
import { validateRequest } from '@/middleware/validateRequest';

const subLocationController = new SubLocationController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllSubLocationsQuerySchema,
  }),
  subLocationController.getAllSubLocations,
);

router.get(
  '/:id',
  validateRequest({
    params: subLocationIdParamsSchema,
  }),
  subLocationController.getSubLocationById,
);

router.post(
  '/',
  validateRequest({
    body: createSubLocationBodySchema,
  }),
  subLocationController.createSubLocation,
);

router.put(
  '/:id',
  validateRequest({
    params: subLocationIdParamsSchema,
    body: updateSubLocationBodySchema,
  }),
  subLocationController.updateSubLocation,
);

router.delete(
  '/:id',
  validateRequest({
    params: subLocationIdParamsSchema,
  }),
  subLocationController.deleteSubLocation,
);

export default router;

