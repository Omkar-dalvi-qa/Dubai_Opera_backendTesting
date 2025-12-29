import { Router } from 'express';

import dashboardRoutes from '@/modules/dashboard/index';
// import languageRoutes from '@/modules/dashboard/language/language.route';
import posRoutes from '@/modules/pos/index';
import authRoutes from '@/modules/auth/auth.route';
import loyaltyRoutes from '@/modules/loyalty/index';
import externalRoutes from '@/modules/external/external.route';
import reportRoutes from '@/modules/report/report.route';
import testRoutes from '@/modules/test/test.route';

const router = Router();

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/report', reportRoutes);
router.use('/pos', posRoutes);
router.use('/', loyaltyRoutes);
router.use('/external', externalRoutes);
router.use('/test', testRoutes);

export default router;
