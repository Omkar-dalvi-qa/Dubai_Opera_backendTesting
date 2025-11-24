import { Request, Response } from 'express';

import { BusinessUnitService } from './business-unit.service';
import { CreateBusinessUnitPayload, UpdateBusinessUnitPayload } from './business-unit.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const businessUnitService = new BusinessUnitService();

export class BusinessUnitController {
  async getAllBusinessUnits(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { businessUnits, total } = await businessUnitService.getAllBusinessUnits(
        req.query,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(businessUnits.data, 'Business units fetched successfully');
      } else {
        res.paginated(
          businessUnits,
          Number(page),
          Number(limit),
          Number(total),
          'Business units fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllBusinessUnits error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getBusinessUnitById(req: AuthenticatedRequest, res: Response) {
    const { id } = req.params;
    try {
      const businessUnit = await businessUnitService.getBusinessUnitById(String(id), req.user.organization_id);
      res.success(businessUnit, 'Business unit found successfully');
    } catch (error) {
      console.log('getBusinessUnitById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createBusinessUnit(req: AuthenticatedRequest, res: Response) {
    try {
      const businessUnitData: CreateBusinessUnitPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const businessUnit = await businessUnitService.createBusinessUnit(
        businessUnitData,
        organization_id,
      );
      res.created(businessUnit, 'Business unit created successfully');
    } catch (error) {
      console.log('createBusinessUnit error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateBusinessUnit(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const businessUnitData: UpdateBusinessUnitPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const businessUnit = await businessUnitService.updateBusinessUnit(
        String(id),
        businessUnitData,
        organization_id,
      );
      res.success(businessUnit, 'Business unit updated successfully');
    } catch (error) {
      console.log('updateBusinessUnit error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteBusinessUnit(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const businessUnit = await businessUnitService.deleteBusinessUnit(String(id));
      res.success(businessUnit, 'Business unit deleted successfully');
    } catch (error) {
      console.log('deleteBusinessUnit error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
