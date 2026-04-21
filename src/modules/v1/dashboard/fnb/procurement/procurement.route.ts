import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbProcurementController } from './procurement.controller';
import { invoiceIdParamsSchema, purchaseOrderIdParamsSchema } from './procurement.validator';

const controller = new FnbProcurementController();
const router = Router();

router.get('/purchase-orders', controller.listPurchaseOrders.bind(controller));
router.post('/purchase-orders', controller.createPurchaseOrder.bind(controller));
router.get(
  '/purchase-orders/:id/history',
  validateRequest({ params: purchaseOrderIdParamsSchema }),
  controller.getPurchaseOrderHistory.bind(controller),
);
router.post(
  '/purchase-orders/:id/approve',
  validateRequest({ params: purchaseOrderIdParamsSchema }),
  controller.approvePurchaseOrder.bind(controller),
);
router.get(
  '/purchase-orders/:id',
  validateRequest({ params: purchaseOrderIdParamsSchema }),
  controller.getPurchaseOrderById.bind(controller),
);
router.put(
  '/purchase-orders/:id',
  validateRequest({ params: purchaseOrderIdParamsSchema }),
  controller.updatePurchaseOrder.bind(controller),
);

router.get('/invoices', controller.listInvoices.bind(controller));
router.post('/invoices', controller.createInvoice.bind(controller));
router.get(
  '/invoices/:id',
  validateRequest({ params: invoiceIdParamsSchema }),
  controller.getInvoiceById.bind(controller),
);
router.put(
  '/invoices/:id',
  validateRequest({ params: invoiceIdParamsSchema }),
  controller.updateInvoice.bind(controller),
);

export default router;
