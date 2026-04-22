import { Router } from 'express';

import { PaymentModeController } from './payment-mode.controller';
import {
  createPaymentModeBodySchema,
  getAllPaymentModesQuerySchema,
  paymentModeIdParamsSchema,
  updatePaymentModeBodySchema,
} from './payment-mode.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const paymentModeController = new PaymentModeController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllPaymentModesQuerySchema,
  }),
  paymentModeController.getAllPaymentModes,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: paymentModeIdParamsSchema,
  }),
  paymentModeController.getPaymentModeById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createPaymentModeBodySchema,
  }),
  paymentModeController.createPaymentMode,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: paymentModeIdParamsSchema,
    body: updatePaymentModeBodySchema,
  }),
  paymentModeController.updatePaymentMode,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: paymentModeIdParamsSchema,
  }),
  paymentModeController.deletePaymentMode,
);

export default router;

