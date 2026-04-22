import { Request, Response, NextFunction } from 'express';

import { LocationService } from './location.service';
import { CreateLocationPayload, UpdateLocationPayload } from './location.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const locationService = new LocationService();

export class LocationController {
  async getAllLocations(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { locations, total } = await locationService.getAllLocations(req.query, req.user);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(locations.data, 'Locations fetched successfully');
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
      console.log('getAllLocations error:', error);
      next(error);
    }
  }

  async getLocationById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    const { id } = req.params;
    try {
      const location = await locationService.getLocationById(Number(id));
      res.success(location, 'Location found successfully');
    } catch (error) {
      console.log('getLocationById error:', error);
      next(error);
    }
  }

  async createLocation(req: Request, res: Response, next: NextFunction) {
    try {
      const locationData: CreateLocationPayload = req.body;
      const location = await locationService.createLocation(locationData);
      res.created(location, 'Location created successfully');
    } catch (error) {
      console.log('createLocation error:', error);
      next(error);
    }
  }

  async updateLocation(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const locationData: UpdateLocationPayload = req.body;
      const location = await locationService.updateLocation(Number(id), locationData);
      res.success(location, 'Location updated successfully');
    } catch (error) {
      console.log('updateLocation error:', error);
      next(error);
    }
  }

  async deleteLocation(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const location = await locationService.deleteLocation(Number(id));
      res.success(location, 'Location deleted successfully');
    } catch (error) {
      console.log('deleteLocation error:', error);
      next(error);
    }
  }

  async deleteLocationBulk(req: Request, res: Response, next: NextFunction) {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await locationService.deleteLocationBulk(ids);
      res.success(result, `Location(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteLocationBulk error:', error);
      next(error);
    }
  }
}
