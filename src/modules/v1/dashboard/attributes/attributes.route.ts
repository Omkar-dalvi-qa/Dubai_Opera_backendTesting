import { Router } from 'express';

import { AttributeController } from './attributes.controller';
import {
  createAttributeBodySchema,
  getAllAttributesQuerySchema,
  attributeIdParamsSchema,
  updateAttributeBodySchema,
  deleteBulkAttributeQuerySchema,
} from './attributes.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const attributeController = new AttributeController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllAttributesQuerySchema,
  }),
  attributeController.getAllAttributes,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: attributeIdParamsSchema,
  }),
  attributeController.getAttributeById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createAttributeBodySchema,
  }),
  attributeController.createAttribute,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: attributeIdParamsSchema,
    body: updateAttributeBodySchema,
  }),
  attributeController.updateAttribute,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkAttributeQuerySchema,
  }),
  attributeController.deleteAttributeBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: attributeIdParamsSchema,
  }),
  attributeController.deleteAttribute,
);

export default router;

