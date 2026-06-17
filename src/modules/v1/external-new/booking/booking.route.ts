import { Router } from 'express';
import { BookingController } from './booking.controller';
import { validateRequest } from '@/middleware/validateRequest';
import {
  bookingDetailsByTransactionIdParamsSchema,
  bookingDetailsByTransactionIdQuerySchema,
  checkoutBodySchema,
  redeemBookingsBodySchema,
  reservationIdParamsSchema,
  releaseReservationBodySchema,
  refundBookingBodySchema,
  // reserveBodySchema,
  reserveNewBodySchema,
  ticketPdfParamsSchema,
  bookingDetailsByOrderNumberParamsSchema,
} from './booking.validators';
import { upgPaymentBodySchema, upgPaymentParamsSchema } from '../external.validator';

const bookingController = new BookingController();
const router = Router();

// Redeem bookings
router.post(
  '/redeem',
  validateRequest({ body: redeemBookingsBodySchema }),
  bookingController.redeemBookings.bind(bookingController),
);

router.post(
  '/reserve',
  validateRequest({ body: reserveNewBodySchema }),
  bookingController.reserveNew.bind(bookingController),
);

// Extend Time
router.put(
  '/extend/:reservation_id',
  validateRequest({ params: reservationIdParamsSchema }),
  bookingController.extendTime.bind(bookingController),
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

router.get(
  '/transaction/:transaction_id',
  validateRequest({
    params: bookingDetailsByTransactionIdParamsSchema,
    query: bookingDetailsByTransactionIdQuerySchema,
  }),
  bookingController.getBookingDetailsByTransactionId.bind(bookingController),
);

router.get(
  '/order-detail/:order_number',
  validateRequest({ params: bookingDetailsByOrderNumberParamsSchema }),
  bookingController.getBookingDetailsByOrderNumber.bind(bookingController),
);

// ticket pdf
router.get(
  '/ticket-pdf/:order_number',
  validateRequest({ params: ticketPdfParamsSchema }),
  bookingController.getTicketPdf.bind(bookingController),
);

// payment
router.get('/callback', bookingController.paymentCallback.bind(bookingController));
router.post(
  '/upg-payment/:reservation_id',
  validateRequest({
    params: upgPaymentParamsSchema,
    body: upgPaymentBodySchema,
  }),
  bookingController.payment.bind(bookingController),
);

router.post(
  '/reservations/release',
  validateRequest({
    body: releaseReservationBodySchema,
  }),
  bookingController.releaseReservationSeats.bind(bookingController),
);

router.post(
  '/refund',
  validateRequest({ body: refundBookingBodySchema }),
  bookingController.refundBooking.bind(bookingController),
);

export default router;
