import { Router } from 'express';

import { ScheduleController } from './schedule.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const scheduleController = new ScheduleController();

const router = Router();

router.get('/', verifyUserToken, scheduleController.getAllSchedules);

router.get('/time-slots', verifyUserToken, scheduleController.getProductTimeSlots);

router.get('/event-occurrences', verifyUserToken, scheduleController.getEventOccurrences);

router.post('/seat-prices', verifyUserToken, scheduleController.getSeatPrices);

router.get('/price-card-classes', verifyUserToken, scheduleController.getPriceCardClasses);

export default router;
