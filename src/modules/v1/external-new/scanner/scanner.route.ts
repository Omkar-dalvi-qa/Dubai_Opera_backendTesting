import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { ScannerController } from './scanner.controller';
import { redeemBookingsBodySchema } from './scanner.validators';
import { verifyUserToken } from '@/middleware/authmiddleware';

const scannerController = new ScannerController();
const router = Router();

router.use(verifyUserToken);

router.get(
  '/booking-details/:order_number',
  scannerController.getBookingDetails.bind(scannerController),
);

router.post(
  '/redeem',
  validateRequest({ body: redeemBookingsBodySchema }),
  scannerController.redeemBookings.bind(scannerController),
);

export default router;
