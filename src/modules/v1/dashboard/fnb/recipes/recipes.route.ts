import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbRecipesController } from './recipes.controller';
import { recipeIdParamsSchema } from './recipes.validator';

const controller = new FnbRecipesController();
const router = Router();

router.get('/recipes', controller.listRecipes.bind(controller));
router.post('/recipes', controller.createRecipe.bind(controller));
router.get(
  '/recipes/:id',
  validateRequest({ params: recipeIdParamsSchema }),
  controller.getRecipeById.bind(controller),
);
router.put(
  '/recipes/:id/items',
  validateRequest({ params: recipeIdParamsSchema }),
  controller.putRecipeItems.bind(controller),
);
router.put(
  '/recipes/:id',
  validateRequest({ params: recipeIdParamsSchema }),
  controller.updateRecipe.bind(controller),
);

export default router;
