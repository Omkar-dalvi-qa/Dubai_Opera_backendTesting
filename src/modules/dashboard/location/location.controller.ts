import { Request, Response } from 'express';

import { LocationService } from './location.service';
import { LocationPayload, UpdateLocationPayload } from './location.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const locationService = new LocationService();

export class LocationController {
  async getAllLocations(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        business_unit_id,
      } = req.query;

      const { locations, total } = await locationService.getAllLocations({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        business_unit_id: business_unit_id ? String(business_unit_id) : undefined,
      }, req.user);

      if (is_all) {
        res.success(
          locations.data,
          'Locations fetched successfully'
        )
      } else {
        res.paginated(
          locations,
          Number(page),
          Number(limit),
          Number(total),
          'Locations fetched successfully',
        );
      }
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getLocationById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const location = await locationService.getLocationById(String(id));
      res.success(location, 'Location found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createLocation(req: Request, res: Response): Promise<void> {
    try {
      const payload: LocationPayload = req.body;
      const location = await locationService.createLocation(payload);
      res.created(location, 'Location created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateLocation(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateLocationPayload = req.body;
      const location = await locationService.updateLocation(String(id), payload);
      res.success(location, 'Location updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteLocation(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const location = await locationService.deleteLocation(String(id));
      res.success(location, 'Location deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

