import { Router } from 'express';
import { OrganiserController } from './organiser.controller';

const organiserController = new OrganiserController();
const router = Router();

router.get('/health', organiserController.getHealth.bind(organiserController));

export default router;
