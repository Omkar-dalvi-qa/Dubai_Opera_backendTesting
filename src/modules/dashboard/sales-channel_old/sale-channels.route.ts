import { Router } from 'express';

import { SaleChannelController } from './sale-channels.controller';
import {
  createSaleChannelBodySchema,
  getAllSaleChannelsQuerySchema,
  saleChannelIdParamsSchema,
  updateSaleChannelBodySchema,
} from './sale-channels.validator';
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

// Get sale channels for a given product (from product_price table)
router.get(
  '/by-product/:product_id',
  verifyUserToken,
  saleChannelController.getSaleChannelsByProductId,
);

export default router;
