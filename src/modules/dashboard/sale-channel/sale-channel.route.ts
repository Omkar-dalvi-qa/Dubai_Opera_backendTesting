import { Router } from 'express';

import { SaleChannelController } from './sale-channel.controller';
import {
  createSaleChannelBodySchema,
  getAllSaleChannelsQuerySchema,
  saleChannelIdParamsSchema,
  updateSaleChannelBodySchema,
  productIdParamsSchema,
} from './sale-channel.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const saleChannelController = new SaleChannelController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllSaleChannelsQuerySchema,
  }),
  saleChannelController.getAllSaleChannels,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: saleChannelIdParamsSchema,
  }),
  saleChannelController.getSaleChannelById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createSaleChannelBodySchema,
  }),
  saleChannelController.createSaleChannel,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: saleChannelIdParamsSchema,
    body: updateSaleChannelBodySchema,
  }),
  saleChannelController.updateSaleChannel,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: saleChannelIdParamsSchema,
  }),
  saleChannelController.deleteSaleChannel,
);

router.get(
  '/by-product/:productId',
  verifyUserToken,
  validateRequest({
    params: productIdParamsSchema,
  }),
  saleChannelController.getSaleChannelsByProduct,
);

export default router;
