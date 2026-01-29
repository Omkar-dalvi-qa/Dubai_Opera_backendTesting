import { Router } from 'express';
import schedulerRoute from './scheduler/scheduler.route';
import roasterRoute from './roaster/roaster.route';

const router = Router();


router.use('/schedule', schedulerRoute);
router.use('/roaster', roasterRoute);

export default router;
