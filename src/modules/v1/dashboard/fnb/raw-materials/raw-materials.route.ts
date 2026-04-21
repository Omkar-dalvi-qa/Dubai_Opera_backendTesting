import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbRawMaterialsController } from './raw-materials.controller';
import { rawMaterialCategoryIdParamsSchema, rawMaterialIdParamsSchema } from './raw-materials.validator';

const controller = new FnbRawMaterialsController();
const router = Router();

router.get('/raw-material-categories', controller.listRawMaterialCategories.bind(controller));
router.post('/raw-material-categories', controller.createRawMaterialCategory.bind(controller));
router.get(
  '/raw-material-categories/:id',
  validateRequest({ params: rawMaterialCategoryIdParamsSchema }),
  controller.getRawMaterialCategoryById.bind(controller),
);
router.put(
  '/raw-material-categories/:id',
  validateRequest({ params: rawMaterialCategoryIdParamsSchema }),
  controller.updateRawMaterialCategory.bind(controller),
);

router.get('/raw-materials', controller.listRawMaterials.bind(controller));
router.post('/raw-materials', controller.createRawMaterial.bind(controller));
router.post(
  '/raw-materials/:id/uom-from-material',
  validateRequest({ params: rawMaterialIdParamsSchema }),
  controller.getUomFromRawMaterial.bind(controller),
);
router.get(
  '/raw-materials/:id',
  validateRequest({ params: rawMaterialIdParamsSchema }),
  controller.getRawMaterialById.bind(controller),
);
router.put(
  '/raw-materials/:id',
  validateRequest({ params: rawMaterialIdParamsSchema }),
  controller.updateRawMaterial.bind(controller),
);

export default router;
