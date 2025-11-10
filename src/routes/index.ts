import { Router } from 'express';
import aggregatorRoutes from '@/modules/dashboard/aggregator/aggregators.route';
import businessUnitRoutes from '@/modules/dashboard/business-unit/business-unit.route';
import locationRoutes from '@/modules/dashboard/location/location.route';
import organizationsRoutes from '@/modules/dashboard/organization/organizations.route';
import rolesRoutes from '@/modules/dashboard/roles/roles.route';
import ticketClassRoutes from '@/modules/dashboard/ticket-class/ticket-classes.route';
import ticketTypeRoutes from '@/modules/dashboard/ticket-type/ticket-types.route';
import usersRoutes from '@/modules/dashboard/users/users.route';

const router = Router();

router.use('/roles', rolesRoutes);
router.use('/users', usersRoutes);
router.use('/organizations', organizationsRoutes);
router.use('/business-units', businessUnitRoutes);
router.use('/locations', locationRoutes);
router.use('/aggregators', aggregatorRoutes);
router.use('/ticket-classes', ticketClassRoutes);
router.use('/ticket-types', ticketTypeRoutes);

export default router;
