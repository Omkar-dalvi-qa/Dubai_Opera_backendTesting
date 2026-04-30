import { Router } from 'express';

import { DesignationController } from './designation.controller';
import {
  createDesignationBodySchema,
  getAllDesignationsQuerySchema,
  designationIdParamsSchema,
  updateDesignationBodySchema,
  deleteBulkDesignationQuerySchema,
} from './designation.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { checkUserPermission, verifyUserToken } from '@/middleware/authmiddleware';

const designationController = new DesignationController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  checkUserPermission('/designations', 'can_read'),
  validateRequest({
    query: getAllDesignationsQuerySchema,
  }),
  designationController.getAllDesignations,
);

router.get(
  '/:id',
  verifyUserToken,
  checkUserPermission('/designations', 'can_read'),
  validateRequest({
    params: designationIdParamsSchema,
  }),
  designationController.getDesignationById,
);

router.post(
  '/',
  verifyUserToken,
  checkUserPermission('/designations', 'can_create'),
  validateRequest({
    body: createDesignationBodySchema,
  }),
  designationController.createDesignation,
);

router.put(
  '/:id',
  verifyUserToken,
  checkUserPermission('/designations', 'can_update'),
  validateRequest({
    params: designationIdParamsSchema,
    body: updateDesignationBodySchema,
  }),
  designationController.updateDesignation,
);

router.delete(
  '/',
  verifyUserToken,
  checkUserPermission('/designations', 'can_delete'),
  validateRequest({
    query: deleteBulkDesignationQuerySchema,
  }),
  designationController.deleteDesignationBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  checkUserPermission('/designations', 'can_delete'),
  validateRequest({
    params: designationIdParamsSchema,
  }),
  designationController.deleteDesignation,
);

export default router;

