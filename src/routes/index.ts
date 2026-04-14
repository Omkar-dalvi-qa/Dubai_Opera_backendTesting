import { Router } from 'express';

import dashboardRoutes from '@/modules/dashboard/index';
// import languageRoutes from '@/modules/dashboard/language/language.route';
import posRoutes from '@/modules/pos/index';
import authRoutes from '@/modules/auth/auth.route';
import loyaltyRoutes from '@/modules/loyalty/index';
import externalRoutes from '@/modules/external/external.route';
import courseRoutes from '@/modules/course/course.route';
import paymentRoutes from '@/modules/payment/payment.route';

const router = Router();

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/pos', posRoutes);
router.use('/', loyaltyRoutes);
router.use('/external', externalRoutes);
router.use('/courses', courseRoutes);
router.use('/payment', paymentRoutes);

export default router;
