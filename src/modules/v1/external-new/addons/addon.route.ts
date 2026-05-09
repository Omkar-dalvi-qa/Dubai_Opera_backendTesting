import { Router } from 'express';
import { AddonController } from './addon.controller';

const addonController = new AddonController();
const router = Router();

router.get('/health', addonController.getHealth.bind(addonController));

router.get('/', addonController.getValidReservationAddons.bind(addonController));

export default router;
