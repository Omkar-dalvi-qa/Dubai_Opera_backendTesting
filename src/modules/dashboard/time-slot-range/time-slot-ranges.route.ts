import { Router } from 'express';

import { TimeSlotRangeController } from './time-slot-ranges.controller';
import {
  createTimeSlotRangeBodySchema,
  getAllTimeSlotRangesQuerySchema,
  timeSlotRangeIdParamsSchema,
  updateTimeSlotRangeBodySchema,
} from './time-slot-ranges.validator';
import { validateRequest } from '@/middleware/validateRequest';

const timeSlotRangeController = new TimeSlotRangeController();

const router = Router();

router.get(
  '/',
  validateRequest({
    query: getAllTimeSlotRangesQuerySchema,
  }),
  timeSlotRangeController.getAllTimeSlotRanges,
);

router.get(
  '/:id',
  validateRequest({
    params: timeSlotRangeIdParamsSchema,
  }),
  timeSlotRangeController.getTimeSlotRangeById,
);

router.post(
  '/',
  validateRequest({
    body: createTimeSlotRangeBodySchema,
  }),
  timeSlotRangeController.createTimeSlotRange,
);

router.put(
  '/:id',
  validateRequest({
    params: timeSlotRangeIdParamsSchema,
    body: updateTimeSlotRangeBodySchema,
  }),
  timeSlotRangeController.updateTimeSlotRange,
);

router.delete(
  '/:id',
  validateRequest({
    params: timeSlotRangeIdParamsSchema,
  }),
  timeSlotRangeController.deleteTimeSlotRange,
);

export default router;

