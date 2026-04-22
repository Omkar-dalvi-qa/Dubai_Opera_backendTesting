import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { FnbUnitsController } from './units.controller';
import { uomIdParamsSchema, unitConversionIdParamsSchema } from './units.validator';

const controller = new FnbUnitsController();
const router = Router();

router.get('/units-of-measurement', controller.listUnitsOfMeasurement.bind(controller));
router.post('/units-of-measurement', controller.createUnitOfMeasurement.bind(controller));
router.put(
  '/units-of-measurement/:id',
  validateRequest({ params: uomIdParamsSchema }),
  controller.updateUnitOfMeasurement.bind(controller),
);

router.get('/unit-conversions', controller.listUnitConversions.bind(controller));
router.post('/unit-conversions', controller.createUnitConversion.bind(controller));
router.put(
  '/unit-conversions/:id',
  validateRequest({ params: unitConversionIdParamsSchema }),
  controller.updateUnitConversion.bind(controller),
);

export default router;
