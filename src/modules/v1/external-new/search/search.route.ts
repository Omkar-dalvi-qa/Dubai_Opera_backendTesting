import { Router } from 'express';
import { SearchController } from './search.controller';

const searchController = new SearchController();
const router = Router();

router.get('/health', searchController.getHealth.bind(searchController));

router.get('/', searchController.search.bind(searchController));

export default router;
