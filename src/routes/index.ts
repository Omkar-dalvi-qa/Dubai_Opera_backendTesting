import { Router } from 'express';

import dashboardRoutes from '@/modules/dashboard/index';
import posRoutes from '@/modules/pos/index';

const router = Router();

router.use('/', dashboardRoutes);
router.use('/api', posRoutes);

export default router;
