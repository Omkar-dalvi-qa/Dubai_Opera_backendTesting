import { Router } from 'express';
import { BookingController } from './booking.controller';
import { validateRequest } from '@/middleware/validateRequest';
import {
  bookingDetailsByTransactionIdParamsSchema,
  checkoutBodySchema,
  redeemBookingsBodySchema,
  reservationIdParamsSchema,
  reserveBodySchema,
  ticketPdfParamsSchema,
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

// Get reservation details
router.get(
  '/reservation/:reservation_id',
  validateRequest({ params: reservationIdParamsSchema }),
  bookingController.getReservationDetails.bind(bookingController),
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

// ticket pdf
router.get(
  '/ticket-pdf/:transaction_id',
  validateRequest({ params: ticketPdfParamsSchema }),
  bookingController.getTicketPdf.bind(bookingController),
);

// payment
router.post(
  '/upg-payment/:reservation_id',
  bookingController.payment.bind(bookingController),
);

export default router;
