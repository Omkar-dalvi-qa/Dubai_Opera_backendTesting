import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { ScannerController } from './scanner.controller';
import {
  bookingDetailsWithAddonParamsSchema,
  redeemAddonBodySchema,
  redeemBookingsBodySchema,
} from './scanner.validators';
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

router.get(
  '/booking-details-addon/:order_number/:addon_id',
  validateRequest({ params: bookingDetailsWithAddonParamsSchema }),
  scannerController.getBookingDetailsWithAddon.bind(scannerController),
);

router.post(
  '/redeem-with-addon',
  validateRequest({ body: redeemAddonBodySchema }),
  scannerController.redeemAddon.bind(scannerController),
);

export default router;
