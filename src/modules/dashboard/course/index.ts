import { Router } from 'express';
import schedulerRoute from './scheduler/scheduler.route';
import roasterRoute from './roaster/roaster.route';
import roasterV1Route from './roaster-v1/roaster.route';

const router = Router();


router.use('/schedule', schedulerRoute);
router.use('/roaster', roasterRoute);
router.use('/roaster-v1', roasterV1Route);

export default router;
