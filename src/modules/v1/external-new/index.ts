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
import cashCardRoutes from './cash-card/cash-card.route';
import { verifyExternalAccessKey } from '@/middleware/externalAuth';
import eventRoutes from './event/event.route';

const router = Router();

router.use('/seat-layout', seatLayoutRoutes);

router.use(verifyExternalAccessKey);

router.use('/products', productRoutes);
router.use('/schedules', scheduleRoutes);
router.use('/booking', bookingRoutes);
router.use('/offers', offerRoutes);
router.use('/search', searchRoutes);
router.use('/organisers', organiserRoutes);
router.use('/master', masterRoutes);
router.use('/addons', addonRoutes);
router.use('/cash-card', cashCardRoutes);
router.use('/customer', customerRoutes);
router.use('/event', eventRoutes);

export default router;
