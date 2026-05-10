import { Router } from 'express';
import productRoutes from './products/product.route';
import scheduleRoutes from './schedules/schedule.route';
import seatLayoutRoutes from './seat-layout/seat-layout.route';
import bookingRoutes from './booking/booking.route';
import offerRoutes from './offers/offer.route';
import searchRoutes from './search/search.route';
import organiserRoutes from './organisers/organiser.route';

import masterRoutes from './master/master.route';
import addonRoutes from './addons/addon.route';
import customerRoutes from './customer/customer.route';
import { verifyExternalAccessKey } from '@/middleware/externalAuth';

const router = Router();

router.use('/layout', seatLayoutRoutes);

router.use(verifyExternalAccessKey);

router.use('/products', productRoutes);
router.use('/schedules', scheduleRoutes);
router.use('/booking', bookingRoutes);
router.use('/offers', offerRoutes);
router.use('/search', searchRoutes);
router.use('/organisers', organiserRoutes);
router.use('/master', masterRoutes);
router.use('/addons', addonRoutes);
router.use('/customer', customerRoutes);

export default router;
