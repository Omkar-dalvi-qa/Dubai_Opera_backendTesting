import { Router } from 'express';
import { OfferController } from './offer.controller';

const offerController = new OfferController();
const router = Router();

router.get('/health', offerController.getHealth.bind(offerController));

export default router;
