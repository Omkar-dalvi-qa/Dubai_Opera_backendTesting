import { Router } from 'express';

import { BookingController } from './booking.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { requireActivePosSession } from '@/middleware/requireActivePosSession';

const bookingController = new BookingController();

const router = Router();

router.use(verifyUserToken);
router.use(requireActivePosSession);

router.get(
  '/reservations/:selected_tab?',

  bookingController.getAllReservationDetails,
);
router.get('/reservation/:reservation_id', verifyUserToken, bookingController.getReservationById);

router.get('/reservation/:reservation_id/addons', verifyUserToken, bookingController.getAddons);
router.post('/upgPayment/:reservation_id', verifyUserToken, bookingController.upgPayment);
router.post('/pay-later/:reservation_id', verifyUserToken, bookingController.payLater);
router.post('/reservation', verifyUserToken, bookingController.upsertReservation);
router.post(
  '/reservation/:id/gift-card-adjustment',
  verifyUserToken,
  bookingController.updateReservationGiftCardAdjustment,
);
router.post('/reservation/:id/hold', verifyUserToken, bookingController.holdReservation);
router.post('/reservation/:id/activate', verifyUserToken, bookingController.activateReservation);
router.delete('/reservation/:id', verifyUserToken, bookingController.cancelReservation);

router.get(
  '/transactions/:selected_tab?',

  bookingController.getAllTransactionDetails,
);
router.post('/transaction/:reservation_id', verifyUserToken, bookingController.createTransaction);
router.get(
  '/reservation/:reservation_id/split-payments',
  verifyUserToken,
  bookingController.listSplitPayments,
);
router.post(
  '/reservation/:reservation_id/split-payments',
  verifyUserToken,
  bookingController.registerSplitPayment,
);
router.post(
  '/reservation/:reservation_id/split-payments/finalize',
  verifyUserToken,
  bookingController.finalizeSplitCheckout,
);
router.get(
  '/transaction/:order_number/summary',

  bookingController.getTransactionByOrderNumber,
);
router.get('/transaction/:order_number', verifyUserToken, bookingController.getBookingDetails);

router.get(
  '/transaction/:order_number/addons',
  verifyUserToken,
  bookingController.getAddonsByOrderNumber,
);
router.post(
  '/transaction/:order_number/addons/reserve',
  verifyUserToken,
  bookingController.reservePostCheckoutAddons,
);
router.post(
  '/transaction/:order_number/addons/checkout',
  verifyUserToken,
  bookingController.checkoutPostCheckoutAddons,
);
router.post(
  '/transaction/:order_number/swap-seats/preview',

  bookingController.previewEventSeatSwap,
);
router.post(
  '/transaction/:order_number/swap-seats',

  bookingController.swapEventSeats,
);
router.post(
  '/transaction/:order_number/partial-cancel/preview',

  bookingController.previewPartialCancelEventSeats,
);
router.post(
  '/transaction/:order_number/partial-cancel',

  bookingController.partialCancelEventSeats,
);

router.post(
  '/transaction/:order_number/void',

  bookingController.voidTransaction,
);
router.post(
  '/transaction/:order_number/send-email',
  verifyUserToken,
  bookingController.sendBookingConfirmationEmail,
);
router.get('/void-reason', bookingController.getVoidReason);

export default router;
