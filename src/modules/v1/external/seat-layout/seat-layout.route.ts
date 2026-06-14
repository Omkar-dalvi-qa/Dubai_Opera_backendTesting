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

router.get(
  '/by-schedule/:schedule_id',
  validateRequest({ params: getSeatLayoutByScheduleParamsSchema }),
  seatLayoutController.getSeatLayoutByScheduleNewByScheduleId.bind(seatLayoutController),
);

router.get(
  '/:schedule_id',
  validateRequest({ params: getSeatLayoutByScheduleParamsSchema }),
  seatLayoutController.getSeatLayoutByScheduleNew.bind(seatLayoutController),
);

router.get(
  '/schedule/:schedule_id',
  validateRequest({ params: getSeatLayoutByScheduleParamsSchema }),
  seatLayoutController.getSeatLayoutBasic.bind(seatLayoutController),
);

export default router;
