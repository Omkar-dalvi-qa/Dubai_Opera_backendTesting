import { Router } from 'express';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { PartialCancelController } from './partial-cancel.controller';
import {
  partialCancelBodySchema,
  transactionOrderNumberParamsSchema,
} from './partial-cancel.validator';

const controller = new PartialCancelController();

const router = Router();

router.get(
  '/transaction/:order_number',
  verifyUserToken,
  validateRequest({
    params: transactionOrderNumberParamsSchema,
  }),
  controller.getBookingDetails.bind(controller),
);

router.post(
  '/transaction/:order_number/partial-cancel/preview',
  verifyUserToken,
  validateRequest({
    params: transactionOrderNumberParamsSchema,
    body: partialCancelBodySchema,
  }),
  controller.previewPartialCancelEventSeats.bind(controller),
);

router.post(
  '/transaction/:order_number/partial-cancel',
  verifyUserToken,
  validateRequest({
    params: transactionOrderNumberParamsSchema,
    body: partialCancelBodySchema,
  }),
  controller.partialCancelEventSeats.bind(controller),
);

export default router;
