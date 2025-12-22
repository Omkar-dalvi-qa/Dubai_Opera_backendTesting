import { Response } from 'express';

import { MenusService } from './menus.service';
import { UpdateMenusByBusinessUnitPayload } from './menus.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const menusService = new MenusService();

export class MenusController {
  // menu permissions
  async updatePermissions(req: AuthenticatedRequest, res: Response) {
    try {
      const menusData: UpdateMenusByBusinessUnitPayload = req.body;
      const user = await menusService.updatePermissions(menusData, req.user);
      res.created(user, 'Permissions updated successfully');
    } catch (error) {
      console.log('error in updatePermissions ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getPermissions(req: AuthenticatedRequest, res: Response) {
    try {
      const { business_unit_id, role_id } = req.params;
      const user = await menusService.getMenuPermissions(
        business_unit_id as string,
        role_id as string,
        req.user,
      );
      res.success(user, 'Menu permissions fetched successfully');
    } catch (error) {
      console.log('error in getMenuPermissions ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getUserMenus(req: AuthenticatedRequest, res: Response) {
    try {
      const locale = req.query['lang'] as string || 'en';
      const user = await menusService.getUserMenus(req.user, locale);
      
      res.success(user, 'Menus fetched successfully');
    } catch (error) {
      console.log('error in getMenusByUser ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getLanguages(req: AuthenticatedRequest, res: Response) {
    try {
      const languages = await menusService.getActiveLanguages();
      res.success(languages, 'Languages fetched successfully');
    } catch (error) {
      console.log('error in getLanguages ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
