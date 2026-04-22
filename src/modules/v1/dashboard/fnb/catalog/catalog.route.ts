import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbCatalogController } from './catalog.controller';
import {
  foodCategoryContentParamsSchema,
  foodCategoryIdParamsSchema,
  stationIdParamsSchema,
  vipProgramIdParamsSchema,
} from './catalog.validator';

const controller = new FnbCatalogController();
const router = Router();

router.get('/food-categories', controller.listFoodCategories.bind(controller));
router.post('/food-categories', controller.createFoodCategory.bind(controller));
router.get(
  '/food-categories/:id',
  validateRequest({ params: foodCategoryIdParamsSchema }),
  controller.getFoodCategoryById.bind(controller),
);
router.put(
  '/food-categories/:id',
  validateRequest({ params: foodCategoryIdParamsSchema }),
  controller.updateFoodCategory.bind(controller),
);
router.get(
  '/food-categories/:id/content',
  validateRequest({ params: foodCategoryContentParamsSchema }),
  controller.getFoodCategoryContent.bind(controller),
);
router.put(
  '/food-categories/:id/content',
  validateRequest({ params: foodCategoryContentParamsSchema }),
  controller.putFoodCategoryContent.bind(controller),
);

router.get('/stations', controller.listStations.bind(controller));
router.post('/stations', controller.createStation.bind(controller));
router.get(
  '/stations/:id',
  validateRequest({ params: stationIdParamsSchema }),
  controller.getStationById.bind(controller),
);
router.put(
  '/stations/:id',
  validateRequest({ params: stationIdParamsSchema }),
  controller.updateStation.bind(controller),
);

router.get('/vip-programs', controller.listVipPrograms.bind(controller));
router.post('/vip-programs', controller.createVipProgram.bind(controller));
router.get(
  '/vip-programs/:id',
  validateRequest({ params: vipProgramIdParamsSchema }),
  controller.getVipProgramById.bind(controller),
);
router.put(
  '/vip-programs/:id',
  validateRequest({ params: vipProgramIdParamsSchema }),
  controller.updateVipProgram.bind(controller),
);

export default router;
