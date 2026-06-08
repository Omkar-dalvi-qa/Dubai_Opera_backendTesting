import { NextFunction, Response } from 'express';

import { AddonService } from './addons.service';
import { CreateAddonPayload, UpdateAddonPayload } from './addons.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBoolean } from '@/utils/commonFunctions';

const addonService = new AddonService();

export class AddonController {
  async getAllAddons(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'sort_order:asc', is_limited, is_active, is_required, product_type, created_at_min = '', created_at_max = '', addon_type } = req.query;

      const { addons, total } = await addonService.getAllAddons({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: parseBoolean(is_active),
        is_required: parseBoolean(is_required),
        product_type: product_type ? String(product_type) as 'SINGLE' | 'EVENT' : undefined,
        created_at_min: String(created_at_min),
        created_at_max: String(created_at_max),
        addon_type: addon_type ? String(addon_type) as 'FNB' | 'MERCHANDISE' | 'NO_CATEGORY' : undefined,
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

  async deleteAddonBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('At least one valid addon ID is required');
      }
      const result = await addonService.deleteAddonBulk(ids);
      res.success(
        result,
        `Addon(s) deleted successfully (${result.count} deleted)`,
      );
    } catch (error) {
      next(error);
    }
  }
}
