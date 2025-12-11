import { Router } from 'express';

import dashboardRoutes from '@/modules/dashboard/index';
import posRoutes from '@/modules/pos/index';
import authRoutes from '@/modules/auth/auth.route';
import loyaltyRoutes from '@/modules/loyalty/index';

const router = Router();

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/pos', posRoutes);
router.use('/', loyaltyRoutes);

export default router;
