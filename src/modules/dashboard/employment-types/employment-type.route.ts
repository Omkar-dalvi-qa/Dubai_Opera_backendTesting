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
import { verifyUserToken } from '@/middleware/authmiddleware';

const employmentTypeController = new EmploymentTypeController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllEmploymentTypesQuerySchema,
  }),
  employmentTypeController.getAllEmploymentTypes,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: employmentTypeIdParamsSchema,
  }),
  employmentTypeController.getEmploymentTypeById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createEmploymentTypeBodySchema,
  }),
  employmentTypeController.createEmploymentType,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: employmentTypeIdParamsSchema,
    body: updateEmploymentTypeBodySchema,
  }),
  employmentTypeController.updateEmploymentType,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkEmploymentTypeQuerySchema,
  }),
  employmentTypeController.deleteEmploymentTypeBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: employmentTypeIdParamsSchema,
  }),
  employmentTypeController.deleteEmploymentType,
);

export default router;

