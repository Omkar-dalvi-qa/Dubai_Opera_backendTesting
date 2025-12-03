import { Router } from 'express';

import { SaleChannelTypeController } from './sale-channel-types.controller';
import {
  createSaleChannelTypeBodySchema,
  getAllSaleChannelTypesQuerySchema,
  saleChannelTypeIdParamsSchema,
  updateSaleChannelTypeBodySchema,
} from './sale-channel-types.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const saleChannelTypeController = new SaleChannelTypeController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllSaleChannelTypesQuerySchema,
  }),
  saleChannelTypeController.getAllSaleChannelTypes,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: saleChannelTypeIdParamsSchema,
  }),
  saleChannelTypeController.getSaleChannelTypeById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createSaleChannelTypeBodySchema,
  }),
  saleChannelTypeController.createSaleChannelType,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: saleChannelTypeIdParamsSchema,
    body: updateSaleChannelTypeBodySchema,
  }),
  saleChannelTypeController.updateSaleChannelType,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: saleChannelTypeIdParamsSchema,
  }),
  saleChannelTypeController.deleteSaleChannelType,
);

export default router;

