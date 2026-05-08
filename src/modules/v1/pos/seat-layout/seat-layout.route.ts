import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { getSeatLayoutPublicParamsSchema } from '../../dashboard/seat-layout/seat-layout.validator';
import { SeatLayoutController } from './seat-layout.controller';

const seatLayoutController = new SeatLayoutController();

const router = Router();

// Seat Layout Routes
router.get(
  '/get-seat-layout/:layout_chart_id/:event_config_id',
  validateRequest({ params: getSeatLayoutPublicParamsSchema }),
  (seatLayoutController as any).getSeatLayoutPublic.bind(seatLayoutController),
);

export default router;
