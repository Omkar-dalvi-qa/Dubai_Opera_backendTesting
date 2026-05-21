import { Router } from 'express';
import { SeatLayoutController } from './seat-layout.controller';
import { validateRequest } from '@/middleware/validateRequest';
import {
  // getSeatLayoutPublicParamsSchema,
  // seatLayoutSocketPolicyParamsSchema,
  // seatLayoutSocketPolicyQuerySchema,
  // getSeatPriceBodySchema,
  getSeatLayoutByScheduleParamsSchema,
} from './seat-layout.validators';
import { verifyExternalAccessKey } from '@/middleware/externalAuth';

const seatLayoutController = new SeatLayoutController();
const router = Router();

router.use(verifyExternalAccessKey);


// router.get(
//   '/seat-price',
//   validateRequest({ body: getSeatPriceBodySchema }),
//   seatLayoutController.getSeatPrice.bind(seatLayoutController),
// );

// router.get(
//   '/:schedule_id',
//   validateRequest({ params: getSeatLayoutByScheduleParamsSchema }),
//   seatLayoutController.getSeatLayoutBySchedule.bind(seatLayoutController),
// );

router.get(
  '/:schedule_id',
  validateRequest({ params: getSeatLayoutByScheduleParamsSchema }),
  seatLayoutController.getSeatLayoutByScheduleNew.bind(seatLayoutController),
);

// router.get(
//   '/:layout_chart_id/:event_config_id',
//   validateRequest({ params: getSeatLayoutPublicParamsSchema }),
//   seatLayoutController.getSeatLayoutPublic.bind(seatLayoutController),
// );

// router.get(
//   '/business-units/:business_unit_id/seat-layout-socket-policy',
//   validateRequest({
//     params: seatLayoutSocketPolicyParamsSchema,
//     query: seatLayoutSocketPolicyQuerySchema,
//   }),
//   seatLayoutController.getSeatLayoutSocketPolicy.bind(seatLayoutController),
// );



export default router;
