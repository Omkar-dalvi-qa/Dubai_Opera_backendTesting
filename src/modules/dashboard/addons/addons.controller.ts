import { NextFunction, Response } from 'express';

import { AddonService } from './addons.service';
import { CreateAddonPayload, UpdateAddonPayload } from './addons.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const addonService = new AddonService();

export class AddonController {
  async getAllAddons(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'sort_order:asc', is_limited, is_active, is_required, created_at_min = '', created_at_max = '' } = req.query;

      const parseBoolean = (value: any): boolean | undefined => {
        if (value === undefined) return undefined;
        if (value === 'true' || value === true) return true;
        if (value === 'false' || value === false) return false;
        return undefined;
      };


      const { addons, total } = await addonService.getAllAddons({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: parseBoolean(is_all),
        sort: String(sort),
        is_limited: parseBoolean(is_limited),
        is_active: parseBoolean(is_active),
        is_required: parseBoolean(is_required),
        created_at_min: String(created_at_min),
        created_at_max: String(created_at_max),
      });

      if (is_all) {
        res.success(addons.data, 'Addons fetched successfully');
      } else {
        res.paginated(
          addons,
          Number(page),
          Number(limit),
          Number(total),
          'Addons fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getAddonById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const addon = await addonService.getAddonById(Number(id));
      res.success(addon, 'Addon found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createAddon(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreateAddonPayload = req.body;
      const addon = await addonService.createAddon(payload);
      res.created(addon, 'Addon created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateAddon(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateAddonPayload = req.body;
      const addon = await addonService.updateAddon(Number(id), payload);
      res.success(addon, 'Addon updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteAddon(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const addon = await addonService.deleteAddon(Number(id));
      res.success(addon, 'Addon deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
