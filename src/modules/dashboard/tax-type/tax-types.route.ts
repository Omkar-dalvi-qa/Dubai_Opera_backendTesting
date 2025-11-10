import { Router } from 'express';

import { TaxTypeController } from './tax-types.controller';
import {
  createTaxTypeBodySchema,
  getAllTaxTypesQuerySchema,
  taxTypeIdParamsSchema,
  updateTaxTypeBodySchema,
} from './tax-types.validator';
import { validateRequest } from '@/middleware/validateRequest';

const taxTypeController = new TaxTypeController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllTaxTypesQuerySchema,
  }),
  taxTypeController.getAllTaxTypes,
);

router.get(
  '/:id',
  validateRequest({
    params: taxTypeIdParamsSchema,
  }),
  taxTypeController.getTaxTypeById,
);

router.post(
  '/',
  validateRequest({
    body: createTaxTypeBodySchema,
  }),
  taxTypeController.createTaxType,
);

router.put(
  '/:id',
  validateRequest({
    params: taxTypeIdParamsSchema,
    body: updateTaxTypeBodySchema,
  }),
  taxTypeController.updateTaxType,
);

router.delete(
  '/:id',
  validateRequest({
    params: taxTypeIdParamsSchema,
  }),
  taxTypeController.deleteTaxType,
);

export default router;

