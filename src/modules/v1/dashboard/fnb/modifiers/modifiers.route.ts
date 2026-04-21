import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbModifiersController } from './modifiers.controller';
import { modifierCategoryIdParamsSchema } from './modifiers.validator';

const controller = new FnbModifiersController();
const router = Router();

router.get('/modifier-categories', controller.listModifierCategories.bind(controller));
router.post('/modifier-categories', controller.createModifierCategory.bind(controller));
router.get(
  '/modifier-categories/:id',
  validateRequest({ params: modifierCategoryIdParamsSchema }),
  controller.getModifierCategoryById.bind(controller),
);
router.put(
  '/modifier-categories/:id',
  validateRequest({ params: modifierCategoryIdParamsSchema }),
  controller.updateModifierCategory.bind(controller),
);

export default router;
