import { Router } from 'express';

import dashboardRoutes from '@/modules/dashboard/index';
import posRoutes from '@/modules/pos/index';
import authRoutes from '@/modules/auth/auth.route';


const router = Router();

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/pos', posRoutes);


export default router;
