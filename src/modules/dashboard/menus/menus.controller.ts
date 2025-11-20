import { Request, Response } from 'express';

import { MenusService } from './menus.service';
import { CreateMenusByBusinessUnitPayload } from './menus.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const menusService = new MenusService();

export class MenusController {
  // menu builder
  async getMenus(req: AuthenticatedRequest, res: Response) {
    try {
      const user = await menusService.getMenus();
      res.success(user, 'Menus fetched successfully');
    } catch (error) {
      console.log('error in getMenus ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createMenus(req: AuthenticatedRequest, res: Response) {
    try {
      const menusData: any = req.body;
      const user = await menusService.createMenus();
      res.created(user, 'Menus created successfully');
    } catch (error) {
      console.log('error in createMenus ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateMenus(req: AuthenticatedRequest, res: Response) {
    try {
      const menusData: any = req.body;
      const user = await menusService.updateMenus();
      res.created(user, 'Menus updated successfully');
    } catch (error) {
      console.log('error in updateMenus ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
  async deleteMenus(req: AuthenticatedRequest, res: Response) {
    try {
      const menusData: any = req.body;
      const user = await menusService.deleteMenus();
      res.created(user, 'Menus deleted successfully');
    } catch (error) {
      console.log('error in deleteMenus ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  // menu permissions
  async updatePermissions(req: AuthenticatedRequest, res: Response) {
    try {
      const menusData: CreateMenusByBusinessUnitPayload = req.body;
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
      const user = await menusService.getUserMenus(req.user);
      res.success(user, 'Menus fetched successfully');
    } catch (error) {
      console.log('error in getMenusByUser ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
