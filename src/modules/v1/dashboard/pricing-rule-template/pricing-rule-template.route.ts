import { Router } from 'express';

import { PricingRuleTemplateController } from './pricing-rule-template.controller';
import {
  pricingRuleTemplateIdParamsSchema,
  getAllPricingRuleTemplatesQuerySchema,
  createPricingRuleTemplateBodySchema,
  updatePricingRuleTemplateBodySchema,
  checkSchedulesBodySchema,
  deleteBulkPricingRuleTemplateQuerySchema,
} from './pricing-rule-template.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const pricingRuleTemplateController = new PricingRuleTemplateController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllPricingRuleTemplatesQuerySchema,
  }),
  pricingRuleTemplateController.getAllPricingRuleTemplates,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: pricingRuleTemplateIdParamsSchema,
  }),
  pricingRuleTemplateController.getPricingRuleTemplateById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createPricingRuleTemplateBodySchema,
  }),
  pricingRuleTemplateController.createPricingRuleTemplate,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: pricingRuleTemplateIdParamsSchema,
    body: updatePricingRuleTemplateBodySchema,
  }),
  pricingRuleTemplateController.updatePricingRuleTemplate,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkPricingRuleTemplateQuerySchema,
  }),
  pricingRuleTemplateController.deletePricingRuleTemplateBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: pricingRuleTemplateIdParamsSchema,
  }),
  pricingRuleTemplateController.deletePricingRuleTemplate,
);

router.post(
  '/check-schedules',
  verifyUserToken,
  validateRequest({
    body: checkSchedulesBodySchema,
  }),
  pricingRuleTemplateController.checkExistingSchedulesForConfigurations,
);

export default router;

