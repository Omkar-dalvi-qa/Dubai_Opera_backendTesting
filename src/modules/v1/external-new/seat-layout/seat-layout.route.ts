import { Router } from 'express';
import { SeatLayoutController } from './seat-layout.controller';

const seatLayoutController = new SeatLayoutController();
const router = Router();

router.get('/health', seatLayoutController.getHealth.bind(seatLayoutController));

export default router;
