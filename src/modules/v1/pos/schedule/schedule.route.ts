import { Router } from 'express';

import { ScheduleController } from './schedule.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { requireActivePosSession } from '@/middleware/requireActivePosSession';

const scheduleController = new ScheduleController();

const router = Router();

router.get('/', verifyUserToken,requireActivePosSession, scheduleController.getAllSchedules);

router.get('/time-slots', verifyUserToken,requireActivePosSession, scheduleController.getProductTimeSlots);

router.get('/event-occurrences', verifyUserToken,requireActivePosSession, scheduleController.getEventOccurrences);

router.post('/seat-prices', verifyUserToken,requireActivePosSession, scheduleController.getSeatPrices);

router.get('/price-card-classes', verifyUserToken,requireActivePosSession, scheduleController.getPriceCardClasses);

router.get(
  '/ticket-variants',
  verifyUserToken,
  requireActivePosSession,
  scheduleController.getScheduleTicketVariants,
);

export default router;
