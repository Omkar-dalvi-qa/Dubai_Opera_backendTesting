import { Router } from 'express';

import { LocationController } from './location.controller';
import {
  createLocationBodySchema,
  getAllLocationsQuerySchema,
  locationIdParamsSchema,
  updateLocationBodySchema,
} from './location.validator';
import { validateRequest } from '@/middleware/validateRequest';

const locationController = new LocationController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllLocationsQuerySchema,
  }),
  locationController.getAllLocations,
);

router.get(
  '/:id',
  validateRequest({
    params: locationIdParamsSchema,
  }),
  locationController.getLocationById,
);

router.post(
  '/',
  validateRequest({
    body: createLocationBodySchema,
  }),
  locationController.createLocation,
);

router.put(
  '/:id',
  validateRequest({
    params: locationIdParamsSchema,
    body: updateLocationBodySchema,
  }),
  locationController.updateLocation,
);

router.delete(
  '/:id',
  validateRequest({
    params: locationIdParamsSchema,
  }),
  locationController.deleteLocation,
);

export default router;

