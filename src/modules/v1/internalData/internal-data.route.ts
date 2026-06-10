import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { InternalDataController } from './internal-data.controller';
import { verifyInternalDataHash } from './internal-data.middleware';
import {
  internalDataBookingsQuerySchema,
  internalDataPaginationQuerySchema,
} from './internal-data.validator';

const controller = new InternalDataController();
const router = Router();

router.use(verifyInternalDataHash);

router.get(
  '/events',
  validateRequest({ query: internalDataPaginationQuerySchema }),
  controller.getPublishedEvents.bind(controller),
);

router.get(
  '/bookings',
  validateRequest({ query: internalDataBookingsQuerySchema }),
  controller.getBookingRecords.bind(controller),
);

router.get(
  '/customers',
  validateRequest({ query: internalDataPaginationQuerySchema }),
  controller.getCustomers.bind(controller),
);

export default router;
