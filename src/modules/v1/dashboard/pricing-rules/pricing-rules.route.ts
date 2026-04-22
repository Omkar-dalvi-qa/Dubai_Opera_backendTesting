import { Router } from 'express';

import { PricingRuleController } from './pricing-rules.controller';
import {
  createPricingRuleBodySchema,
  getAllPricingRulesQuerySchema,
  pricingRuleIdParamsSchema,
  updatePricingRuleBodySchema,
} from './pricing-rules.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const pricingRuleController = new PricingRuleController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllPricingRulesQuerySchema,
  }),
  pricingRuleController.getAllPricingRules,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: pricingRuleIdParamsSchema,
  }),
  pricingRuleController.getPricingRuleById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createPricingRuleBodySchema,
  }),
  pricingRuleController.createPricingRule,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: pricingRuleIdParamsSchema,
    body: updatePricingRuleBodySchema,
  }),
  pricingRuleController.updatePricingRule,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: pricingRuleIdParamsSchema,
  }),
  pricingRuleController.deletePricingRule,
);

export default router;



