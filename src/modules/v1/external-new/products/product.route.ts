import { Router } from 'express';
import { ProductController } from './product.controller';

const productController = new ProductController();
const router = Router();

router.get('/health', productController.getHealth.bind(productController));

// Get all products accessible to the distributor
router.get('/', productController.getAllProducts.bind(productController));

// get product by slug
router.get('/:slug', productController.getProductBySlug.bind(productController));


export default router;
