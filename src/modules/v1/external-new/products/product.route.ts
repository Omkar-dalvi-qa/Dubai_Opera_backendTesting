import { Router } from 'express';
import { ProductController } from './product.controller';

const productController = new ProductController();
const router = Router();

router.get('/health', productController.getHealth.bind(productController));

export default router;
