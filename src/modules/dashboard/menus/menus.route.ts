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
  '/',
  verifyUserToken,
  menusController.getMenusByUser,
);


router.get(
  '/:business_unit_id/:role_id',
  verifyUserToken,
  menusController.getMenuPermissions,
);



export default router;
