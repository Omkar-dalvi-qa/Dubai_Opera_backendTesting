import { Router } from 'express';
import { OrganiserController } from './organiser.controller';
import { verifyExternalOrganiserToken } from '@/middleware/externalOrganiserAuth';
import { validateRequest } from '@/middleware/validateRequest';
import {
  getOrganiserAnalyticsByProductIdQuerySchema,
  getOrganiserProductsQuerySchema,
  loginOrganiserBodySchema,
  organiserAnalyticsProductIdParamsSchema,
} from './organiser.validators';

const organiserController = new OrganiserController();
const router = Router();

router.post(
  '/login',
  validateRequest({
    body: loginOrganiserBodySchema,
  }),
  organiserController.loginOrganiser.bind(organiserController),
);

router.get(
  '/products',
  verifyExternalOrganiserToken,
  validateRequest({
    query: getOrganiserProductsQuerySchema,
  }),
  organiserController.getOrganiserProducts.bind(organiserController),
);

router.get(
  '/analytics/:product_id',
  verifyExternalOrganiserToken,
  validateRequest({
    params: organiserAnalyticsProductIdParamsSchema,
    query: getOrganiserAnalyticsByProductIdQuerySchema,
  }),
  organiserController.getOrganiserAnalytics.bind(organiserController),
);

export default router;
