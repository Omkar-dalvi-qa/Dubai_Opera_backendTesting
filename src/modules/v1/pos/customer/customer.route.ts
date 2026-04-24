import { Router } from 'express';

import { CustomerController } from './customer.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { requireActivePosSession } from '@/middleware/requireActivePosSession';

const customerController = new CustomerController();

const router = Router();

router.get('/search', verifyUserToken,requireActivePosSession, customerController.search);
router.post('/create', verifyUserToken,requireActivePosSession, customerController.createCustomer);

export default router;

