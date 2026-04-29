import { Router } from 'express';

import { BusinessUnitController } from './business-unit.controller';
import {
  businessUnitIdParamsSchema,
  createBusinessUnitBodySchema,
  getAllBusinessUnitsQuerySchema,
  updateBusinessUnitBodySchema,
  deleteBulkBusinessUnitQuerySchema,
  businessUnitSettingKeyParamsSchema,
  upsertBusinessUnitSettingBodySchema,
} from './business-unit.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const businessUnitController = new BusinessUnitController();

const router = Router();

router.get(
  '/header-list',
  verifyUserToken,
  businessUnitController.getHeaderBusinessUnits,
);

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllBusinessUnitsQuerySchema,
  }),
  businessUnitController.getAllBusinessUnits,
);

router.get(
  '/event',
  verifyUserToken,
  businessUnitController.getEventBusinessUnits,
);

router.get(
  '/:id/settings',
  verifyUserToken,
  validateRequest({
    params: businessUnitIdParamsSchema,
  }),
  businessUnitController.getBusinessUnitSettings.bind(businessUnitController),
);

router.put(
  '/:id/settings/:settingKey',
  verifyUserToken,
  validateRequest({
    params: businessUnitSettingKeyParamsSchema,
    body: upsertBusinessUnitSettingBodySchema,
  }),
  businessUnitController.upsertBusinessUnitSetting.bind(businessUnitController),
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: businessUnitIdParamsSchema,
  }),
  businessUnitController.getBusinessUnitById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createBusinessUnitBodySchema,
  }),
  businessUnitController.createBusinessUnit,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: businessUnitIdParamsSchema,
    body: updateBusinessUnitBodySchema,
  }),
  businessUnitController.updateBusinessUnit,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkBusinessUnitQuerySchema,
  }),
  businessUnitController.deleteBusinessUnitBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: businessUnitIdParamsSchema,
  }),
  businessUnitController.deleteBusinessUnit,
);

export default router;
