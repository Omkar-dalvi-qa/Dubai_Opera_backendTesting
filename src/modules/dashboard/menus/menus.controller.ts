import { Request, Response } from 'express';

import { MenusService } from './menus.service';
import { CreateMenusByBusinessUnitPayload } from './menus.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const menusService = new MenusService();

export class MenusController {
  async createMenuPermissions(req: AuthenticatedRequest, res: Response) {
    try {
      const menusData: CreateMenusByBusinessUnitPayload = req.body;
      const user = await menusService.createMenuPermissions(menusData, req.user);
      res.created(user, 'User created successfully');
    } catch (error) {
      console.log("error in createMenuPermissions ====>",error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getMenusByUser(req: AuthenticatedRequest, res: Response) {
    try {
      const user = await menusService.getMenusByUser(req.user);
      res.success(user, 'Menus fetched successfully');
    } catch (error) {
      console.log("error in getMenusByUser ====>",error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getMenuPermissions(req: AuthenticatedRequest, res: Response) {
    try {
      const { business_unit_id, role_id } = req.params;
      const user = await menusService.getMenuPermissions(
        business_unit_id as string,
        role_id as string,
        req.user,
      );
      res.success(user, 'Menu permissions fetched successfully');
    } catch (error) {
      console.log("error in getMenuPermissions ====>",error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
