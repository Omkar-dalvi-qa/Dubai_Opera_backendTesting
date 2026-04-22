import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbInventoryController } from './inventory.controller';
import { stockIdParamsSchema, stockInIdParamsSchema, storeIdParamsSchema } from './inventory.validator';

const controller = new FnbInventoryController();
const router = Router();

router.get('/stores', controller.listStores.bind(controller));
router.post('/stores', controller.createStore.bind(controller));
router.put(
  '/stores/:id',
  validateRequest({ params: storeIdParamsSchema }),
  controller.updateStore.bind(controller),
);

router.get('/stock', controller.listStock.bind(controller));
router.put(
  '/stock/:id',
  validateRequest({ params: stockIdParamsSchema }),
  controller.updateStock.bind(controller),
);

router.get('/stock-in', controller.listStockIn.bind(controller));
router.post('/stock-in', controller.createStockIn.bind(controller));
router.put(
  '/stock-in/:id',
  validateRequest({ params: stockInIdParamsSchema }),
  controller.updateStockIn.bind(controller),
);

router.get('/transfer-stock-logs', controller.listTransferStockLogs.bind(controller));
router.post('/transfer-stock', controller.createTransferStock.bind(controller));
router.post('/physical-stock', controller.createPhysicalStock.bind(controller));
router.get('/stock-logs', controller.listStockLogs.bind(controller));
router.get('/stock-deduction-logs', controller.listStockDeductionLogs.bind(controller));

export default router;
