import { Router } from 'express';

import { SubLocationController } from './sub-location.controller';
import {
  createSubLocationBodySchema,
  getAllSubLocationsQuerySchema,
  subLocationIdParamsSchema,
  updateSubLocationBodySchema,
  deleteBulkSubLocationQuerySchema,
} from './sub-location.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const subLocationController = new SubLocationController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllSubLocationsQuerySchema,
  }),
  subLocationController.getAllSubLocations,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: subLocationIdParamsSchema,
  }),
  subLocationController.getSubLocationById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createSubLocationBodySchema,
  }),
  subLocationController.createSubLocation,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: subLocationIdParamsSchema,
    body: updateSubLocationBodySchema,
  }),
  subLocationController.updateSubLocation,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkSubLocationQuerySchema,
  }),
  subLocationController.deleteSubLocationBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: subLocationIdParamsSchema,
  }),
  subLocationController.deleteSubLocation,
);

export default router;

