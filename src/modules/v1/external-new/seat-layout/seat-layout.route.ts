import { Router } from 'express';
import { SeatLayoutController } from './seat-layout.controller';
import { validateRequest } from '@/middleware/validateRequest';
import {
  getSeatLayoutPublicParamsSchema,
  seatLayoutSocketPolicyParamsSchema,
  seatLayoutSocketPolicyQuerySchema,
  getSeatPriceBodySchema,
} from './seat-layout.validators';
import { verifyExternalAccessKey } from '@/middleware/externalAuth';

const seatLayoutController = new SeatLayoutController();
const router = Router();

router.get(
  '/get-seat-layout/:layout_chart_id/:event_config_id',
  validateRequest({ params: getSeatLayoutPublicParamsSchema }),
  seatLayoutController.getSeatLayoutPublic.bind(seatLayoutController),
);

router.get(
  '/business-units/:business_unit_id/seat-layout-socket-policy',
  validateRequest({
    params: seatLayoutSocketPolicyParamsSchema,
    query: seatLayoutSocketPolicyQuerySchema,
  }),
  seatLayoutController.getSeatLayoutSocketPolicy.bind(seatLayoutController),
);

router.use(verifyExternalAccessKey);

router.get(
  '/seat-price',
  validateRequest({ body: getSeatPriceBodySchema }),
  seatLayoutController.getSeatPrice.bind(seatLayoutController),
);

export default router;
