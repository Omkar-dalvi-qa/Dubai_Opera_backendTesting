import { Request, Response } from 'express';

import { LocationService } from './location.service';
import { LocationPayload, UpdateLocationPayload } from './location.types';

const locationService = new LocationService();

export class LocationController {
  async getAllLocations(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
        business_unit_id,
      } = req.query;

      const { locations, total } = await locationService.getAllLocations({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
        business_unit_id: business_unit_id ? String(business_unit_id) : undefined,
      });

      res.paginated(
        locations,
        Number(page),
        Number(limit),
        Number(total),
        'Locations fetched successfully'
      );
    } catch (error) {
      console.log("error in getAllLocations ====>",error);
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

