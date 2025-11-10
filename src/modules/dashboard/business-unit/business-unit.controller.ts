import { Request, Response } from 'express';

import { BusinessUnitService } from './business-unit.service';
import { BusinessUnitPayload, UpdateBusinessUnitPayload } from './business-unit.types';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';

const businessUnitService = new BusinessUnitService();

export class BusinessUnitController {
  async getAllBusinessUnits(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
        organization_id,
      } = req.query;

      const { businessUnits, total } = await businessUnitService.getAllBusinessUnits({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
        organization_id: organization_id ? BigInt(organization_id as string) : undefined,
      });

      paginatedResponse(
        res,
        businessUnits,
        Number(page),
        Number(limit),
        Number(total),
        'Business units fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getBusinessUnitById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const businessUnit = await businessUnitService.getBusinessUnitById(String(id));
      successResponse(res, businessUnit, 'Business unit found successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async createBusinessUnit(req: Request, res: Response): Promise<void> {
    try {
      const payload: BusinessUnitPayload = req.body;
      const businessUnit = await businessUnitService.createBusinessUnit(payload);
      createdResponse(res, businessUnit, 'Business unit created successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async updateBusinessUnit(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateBusinessUnitPayload = req.body;
      const businessUnit = await businessUnitService.updateBusinessUnit(String(id), payload);
      successResponse(res, businessUnit, 'Business unit updated successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async deleteBusinessUnit(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const businessUnit = await businessUnitService.deleteBusinessUnit(String(id));
      successResponse(res, businessUnit, 'Business unit deleted successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }
}
