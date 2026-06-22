import { Router } from 'express';
import { ScheduleSwapController } from './schedule-swap.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new ScheduleSwapController();
const router = Router();

router.use(verifyUserToken);

router.post('/check', controller.check);
router.post('/swap', controller.swap);

export default router;
