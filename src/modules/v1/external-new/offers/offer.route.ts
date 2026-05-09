import { Router } from 'express';
import { OfferController } from './offer.controller';

const offerController = new OfferController();
const router = Router();

router.get('/health', offerController.getHealth.bind(offerController));

// router.post('/validate', offerController.validateOffer.bind(offerController));

// router.post('/apply', offerController.applyOffer.bind(offerController));

// router.post('/remove', offerController.removeOffer.bind(offerController));

export default router;
