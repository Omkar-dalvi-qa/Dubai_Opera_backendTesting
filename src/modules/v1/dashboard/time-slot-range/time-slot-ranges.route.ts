import { Router } from 'express';

import { TimeSlotRangeController } from './time-slot-ranges.controller';
import {
  createTimeSlotRangeBodySchema,
  getAllTimeSlotRangesQuerySchema,
  timeSlotRangeIdParamsSchema,
  updateTimeSlotRangeBodySchema,
  deleteBulkTimeSlotRangeQuerySchema,
} from './time-slot-ranges.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const timeSlotRangeController = new TimeSlotRangeController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllTimeSlotRangesQuerySchema,
  }),
  timeSlotRangeController.getAllTimeSlotRanges,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: timeSlotRangeIdParamsSchema,
  }),
  timeSlotRangeController.getTimeSlotRangeById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createTimeSlotRangeBodySchema,
  }),
  timeSlotRangeController.createTimeSlotRange,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: timeSlotRangeIdParamsSchema,
    body: updateTimeSlotRangeBodySchema,
  }),
  timeSlotRangeController.updateTimeSlotRange,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkTimeSlotRangeQuerySchema,
  }),
  timeSlotRangeController.deleteTimeSlotRangeBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: timeSlotRangeIdParamsSchema,
  }),
  timeSlotRangeController.deleteTimeSlotRange,
);

export default router;

