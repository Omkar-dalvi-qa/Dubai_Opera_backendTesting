import { Router } from 'express';
import schedulerRoute from './scheduler/scheduler.route';

const router = Router();


router.use('/schedule', schedulerRoute);

export default router;
