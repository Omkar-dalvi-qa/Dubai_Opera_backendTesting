import { Router } from 'express';
import { MenusController } from './menus.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';


const menusController = new MenusController();

const router = Router();


router.post(
  '/',
  verifyUserToken,
  menusController.createMenuPermissions,
);

router.get(
  '/:business_unit_id/:role_id',
  verifyUserToken,
  menusController.getMenuPermissions,
);

router.get(
  '/',
  verifyUserToken,
  menusController.getMenusByUser,
);





export default router;
