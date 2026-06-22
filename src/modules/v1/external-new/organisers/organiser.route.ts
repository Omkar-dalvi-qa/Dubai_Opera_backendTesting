import { Router } from 'express';
import { OrganiserController } from './organiser.controller';
import {
  verifyExternalOrganiserManagerToken,
  verifyExternalOrganiserToken,
} from '@/middleware/externalOrganiserAuth';
import { validateRequest } from '@/middleware/validateRequest';
import {
  getOrganiserAnalyticsByProductIdQuerySchema,
  getOrganiserChannelsQuerySchema,
  getOrganiserOccupancyQuerySchema,
  getOrganiserProductsQuerySchema,
  getOrganiserRevenueQuerySchema,
  getOrganiserSalesQuerySchema,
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

router.get(
  '/revenue',
  verifyExternalOrganiserManagerToken,
  validateRequest({
    query: getOrganiserRevenueQuerySchema,
  }),
  organiserController.getOrganiserRevenue.bind(organiserController),
);

router.get(
  '/sales',
  verifyExternalOrganiserManagerToken,
  validateRequest({
    query: getOrganiserSalesQuerySchema,
  }),
  organiserController.getOrganiserSales.bind(organiserController),
);

router.get(
  '/channels',
  verifyExternalOrganiserManagerToken,
  validateRequest({
    query: getOrganiserChannelsQuerySchema,
  }),
  organiserController.getOrganiserChannels.bind(organiserController),
);

router.get(
  '/occupancy',
  verifyExternalOrganiserManagerToken,
  validateRequest({
    query: getOrganiserOccupancyQuerySchema,
  }),
  organiserController.getOrganiserOccupancy.bind(organiserController),
);

export default router;
