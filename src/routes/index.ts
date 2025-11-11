import { Router } from 'express';

import dashboardRoutes from '@/modules/dashboard/index';
import posRoutes from '@/modules/pos/index';

const router = Router();

router.use('/dashboard', dashboardRoutes);
router.use('/pos', posRoutes);

export default router;
