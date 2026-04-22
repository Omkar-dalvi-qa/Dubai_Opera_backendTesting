import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbWastageController } from './wastage.controller';
import { wastageIdParamsSchema } from './wastage.validator';

const controller = new FnbWastageController();
const router = Router();

router.get('/wastage', controller.listWastage.bind(controller));
router.post('/wastage', controller.createWastage.bind(controller));
router.put(
  '/wastage/:id/lines',
  validateRequest({ params: wastageIdParamsSchema }),
  controller.putWastageLines.bind(controller),
);
router.put(
  '/wastage/:id',
  validateRequest({ params: wastageIdParamsSchema }),
  controller.updateWastage.bind(controller),
);

router.get('/goods-returns', controller.listGoodsReturns.bind(controller));
router.post('/goods-returns', controller.createGoodsReturn.bind(controller));

export default router;
