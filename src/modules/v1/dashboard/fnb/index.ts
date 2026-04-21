import { Router } from 'express';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { verifyOrganizationHasFnb } from './fnb.middleware';
import catalogRoute from './catalog/catalog.route';
import unitsRoute from './units/units.route';
import rawMaterialsRoute from './raw-materials/raw-materials.route';
import vendorsRoute from './vendors/vendors.route';
import recipesRoute from './recipes/recipes.route';
import modifiersRoute from './modifiers/modifiers.route';
import itemsRoute from './items/items.route';
import pricingRoute from './pricing/pricing.route';
import procurementRoute from './procurement/procurement.route';
import inventoryRoute from './inventory/inventory.route';
import wastageRoute from './wastage/wastage.route';
import transactionsRoute from './transactions/transactions.route';

const router = Router();

router.use(verifyUserToken, verifyOrganizationHasFnb);
router.use(catalogRoute);
router.use(unitsRoute);
router.use(rawMaterialsRoute);
router.use(vendorsRoute);
router.use(recipesRoute);
router.use(modifiersRoute);
router.use(itemsRoute);
router.use(pricingRoute);
router.use(procurementRoute);
router.use(inventoryRoute);
router.use(wastageRoute);
router.use(transactionsRoute);

export default router;
