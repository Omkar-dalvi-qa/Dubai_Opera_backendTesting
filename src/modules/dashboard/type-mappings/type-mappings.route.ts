import { Router } from 'express';

import { TypeMappingController } from './type-mappings.controller';
import {
  createTypeMappingBodySchema,
  getAllTypeMappingsQuerySchema,
  typeMappingIdParamsSchema,
  updateTypeMappingBodySchema,
} from './type-mappings.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const typeMappingController = new TypeMappingController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllTypeMappingsQuerySchema,
  }),
  typeMappingController.getAllTypeMappings,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: typeMappingIdParamsSchema,
  }),
  typeMappingController.getTypeMappingById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createTypeMappingBodySchema,
  }),
  typeMappingController.createTypeMapping,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: typeMappingIdParamsSchema,
    body: updateTypeMappingBodySchema,
  }),
  typeMappingController.updateTypeMapping,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: typeMappingIdParamsSchema,
  }),
  typeMappingController.deleteTypeMapping,
);

export default router;
