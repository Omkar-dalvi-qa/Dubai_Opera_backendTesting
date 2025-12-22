import { Router } from 'express';
import { MenusController } from './menus.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const menusController = new MenusController();

const router = Router();

// menu permissions
router.post('/update-permissions', verifyUserToken, menusController.updatePermissions);
router.get(
  '/get-permissions/:business_unit_id/:role_id',
  verifyUserToken,
  menusController.getPermissions,
);
router.get('/', verifyUserToken, menusController.getUserMenus);
router.get('/languages', verifyUserToken, menusController.getLanguages);

export default router;
