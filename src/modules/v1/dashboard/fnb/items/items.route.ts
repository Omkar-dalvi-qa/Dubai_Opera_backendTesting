import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbItemsController } from './items.controller';
import {
  customizationIdParamsSchema,
  fnbItemIdParamsSchema,
  itemIdParamsSchema,
} from './items.validator';

const controller = new FnbItemsController();
const router = Router();

router.get('/customizations', controller.listCustomizations.bind(controller));
router.post('/customizations', controller.createCustomization.bind(controller));
router.put(
  '/customizations/:id',
  validateRequest({ params: customizationIdParamsSchema }),
  controller.updateCustomization.bind(controller),
);

router.get('/items', controller.listItems.bind(controller));
router.post('/items', controller.createItem.bind(controller));

router.get(
  '/items/:itemId/modifier-mappings',
  validateRequest({ params: fnbItemIdParamsSchema }),
  controller.getModifierMappings.bind(controller),
);
router.put(
  '/items/:itemId/modifier-mappings',
  validateRequest({ params: fnbItemIdParamsSchema }),
  controller.putModifierMappings.bind(controller),
);
router.get(
  '/items/:itemId/modifier-alternates',
  validateRequest({ params: fnbItemIdParamsSchema }),
  controller.getModifierAlternates.bind(controller),
);
router.put(
  '/items/:itemId/modifier-alternates',
  validateRequest({ params: fnbItemIdParamsSchema }),
  controller.putModifierAlternates.bind(controller),
);

router.get(
  '/items/:id/cost-prices',
  validateRequest({ params: itemIdParamsSchema }),
  controller.listCostPricesForItem.bind(controller),
);
router.post(
  '/items/:id/cost-prices',
  validateRequest({ params: itemIdParamsSchema }),
  controller.createCostPriceForItem.bind(controller),
);
router.get(
  '/items/:id/content',
  validateRequest({ params: itemIdParamsSchema }),
  controller.getItemContent.bind(controller),
);
router.put(
  '/items/:id/content',
  validateRequest({ params: itemIdParamsSchema }),
  controller.putItemContent.bind(controller),
);
router.get(
  '/items/:id/customization-mappings',
  validateRequest({ params: itemIdParamsSchema }),
  controller.getCustomizationMappings.bind(controller),
);
router.put(
  '/items/:id/customization-mappings',
  validateRequest({ params: itemIdParamsSchema }),
  controller.putCustomizationMappings.bind(controller),
);
router.get(
  '/items/:id/combo-components',
  validateRequest({ params: itemIdParamsSchema }),
  controller.getComboComponents.bind(controller),
);
router.put(
  '/items/:id/combo-components',
  validateRequest({ params: itemIdParamsSchema }),
  controller.putComboComponents.bind(controller),
);

router.get(
  '/items/:id',
  validateRequest({ params: itemIdParamsSchema }),
  controller.getItemById.bind(controller),
);
router.put(
  '/items/:id',
  validateRequest({ params: itemIdParamsSchema }),
  controller.updateItem.bind(controller),
);

export default router;
