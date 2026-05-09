import { Router } from 'express';
import { SeatLayoutController } from './seat-layout.controller';

const seatLayoutController = new SeatLayoutController();
const router = Router();

router.get('/health', seatLayoutController.getHealth.bind(seatLayoutController));

router.get('/seat-price', seatLayoutController.getSeatPrice.bind(seatLayoutController));

export default router;
