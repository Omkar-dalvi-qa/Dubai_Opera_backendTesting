import { Response } from 'express';

import { AddonService } from './addons.service';
import { CreateAddonPayload, UpdateAddonPayload } from './addons.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const addonService = new AddonService();

export class AddonController {
  async getAllAddons(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'sort_order:asc',
        is_limited,
        type,
      } = req.query;

      const { addons, total } = await addonService.getAllAddons({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        type: type ? (String(type) as any) : null,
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
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getAddonById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const addon = await addonService.getAddonById(Number(id));
      res.success(addon, 'Addon found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createAddon(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload: CreateAddonPayload = req.body;
      const addon = await addonService.createAddon(payload);
      res.created(addon, 'Addon created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateAddon(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateAddonPayload = req.body;
      const addon = await addonService.updateAddon(Number(id), payload);
      res.success(addon, 'Addon updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteAddon(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const addon = await addonService.deleteAddon(Number(id));
      res.success(addon, 'Addon deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

