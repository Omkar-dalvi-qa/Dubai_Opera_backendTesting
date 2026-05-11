import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { MasterController } from './master.controller';
import { getEventCategoriesQuerySchema } from './master.validators';

const masterController = new MasterController();
const router = Router();

// Get all event series accessible to the distributor
router.get('/series', masterController.getAllEventSeries.bind(masterController));

// Get series by slug
router.get('/series/:slug', masterController.getSeriesBySlug.bind(masterController));

// Get all event seasons accessible to the distributor
router.get('/seasons', masterController.getAllEventSeasons.bind(masterController));

router.get('/seasons/:slug', masterController.getSeasonBySlug.bind(masterController));

// Get all event categories accessible to the distributor
router.get(
  '/categories',
  validateRequest({
    query: getEventCategoriesQuerySchema,
  }),
  masterController.getAllEventCategories.bind(masterController),
);

// Get all event screens accessible to the distributor
router.get('/screens', masterController.getAllEventScreens.bind(masterController));

// payment modes
router.get('/payment-modes', masterController.getAllPaymentModes.bind(masterController));

export default router;
