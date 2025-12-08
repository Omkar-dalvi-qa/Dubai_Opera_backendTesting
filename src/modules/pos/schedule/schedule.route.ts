import { Router } from 'express';

import { ScheduleController } from './schedule.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const scheduleController = new ScheduleController();

const router = Router();

router.get('/', verifyUserToken, scheduleController.getAllSchedules);

router.get('/time-slots', verifyUserToken, scheduleController.getProductTimeSlots);

export default router;
