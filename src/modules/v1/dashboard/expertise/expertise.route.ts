import { Router } from 'express';

import { ExpertiseController } from './expertise.controller';
import {
  createExpertiseBodySchema,
  getAllExpertisesQuerySchema,
  expertiseIdParamsSchema,
  updateExpertiseBodySchema,
  deleteBulkExpertiseQuerySchema,
} from './expertise.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { checkUserPermission, verifyUserToken } from '@/middleware/authmiddleware';

const expertiseController = new ExpertiseController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  checkUserPermission('/expertise', 'can_read'),
  validateRequest({
    query: getAllExpertisesQuerySchema,
  }),
  expertiseController.getAllExpertises,
);

router.get(
  '/:id',
  verifyUserToken,
  checkUserPermission('/expertise', 'can_read'),
  validateRequest({
    params: expertiseIdParamsSchema,
  }),
  expertiseController.getExpertiseById,
);

router.post(
  '/',
  verifyUserToken,
  checkUserPermission('/expertise', 'can_create'),
  validateRequest({
    body: createExpertiseBodySchema,
  }),
  expertiseController.createExpertise,
);

router.put(
  '/:id',
  verifyUserToken,
  checkUserPermission('/expertise', 'can_update'),
  validateRequest({
    params: expertiseIdParamsSchema,
    body: updateExpertiseBodySchema,
  }),
  expertiseController.updateExpertise,
);

router.delete(
  '/',
  verifyUserToken,
  checkUserPermission('/expertise', 'can_delete'),
  validateRequest({
    query: deleteBulkExpertiseQuerySchema,
  }),
  expertiseController.deleteExpertiseBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  checkUserPermission('/expertise', 'can_delete'),
  validateRequest({
    params: expertiseIdParamsSchema,
  }),
  expertiseController.deleteExpertise,
);

export default router;

