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
import { verifyUserToken } from '@/middleware/authmiddleware';

const expertiseController = new ExpertiseController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllExpertisesQuerySchema,
  }),
  expertiseController.getAllExpertises,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: expertiseIdParamsSchema,
  }),
  expertiseController.getExpertiseById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createExpertiseBodySchema,
  }),
  expertiseController.createExpertise,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: expertiseIdParamsSchema,
    body: updateExpertiseBodySchema,
  }),
  expertiseController.updateExpertise,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkExpertiseQuerySchema,
  }),
  expertiseController.deleteExpertiseBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: expertiseIdParamsSchema,
  }),
  expertiseController.deleteExpertise,
);

export default router;

