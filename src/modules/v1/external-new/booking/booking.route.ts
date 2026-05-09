import { Router } from 'express';
import { BookingController } from './booking.controller';

const bookingController = new BookingController();
const router = Router();

router.get('/health', bookingController.getHealth.bind(bookingController));

// Reserve
router.post('/reserve', bookingController.reserve.bind(bookingController));

// Checkout
router.post('/checkout', bookingController.checkout.bind(bookingController));

// Booking details by transaction id
router.get('/transaction/:transaction_id', bookingController.getBookingDetailsByTransactionId.bind(bookingController));

// Redeem bookings
router.post('/redeem', bookingController.redeemBookings.bind(bookingController));



export default router;
