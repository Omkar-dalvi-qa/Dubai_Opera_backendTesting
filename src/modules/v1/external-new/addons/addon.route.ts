import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { AddonController } from './addon.controller';
import {
  orderIdParamsSchema,
  postCheckoutAddonsCheckoutBodySchema,
  postCheckoutAddonsReserveBodySchema,
  reservationIdParamsSchema,
} from './addon.validators';

const addonController = new AddonController();
const router = Router();

router.get(
  '/list/:reservation_id',
  validateRequest({
    params: reservationIdParamsSchema,
  }),
  addonController.getValidReservationAddons.bind(addonController),
);

router.get(
  '/:order_id',
  validateRequest({
    params: orderIdParamsSchema,
  }),
  addonController.getAddonsByOrderId.bind(addonController),
);

router.post(
  '/:order_id/reserve',
  validateRequest({
    params: orderIdParamsSchema,
    body: postCheckoutAddonsReserveBodySchema,
  }),
  addonController.reservePostCheckoutAddons.bind(addonController),
);

router.post(
  '/:order_id/checkout',
  validateRequest({
    params: orderIdParamsSchema,
    body: postCheckoutAddonsCheckoutBodySchema,
  }),
  addonController.checkoutPostCheckoutAddons.bind(addonController),
);

export default router;
