import { Router } from 'express';
import { MenusController } from './menus.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const menusController = new MenusController();

const router = Router();

//menu builder
router.get('/get-menus', verifyUserToken, menusController.getMenus);
router.post('/create-menus', verifyUserToken, menusController.createMenus);
router.put('/update-menus', verifyUserToken, menusController.updateMenus);
router.delete('/delete-menus', verifyUserToken, menusController.deleteMenus);

// menu permissions
router.post('/update-permissions', verifyUserToken, menusController.updatePermissions);
router.get(
  '/get-permissions/:business_unit_id/:role_id',
  verifyUserToken,
  menusController.getPermissions,
);
router.get('/', verifyUserToken, menusController.getUserMenus);

export default router;
