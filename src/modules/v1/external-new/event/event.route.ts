import { Router } from 'express';
import { MasterController } from './event.controller';

const masterController = new MasterController();
const router = Router();

// Get all event series accessible to the distributor
router.get('/series', masterController.getAllEventSeries.bind(masterController));

// Get series by slug
router.get('/series/:slug', masterController.getSeriesBySlug.bind(masterController));

// Get all event seasons accessible to the distributor
router.get('/seasons', masterController.getAllEventSeasons.bind(masterController));

router.get('/seasons/:slug', masterController.getSeasonBySlug.bind(masterController));

export default router;
