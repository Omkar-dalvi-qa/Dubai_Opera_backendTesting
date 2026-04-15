import { Router } from 'express';

import dashboardRoutes from '@/modules/dashboard/index';
// import languageRoutes from '@/modules/dashboard/language/language.route';
import posRoutes from '@/modules/pos/index';
import authRoutes from '@/modules/auth/auth.route';
import emaarPaasAuthRoutes from '@/modules/emaarPaasAuth/emaarPaasAuth.route';
import loyaltyRoutes from '@/modules/loyalty/index';
import externalRoutes from '@/modules/external/external.route';
import courseRoutes from '@/modules/course/course.route';
import paymentRoutes from '@/modules/payment/payment.route';
import { createPerMinuteRateLimiter } from '@/middleware/security';

const router = Router();

const authRateLimit = createPerMinuteRateLimiter(2000);
const dashboardRateLimit = createPerMinuteRateLimiter(2000);
const loyaltyRateLimit = createPerMinuteRateLimiter(2000);
const externalRateLimit = createPerMinuteRateLimiter(800);
const paymentRateLimit = createPerMinuteRateLimiter(800);

router.use('/auth', authRateLimit, authRoutes);
router.use('/emaar-paas-auth', authRateLimit, emaarPaasAuthRoutes);
router.use('/dashboard', dashboardRateLimit, dashboardRoutes);
router.use('/pos', posRoutes);
router.use('/external', externalRateLimit, externalRoutes);
router.use('/courses', courseRoutes);
router.use('/payment', paymentRateLimit, paymentRoutes);
router.use('/', loyaltyRateLimit, loyaltyRoutes);

export default router;
