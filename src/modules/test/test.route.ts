import { Router } from 'express';
import { TestController } from './test.controller';

const testController = new TestController();

const router = Router();

// Test routes - No authentication required
router.get('/price-cards', testController.getPriceCards.bind(testController));
router.get('/products', testController.getProducts.bind(testController));

export default router;

