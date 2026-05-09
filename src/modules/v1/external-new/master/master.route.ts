import { Router } from 'express';
import { MasterController } from './master.controller';

const masterController = new MasterController();
const router = Router();

router.get('/health', masterController.getHealth.bind(masterController));

// Get all event series accessible to the distributor
router.get('/series', productController.getAllEventSeries.bind(productController));

// Get series by slug
router.get('/series/:slug', productController.getSeriesBySlug.bind(productController));

// Get all event seasons accessible to the distributor
router.get('/seasons', productController.getAllEventSeasons.bind(productController));

// Get all event categories accessible to the distributor
router.get('/categories', productController.getAllEventCategories.bind(productController));

// Get all event screens accessible to the distributor
router.get('/screens', productController.getAllEventScreens.bind(productController));

export default router;
