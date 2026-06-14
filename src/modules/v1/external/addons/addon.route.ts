import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { AddonController } from './addon.controller';
import { reservationIdParamsSchema } from './addon.validators';

const addonController = new AddonController();
const router = Router();

router.get(
  '/list/:reservation_id',
  validateRequest({
    params: reservationIdParamsSchema,
  }),
  addonController.getValidReservationAddons.bind(addonController),
);

export default router;
