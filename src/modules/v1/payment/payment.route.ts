import { Router } from 'express';

import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { PaymentController } from './payment.controller';
import {
  getPaymentStatusBodySchema,
  initiateRedirectBodySchema,
  initiateUpgPaymentBodySchema,
  validatePayLaterParamsSchema,
} from '@/modules/v1/payment/payment.validator';

const controller = new PaymentController();
const router = Router();

/**
 * Payment gateway (UPG) proxy routes.
 * These routes keep gateway credentials server-side (env) and validate payloads.
 */

// Generate jwt-token (returns `{ jwt_token }`)
router.post('/token', controller.createToken.bind(controller));

// Initiate payment (returns gateway JSON; typically includes `paymentUrl`)
router.post(
  '/initiate',
  validateRequest({ body: initiateUpgPaymentBodySchema }),
  controller.initiate.bind(controller),
);

router.post(
  '/initiate-redirect',
  validateRequest({ body: initiateRedirectBodySchema }),
  controller.initiateRedirect.bind(controller),
);

// Get payment status
router.post(
  '/status',
  validateRequest({ body: getPaymentStatusBodySchema }),
  controller.getStatus.bind(controller),
);

// Reservation-based UPG payment (token -> initiate)
router.post('/upgPayment/:reservation_id', verifyUserToken, controller.upgPayment.bind(controller));

router.get('/callback', controller.callback.bind(controller));
router.get(
  '/pay-later/validate/:reservation_id',
  validateRequest({ params: validatePayLaterParamsSchema }),
  controller.validatePayLaterLink.bind(controller),
);
router.get(
  '/pay-later/redirect/:reservation_id',
  validateRequest({ params: validatePayLaterParamsSchema }),
  controller.redirectPayLaterLink.bind(controller),
);

export default router;
