import { Request, Response } from 'express';

import { SubLocationService } from './sub-location.service';
import { CreateSubLocationPayload, UpdateSubLocationPayload } from './sub-location.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const subLocationService = new SubLocationService();

export class SubLocationController {
  async getAllSubLocations(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query
    try {
      const { subLocations, total } = await subLocationService.getAllSubLocations(req.query, req.user);

      const isAll = String(is_all) === "true";
      if (isAll) {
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
      console.log("getAllSubLocations error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getSubLocationById(req: AuthenticatedRequest, res: Response) {
    const { id } = req.params;
    try {
      const subLocation = await subLocationService.getSubLocationById(String(id), req.user);
      res.success(subLocation, 'Sub location found successfully');
    } catch (error) {
      console.log("getSubLocationById error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createSubLocation(req: Request, res: Response) {
    try {
      const subLocationData: CreateSubLocationPayload = req.body;
      const subLocation = await subLocationService.createSubLocation(subLocationData);
      res.created(subLocation, 'Sub location created successfully');
    } catch (error) {
      console.log("createSubLocation error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateSubLocation(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const subLocationData: UpdateSubLocationPayload = req.body;
      const subLocation = await subLocationService.updateSubLocation(String(id), subLocationData);
      res.success(subLocation, 'Sub location updated successfully');
    } catch (error) {
      console.log("updateSubLocation error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteSubLocation(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const subLocation = await subLocationService.deleteSubLocation(String(id));
      res.success(subLocation, 'Sub location deleted successfully');
    } catch (error) {
      console.log("deleteSubLocation error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

