import { Router } from 'express';

import { BookingController } from './booking.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const bookingController = new BookingController();

const router = Router();

router.get(
  '/reservations/:selected_tab?',
  verifyUserToken,
  bookingController.getAllReservationDetails,
);
router.get('/reservation/:reservation_id', verifyUserToken, bookingController.getReservationById);
router.get('/reservation/:reservation_id/addons', verifyUserToken, bookingController.getAddons);
router.post('/upgPayment/:reservation_id', verifyUserToken, bookingController.upgPayment);
router.post('/pay-later/:reservation_id', verifyUserToken, bookingController.payLater);
router.post('/reservation', verifyUserToken, bookingController.upsertReservation);
router.post('/reservation/:id/hold', verifyUserToken, bookingController.holdReservation);
router.delete('/reservation/:id', verifyUserToken, bookingController.cancelReservation);

router.get(
  '/transactions/:selected_tab?',
  verifyUserToken,
  bookingController.getAllTransactionDetails,
);
router.post('/transaction/:reservation_id', verifyUserToken, bookingController.createTransaction);
router.get(
  '/transaction/:transaction_id/summary',
  verifyUserToken,
  bookingController.getTransactionByIdSummary,
);
router.get('/transaction/:transaction_id', verifyUserToken, bookingController.getBookingDetails);
router.post(
  '/transaction/:transaction_id/swap-seats/preview',
  verifyUserToken,
  bookingController.previewEventSeatSwap,
);
router.post(
  '/transaction/:transaction_id/swap-seats',
  verifyUserToken,
  bookingController.swapEventSeats,
);
router.post(
  '/transaction/:transaction_id/partial-cancel/preview',
  verifyUserToken,
  bookingController.previewPartialCancelEventSeats,
);
router.post(
  '/transaction/:transaction_id/partial-cancel',
  verifyUserToken,
  bookingController.partialCancelEventSeats,
);
// router.delete('/transaction/:transaction_id', verifyUserToken, bookingController.voidTransaction);
router.post(
  '/transaction/:transaction_id/void',
  verifyUserToken,
  bookingController.voidTransaction,
);
router.get('/void-reason', verifyUserToken, bookingController.getVoidReason);

export default router;
