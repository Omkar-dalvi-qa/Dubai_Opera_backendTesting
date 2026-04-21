import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbPricingController } from './pricing.controller';
import {
  costPriceIdParamsSchema,
  dynamicPricingIdParamsSchema,
  priceIdParamsSchema,
  rateCardIdParamsSchema,
} from './pricing.validator';

const controller = new FnbPricingController();
const router = Router();

router.put(
  '/cost-prices/:id',
  validateRequest({ params: costPriceIdParamsSchema }),
  controller.updateCostPrice.bind(controller),
);

router.get('/rate-cards', controller.listRateCards.bind(controller));
router.post('/rate-cards', controller.createRateCard.bind(controller));
router.put(
  '/rate-cards/:id/splits',
  validateRequest({ params: rateCardIdParamsSchema }),
  controller.putRateCardSplits.bind(controller),
);
router.put(
  '/rate-cards/:id',
  validateRequest({ params: rateCardIdParamsSchema }),
  controller.updateRateCard.bind(controller),
);

router.get('/prices', controller.listPrices.bind(controller));
router.post('/prices', controller.createPrice.bind(controller));
router.get(
  '/prices/:id/additions',
  validateRequest({ params: priceIdParamsSchema }),
  controller.getPriceAdditions.bind(controller),
);
router.put(
  '/prices/:id/additions',
  validateRequest({ params: priceIdParamsSchema }),
  controller.putPriceAdditions.bind(controller),
);
router.put(
  '/prices/:id',
  validateRequest({ params: priceIdParamsSchema }),
  controller.updatePrice.bind(controller),
);

router.get('/dynamic-pricing-rules', controller.listDynamicPricing.bind(controller));
router.post('/dynamic-pricing-rules', controller.createDynamicPricing.bind(controller));
router.put(
  '/dynamic-pricing-rules/:id',
  validateRequest({ params: dynamicPricingIdParamsSchema }),
  controller.updateDynamicPricing.bind(controller),
);

export default router;
