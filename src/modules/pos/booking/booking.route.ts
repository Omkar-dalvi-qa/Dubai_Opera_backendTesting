import { Router } from 'express';

import { BookingController } from './booking.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const bookingController = new BookingController();

const router = Router();

router.post('/reservation', verifyUserToken, bookingController.upsertReservation);
router.post('/reservation/:id/hold', verifyUserToken, bookingController.holdReservation);
router.delete('/reservation/:id', verifyUserToken, bookingController.cancelReservation);
router.get('/reservation/:reservation_id/addons', verifyUserToken, bookingController.getAddons);

router.post('/transaction/:reservation_id', verifyUserToken, bookingController.createTransaction);
router.get('/transaction/:transaction_id', verifyUserToken, bookingController.getBookingDetails);
export default router;
