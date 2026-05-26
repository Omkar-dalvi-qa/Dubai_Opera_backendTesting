import { Router } from 'express';

import { ReservationsController } from './reservations.controller';
import {
  deactivateReservationsBodySchema,
  getOpenReservationsQuerySchema,
} from './reservations.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new ReservationsController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({ query: getOpenReservationsQuerySchema }),
  controller.getOpenReservations.bind(controller),
);

router.patch(
  '/deactivate',
  verifyUserToken,
  validateRequest({ body: deactivateReservationsBodySchema }),
  controller.deactivateReservations.bind(controller),
);

export default router;
