import { Router } from 'express';
import { BookingController } from './booking.controller';
import { validateRequest } from '@/middleware/validateRequest';
import {
  bookingDetailsByTransactionIdParamsSchema,
  checkoutBodySchema,
  redeemBookingsBodySchema,
  reserveBodySchema,
} from './booking.validators';

const bookingController = new BookingController();
const router = Router();

router.get('/health', bookingController.getHealth.bind(bookingController));

// Reserve
router.post(
  '/reserve',
  validateRequest({ body: reserveBodySchema }),
  bookingController.reserve.bind(bookingController),
);

// Checkout
router.post(
  '/checkout',
  validateRequest({ body: checkoutBodySchema }),
  bookingController.checkout.bind(bookingController),
);

// Booking details by transaction id
router.get(
  '/transaction/:transaction_id',
  validateRequest({ params: bookingDetailsByTransactionIdParamsSchema }),
  bookingController.getBookingDetailsByTransactionId.bind(bookingController),
);

// Redeem bookings
router.post(
  '/redeem',
  validateRequest({ body: redeemBookingsBodySchema }),
  bookingController.redeemBookings.bind(bookingController),
);

export default router;
