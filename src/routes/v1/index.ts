import { Router } from 'express';

import dashboardRoutes from '@/modules/v1/dashboard/index';
// import languageRoutes from '@/modules/dashboard/language/language.route';
import posRoutes from '@/modules/v1/pos/index';
import authRoutes from '@/modules/v1/auth/auth.route';
import emaarPaasAuthRoutes from '@/modules/v1/emaarPaasAuth/emaarPaasAuth.route';
import loyaltyRoutes from '@/modules/v1/loyalty/index';
// import externalRoutes from '@/modules/v1/external/external.route';
import courseRoutes from '@/modules/v1/course/course.route';
import paymentRoutes from '@/modules/v1/payment/payment.route';
import cashCardRoutes from '@/modules/v1/cashcard/cashcard.route';
import { createPerMinuteRateLimiter } from '@/middleware/security';
import externalV1Routes from '@/modules/v1/external-new/index';
import internalDataRoutes from '@/modules/v1/internalData/internal-data.route';
import importOldBookingRoutes from '@/modules/v1/import_old_booking/import_old_booking.route';

const router = Router();

const authRateLimit = createPerMinuteRateLimiter(2000);
const dashboardRateLimit = createPerMinuteRateLimiter(2000);
const loyaltyRateLimit = createPerMinuteRateLimiter(2000);
const externalRateLimit = createPerMinuteRateLimiter(800);
const paymentRateLimit = createPerMinuteRateLimiter(800);
const internalDataRateLimit = createPerMinuteRateLimiter(200);

router.use('/auth', authRateLimit, authRoutes);
router.use('/emaar-paas-auth', authRateLimit, emaarPaasAuthRoutes);
router.use('/dashboard', dashboardRateLimit, dashboardRoutes);
router.use('/pos', posRoutes);
router.use('/external', externalRateLimit, externalV1Routes);
// router.use('/external', externalRateLimit, externalRoutes);
router.use('/courses', courseRoutes);
router.use('/payment', paymentRateLimit, paymentRoutes);
router.use('/internal-data', internalDataRateLimit, internalDataRoutes);
router.use('/cashcard', cashCardRoutes);
router.use('/import_old_booking', importOldBookingRoutes);
router.use('/', loyaltyRateLimit, loyaltyRoutes);

export default router;
