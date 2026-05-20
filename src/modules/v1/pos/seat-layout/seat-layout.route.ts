import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { getSeatLayoutPublicParamsSchema } from '../../dashboard/seat-layout/seat-layout.validator';
import { SeatLayoutController } from './seat-layout.controller';
import { getSeatLayoutByScheduleParamsSchema } from './seat-layout.validator';
import { requireActivePosSession } from '@/middleware/requireActivePosSession';
import { verifyUserToken } from '@/middleware/authmiddleware';

const seatLayoutController = new SeatLayoutController();

const router = Router();

router.get(
  '/:schedule_id/new',
  verifyUserToken,
  requireActivePosSession,
  validateRequest({ params: getSeatLayoutByScheduleParamsSchema }),
  (seatLayoutController as any).getSeatLayoutByScheduleNew.bind(seatLayoutController),
);

// Seat Layout Routes
router.get(
  '/get-seat-layout/:layout_chart_id/:event_config_id',
  verifyUserToken,
  requireActivePosSession,
  validateRequest({ params: getSeatLayoutPublicParamsSchema }),
  (seatLayoutController as any).getSeatLayoutPublic.bind(seatLayoutController),
);

export default router;
