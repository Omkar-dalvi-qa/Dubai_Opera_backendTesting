import { Router } from 'express';

import { BusinessUnitController } from './business-unit.controller';
import {
  businessUnitIdParamsSchema,
  createBusinessUnitBodySchema,
  getAllBusinessUnitsQuerySchema,
  updateBusinessUnitBodySchema,
} from './business-unit.validator';
import { validateRequest } from '@/middleware/validateRequest';

const businessUnitController = new BusinessUnitController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllBusinessUnitsQuerySchema,
  }),
  businessUnitController.getAllBusinessUnits,
);

router.get(
  '/:id',
  validateRequest({
    params: businessUnitIdParamsSchema,
  }),
  businessUnitController.getBusinessUnitById,
);

router.post(
  '/',
  validateRequest({
    body: createBusinessUnitBodySchema,
  }),
  businessUnitController.createBusinessUnit,
);

router.put(
  '/:id',
  validateRequest({
    params: businessUnitIdParamsSchema,
    body: updateBusinessUnitBodySchema,
  }),
  businessUnitController.updateBusinessUnit,
);

router.delete(
  '/:id',
  validateRequest({
    params: businessUnitIdParamsSchema,
  }),
  businessUnitController.deleteBusinessUnit,
);

export default router;

