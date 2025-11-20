import { Request, Response } from 'express';

import { BusinessUnitService } from './business-unit.service';
import { BusinessUnitPayload, UpdateBusinessUnitPayload } from './business-unit.types';


const businessUnitService = new BusinessUnitService();

export class BusinessUnitController {
  async getAllBusinessUnits(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        organization_id,
      } = req.query;

      const { businessUnits, total } = await businessUnitService.getAllBusinessUnits({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        organization_id: organization_id ? String(organization_id) : undefined,
      });

      if (is_all) {
        res.success(
          businessUnits.data,
          'Business units fetched successfully'
        )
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getBusinessUnitById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const businessUnit = await businessUnitService.getBusinessUnitById(String(id));
      res.success(businessUnit, 'Business unit found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createBusinessUnit(req: Request, res: Response): Promise<void> {
    try {
      const payload: BusinessUnitPayload = req.body;
      const businessUnit = await businessUnitService.createBusinessUnit(payload);
      res.created(businessUnit, 'Business unit created successfully');
    } catch (error) {
      console.log("error in createBusinessUnit ====>",error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateBusinessUnit(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateBusinessUnitPayload = req.body;
      const businessUnit = await businessUnitService.updateBusinessUnit(String(id), payload);
      res.success(businessUnit, 'Business unit updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteBusinessUnit(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const businessUnit = await businessUnitService.deleteBusinessUnit(String(id));
      res.success(businessUnit, 'Business unit deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
