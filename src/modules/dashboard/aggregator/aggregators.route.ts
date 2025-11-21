import { Router } from 'express';

import { AggregatorController } from './aggregators.controller';
import {
  aggregatorIdParamsSchema,
  createAggregatorBodySchema,
  getAllAggregatorsQuerySchema,
  updateAggregatorBodySchema,
} from './aggregators.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const aggregatorController = new AggregatorController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllAggregatorsQuerySchema,
  }),
  aggregatorController.getAllAggregators,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: aggregatorIdParamsSchema,
  }),
  aggregatorController.getAggregatorById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createAggregatorBodySchema,
  }),
  aggregatorController.createAggregator,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: aggregatorIdParamsSchema,
    body: updateAggregatorBodySchema,
  }),
  aggregatorController.updateAggregator,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: aggregatorIdParamsSchema,
  }),
  aggregatorController.deleteAggregator,
);

export default router;

