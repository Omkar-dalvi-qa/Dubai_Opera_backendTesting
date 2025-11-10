import { Router } from 'express';
import rolesRoutes from '@/modules/dashboard/roles/roles.route';
import usersRoutes from '@/modules/dashboard/users/users.route';

const router = Router();

router.use('/roles', rolesRoutes);
router.use('/users', usersRoutes);

export default router;
