import { Request, Response, NextFunction } from 'express';

import { MenusService } from './menus.service';
import { UpdateMenusByBusinessUnitPayload } from './menus.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const menusService = new MenusService();

export class MenusController {
  // menu permissions
  async updatePermissions(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const menusData: UpdateMenusByBusinessUnitPayload = req.body;
      const user = await menusService.updatePermissions(menusData, req.user);
      res.created(user, 'Permissions updated successfully');
    } catch (error) {
      console.log('error in updatePermissions ====>', error);
      next(error);
    }
  }

  async getPermissions(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { business_unit_id, role_id } = req.params;
      const user = await menusService.getMenuPermissions(
        Number(business_unit_id),
        Number(role_id),
        req.user,
      );
      res.success(user, 'Menu permissions fetched successfully');
    } catch (error) {
      console.log('error in getMenuPermissions ====>', error);
      next(error);
    }
  }

  async getUserMenus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const locale = (req.query['lang'] as string) || 'en';
      const user = await menusService.getUserMenus(req.user, locale);

      res.success(user, 'Menus fetched successfully');
    } catch (error) {
      console.log('error in getMenusByUser ====>', error);
      next(error);
    }
  }

  async getLanguages(_req: Request, res: Response, next: NextFunction) {
    try {
      const languages = await menusService.getActiveLanguages();
      res.success(languages, 'Languages fetched successfully');
    } catch (error) {
      console.log('error in getLanguages ====>', error);
      next(error);
    }
  }
}
