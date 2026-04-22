import { Router } from 'express';

import { LocationController } from './location.controller';
import {
  createLocationBodySchema,
  getAllLocationsQuerySchema,
  locationIdParamsSchema,
  updateLocationBodySchema,
  deleteBulkLocationQuerySchema,
} from './location.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const locationController = new LocationController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllLocationsQuerySchema,
  }),
  locationController.getAllLocations,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: locationIdParamsSchema,
  }),
  locationController.getLocationById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createLocationBodySchema,
  }),
  locationController.createLocation,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: locationIdParamsSchema,
    body: updateLocationBodySchema,
  }),
  locationController.updateLocation,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkLocationQuerySchema,
  }),
  locationController.deleteLocationBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: locationIdParamsSchema,
  }),
  locationController.deleteLocation,
);

export default router;
