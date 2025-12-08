import { Router } from 'express';

import { ProductController } from './product.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const productController = new ProductController();

const router = Router();

router.get('/', verifyUserToken, productController.getAllProducts);

export default router;
