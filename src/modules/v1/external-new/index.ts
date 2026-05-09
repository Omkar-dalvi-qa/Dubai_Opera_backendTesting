import { Router } from 'express';
import productRoutes from './products/product.route';
import scheduleRoutes from './schedules/schedule.route';
import seatLayoutRoutes from './seat-layout/seat-layout.route';
import bookingRoutes from './booking/booking.route';
import offerRoutes from './offers/offer.route';
import searchRoutes from './search/search.route';
import organiserRoutes from './organisers/organiser.route';
import contentRoutes from './content/content.route';
import masterRoutes from './master/master.route';
import addonRoutes from './addons/addon.route';

const router = Router();

router.use('/products', productRoutes);
router.use('/schedules', scheduleRoutes);
router.use('/seat-layout', seatLayoutRoutes);
router.use('/booking', bookingRoutes);
router.use('/offers', offerRoutes);
router.use('/search', searchRoutes);
router.use('/organisers', organiserRoutes);
router.use('/content', contentRoutes);
router.use('/master', masterRoutes);
router.use('/addons', addonRoutes);

export default router;
