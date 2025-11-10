import { Router } from 'express';

import { AggregatorController } from './aggregators.controller';
import {
  aggregatorIdParamsSchema,
  createAggregatorBodySchema,
  getAllAggregatorsQuerySchema,
  updateAggregatorBodySchema,
} from './aggregators.validator';
import { validateRequest } from '@/middleware/validateRequest';

const aggregatorController = new AggregatorController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllAggregatorsQuerySchema,
  }),
  aggregatorController.getAllAggregators,
);

router.get(
  '/:id',
  validateRequest({
    params: aggregatorIdParamsSchema,
  }),
  aggregatorController.getAggregatorById,
);

router.post(
  '/',
  validateRequest({
    body: createAggregatorBodySchema,
  }),
  aggregatorController.createAggregator,
);

router.put(
  '/:id',
  validateRequest({
    params: aggregatorIdParamsSchema,
    body: updateAggregatorBodySchema,
  }),
  aggregatorController.updateAggregator,
);

router.delete(
  '/:id',
  validateRequest({
    params: aggregatorIdParamsSchema,
  }),
  aggregatorController.deleteAggregator,
);

export default router;

