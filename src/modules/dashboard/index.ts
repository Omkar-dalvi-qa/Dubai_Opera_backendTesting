import { Router } from 'express';
import aggregatorRoutes from '@/modules/dashboard/aggregator/aggregators.route';
import authRoutes from '@/modules/dashboard/auth/auth.route';
import categoryRoutes from '@/modules/dashboard/category/categories.route';
import businessUnitRoutes from '@/modules/dashboard/business-unit/business-unit.route';
import locationRoutes from '@/modules/dashboard/location/location.route';
import subLocationRoutes from '@/modules/dashboard/sub-location/sub-location.route';
import organizationsRoutes from '@/modules/dashboard/organization/organizations.route';
import rolesRoutes from '@/modules/dashboard/roles/roles.route';
import ticketClassRoutes from '@/modules/dashboard/ticket-class/ticket-classes.route';
import ticketTypeRoutes from '@/modules/dashboard/ticket-type/ticket-types.route';
import taxTypeRoutes from '@/modules/dashboard/tax-type/tax-types.route';
import timeSlotRangeRoutes from '@/modules/dashboard/time-slot-range/time-slot-ranges.route';
import usersRoutes from '@/modules/dashboard/users/users.route';
import menusRoutes from '@/modules/dashboard/menus/menus.route';
import countryRoutes from '@/modules/dashboard/country/countries.route';
import cityRoutes from '@/modules/dashboard/city/cities.route';

const router = Router();

router.use('/auth', authRoutes);
router.use('/roles', rolesRoutes);
router.use('/users', usersRoutes);
router.use('/organizations', organizationsRoutes);
router.use('/business-units', businessUnitRoutes);
router.use('/locations', locationRoutes);
router.use('/sub-locations', subLocationRoutes);
router.use('/aggregators', aggregatorRoutes);
router.use('/ticket-classes', ticketClassRoutes);
router.use('/ticket-types', ticketTypeRoutes);
router.use('/tax-types', taxTypeRoutes);
router.use('/time-slot-ranges', timeSlotRangeRoutes);``
router.use('/categories', categoryRoutes);
router.use('/menus', menusRoutes);
router.use('/country', countryRoutes);
router.use('/city', cityRoutes);

export default router;
