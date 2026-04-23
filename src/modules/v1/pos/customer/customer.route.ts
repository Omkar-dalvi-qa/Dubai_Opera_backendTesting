import { Router } from 'express';

import { CustomerController } from './customer.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const customerController = new CustomerController();

const router = Router();

router.get('/search', verifyUserToken, customerController.search);
router.post('/create', verifyUserToken, customerController.createCustomer);

export default router;

