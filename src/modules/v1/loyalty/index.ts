import { Router } from 'express';
import loyaltyRoutes from './loyalty.route';

const router = Router();

router.use('/loyalty', loyaltyRoutes);

export default router;
