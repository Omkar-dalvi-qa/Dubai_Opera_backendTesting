import { Router } from 'express';

import { PriceCardController } from './price-cards.controller';
import {
  createPriceCardBodySchema,
  getAllPriceCardsQuerySchema,
  priceCardIdParamsSchema,
  updatePriceCardBodySchema,
  deleteBulkPriceCardQuerySchema,
} from './price-cards.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const priceCardController = new PriceCardController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllPriceCardsQuerySchema,
  }),
  priceCardController.getAllPriceCards,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: priceCardIdParamsSchema,
  }),
  priceCardController.getPriceCardById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createPriceCardBodySchema,
  }),
  priceCardController.createPriceCard,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: priceCardIdParamsSchema,
    body: updatePriceCardBodySchema,
  }),
  priceCardController.updatePriceCard,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkPriceCardQuerySchema,
  }),
  priceCardController.deletePriceCardBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: priceCardIdParamsSchema,
  }),
  priceCardController.deletePriceCard,
);

export default router;

