import { Router } from 'express';
import { ScheduleController } from './schedule.controller';

const scheduleController = new ScheduleController();
const router = Router();

router.get('/health', scheduleController.getHealth.bind(scheduleController));

export default router;
