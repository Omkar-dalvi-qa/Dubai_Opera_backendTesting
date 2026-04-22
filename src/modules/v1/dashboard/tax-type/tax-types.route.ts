import { Router } from 'express';

import { TaxTypeController } from './tax-types.controller';
import {
  createTaxTypeBodySchema,
  getAllTaxTypesQuerySchema,
  taxTypeIdParamsSchema,
  updateTaxTypeBodySchema,
  deleteBulkTaxTypeQuerySchema,
} from './tax-types.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const taxTypeController = new TaxTypeController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllTaxTypesQuerySchema,
  }),
  taxTypeController.getAllTaxTypes,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: taxTypeIdParamsSchema,
  }),
  taxTypeController.getTaxTypeById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createTaxTypeBodySchema,
  }),
  taxTypeController.createTaxType,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: taxTypeIdParamsSchema,
    body: updateTaxTypeBodySchema,
  }),
  taxTypeController.updateTaxType,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkTaxTypeQuerySchema,
  }),
  taxTypeController.deleteTaxTypeBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: taxTypeIdParamsSchema,
  }),
  taxTypeController.deleteTaxType,
);

export default router;

