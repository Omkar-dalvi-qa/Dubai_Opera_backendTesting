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
import { verifyUserToken } from '@/middleware/authmiddleware';

const designationController = new DesignationController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllDesignationsQuerySchema,
  }),
  designationController.getAllDesignations,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: designationIdParamsSchema,
  }),
  designationController.getDesignationById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createDesignationBodySchema,
  }),
  designationController.createDesignation,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: designationIdParamsSchema,
    body: updateDesignationBodySchema,
  }),
  designationController.updateDesignation,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkDesignationQuerySchema,
  }),
  designationController.deleteDesignationBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: designationIdParamsSchema,
  }),
  designationController.deleteDesignation,
);

export default router;

