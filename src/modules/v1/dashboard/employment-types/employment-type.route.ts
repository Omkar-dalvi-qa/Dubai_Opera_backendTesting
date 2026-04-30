import { Router } from 'express';

import { EmploymentTypeController } from './employment-type.controller';
import {
  createEmploymentTypeBodySchema,
  getAllEmploymentTypesQuerySchema,
  employmentTypeIdParamsSchema,
  updateEmploymentTypeBodySchema,
  deleteBulkEmploymentTypeQuerySchema,
} from './employment-type.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { checkUserPermission, verifyUserToken } from '@/middleware/authmiddleware';

const employmentTypeController = new EmploymentTypeController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  checkUserPermission('/employment-types', 'can_read'),
  validateRequest({
    query: getAllEmploymentTypesQuerySchema,
  }),
  employmentTypeController.getAllEmploymentTypes,
);

router.get(
  '/:id',
  verifyUserToken,
  checkUserPermission('/employment-types', 'can_read'),
  validateRequest({
    params: employmentTypeIdParamsSchema,
  }),
  employmentTypeController.getEmploymentTypeById,
);

router.post(
  '/',
  verifyUserToken,
  checkUserPermission('/employment-types', 'can_create'),
  validateRequest({
    body: createEmploymentTypeBodySchema,
  }),
  employmentTypeController.createEmploymentType,
);

router.put(
  '/:id',
  verifyUserToken,
  checkUserPermission('/employment-types', 'can_update'),
  validateRequest({
    params: employmentTypeIdParamsSchema,
    body: updateEmploymentTypeBodySchema,
  }),
  employmentTypeController.updateEmploymentType,
);

router.delete(
  '/',
  verifyUserToken,
  checkUserPermission('/employment-types', 'can_delete'),
  validateRequest({
    query: deleteBulkEmploymentTypeQuerySchema,
  }),
  employmentTypeController.deleteEmploymentTypeBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  checkUserPermission('/employment-types', 'can_delete'),
  validateRequest({
    params: employmentTypeIdParamsSchema,
  }),
  employmentTypeController.deleteEmploymentType,
);

export default router;

