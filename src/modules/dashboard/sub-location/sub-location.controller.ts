import { Request, Response } from 'express';

import { SubLocationService } from './sub-location.service';
import { SubLocationPayload, UpdateSubLocationPayload } from './sub-location.types';

const subLocationService = new SubLocationService();

export class SubLocationController {
  async getAllSubLocations(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        location_id,
      } = req.query;

      const { subLocations, total } = await subLocationService.getAllSubLocations({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        location_id: location_id ? String(location_id) : undefined,
      });

      if (is_all) {
        res.success(
          subLocations.data,
          'Sub locations fetched successfully'
        )
      } else {
        res.paginated(
          subLocations,
          Number(page),
          Number(limit),
          Number(total),
          'Sub locations fetched successfully',
        );
      }
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getSubLocationById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const subLocation = await subLocationService.getSubLocationById(String(id));
      res.success(subLocation, 'Sub location found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createSubLocation(req: Request, res: Response): Promise<void> {
    try {
      const payload: SubLocationPayload = req.body;
      const subLocation = await subLocationService.createSubLocation(payload);
      res.created(subLocation, 'Sub location created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateSubLocation(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateSubLocationPayload = req.body;
      const subLocation = await subLocationService.updateSubLocation(String(id), payload);
      res.success(subLocation, 'Sub location updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteSubLocation(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const subLocation = await subLocationService.deleteSubLocation(String(id));
      res.success(subLocation, 'Sub location deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

