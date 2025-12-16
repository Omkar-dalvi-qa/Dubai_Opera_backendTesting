import { Router } from 'express';

import { CustomerController } from './customer.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const customerController = new CustomerController();

const router = Router();

router.get('/search', verifyUserToken, customerController.search);

export default router;

