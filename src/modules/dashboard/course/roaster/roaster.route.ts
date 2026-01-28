import { Router } from 'express';
import { RoasterController } from './roaster.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { validateRequest } from '@/middleware/validateRequest';
import { getRoasterDataQuerySchema } from './roaster.validator';

const roasterController = new RoasterController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getRoasterDataQuerySchema,
  }),
  roasterController.getRoasterData,
);

export default router;
