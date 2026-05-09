import { Router } from 'express';
import { BookingController } from './booking.controller';

const bookingController = new BookingController();
const router = Router();

router.get('/health', bookingController.getHealth.bind(bookingController));

export default router;
