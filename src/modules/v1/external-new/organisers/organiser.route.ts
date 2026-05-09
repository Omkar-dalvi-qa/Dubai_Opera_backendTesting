import { Router } from 'express';
import { OrganiserController } from './organiser.controller';

const organiserController = new OrganiserController();
const router = Router();

router.get('/health', organiserController.getHealth.bind(organiserController));

router.post('/login', organiserController.loginOrganiser.bind(organiserController));

router.get('/products', organiserController.getOrganiserProducts.bind(organiserController));

router.get('/analytics/:product_id', organiserController.getOrganiserAnalytics.bind(organiserController));

export default router;
