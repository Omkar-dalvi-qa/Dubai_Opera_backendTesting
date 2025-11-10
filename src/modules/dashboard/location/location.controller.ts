import { Request, Response } from 'express';

import { LocationService } from './location.service';
import { LocationPayload, UpdateLocationPayload } from './location.types';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';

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

      paginatedResponse(
        res,
        locations,
        Number(page),
        Number(limit),
        Number(total),
        'Locations fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getLocationById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const location = await locationService.getLocationById(String(id));
      successResponse(res, location, 'Location found successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async createLocation(req: Request, res: Response): Promise<void> {
    try {
      const payload: LocationPayload = req.body;
      const location = await locationService.createLocation(payload);
      createdResponse(res, location, 'Location created successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async updateLocation(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateLocationPayload = req.body;
      const location = await locationService.updateLocation(String(id), payload);
      successResponse(res, location, 'Location updated successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async deleteLocation(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const location = await locationService.deleteLocation(String(id));
      successResponse(res, location, 'Location deleted successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }
}

