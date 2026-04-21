import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbVendorsController } from './vendors.controller';
import {
  rawMaterialVendorIdParamsSchema,
  vendorIdParamsSchema,
  vendorRateIdParamsSchema,
} from './vendors.validator';

const controller = new FnbVendorsController();
const router = Router();

router.get('/vendors', controller.listVendors.bind(controller));
router.post('/vendors', controller.createVendor.bind(controller));
router.get(
  '/vendors/:id',
  validateRequest({ params: vendorIdParamsSchema }),
  controller.getVendorById.bind(controller),
);
router.put(
  '/vendors/:id',
  validateRequest({ params: vendorIdParamsSchema }),
  controller.updateVendor.bind(controller),
);

router.get('/raw-material-vendors', controller.listRawMaterialVendors.bind(controller));
router.post('/raw-material-vendors', controller.createRawMaterialVendor.bind(controller));
router.put(
  '/raw-material-vendors/:id',
  validateRequest({ params: rawMaterialVendorIdParamsSchema }),
  controller.updateRawMaterialVendor.bind(controller),
);

router.get('/vendor-rates', controller.listVendorRates.bind(controller));
router.post('/vendor-rates', controller.createVendorRate.bind(controller));
router.put(
  '/vendor-rates/:id',
  validateRequest({ params: vendorRateIdParamsSchema }),
  controller.updateVendorRate.bind(controller),
);

export default router;
