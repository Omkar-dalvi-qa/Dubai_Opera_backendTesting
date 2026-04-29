import { Request, Response, NextFunction } from 'express';

import { BusinessUnitService } from './business-unit.service';
import { BusinessUnitSettingService } from './business-unit-setting.service';
import { CreateBusinessUnitPayload, UpdateBusinessUnitPayload } from './business-unit.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import type { BusinessUnitSettingKey } from '@prisma/client';

const businessUnitService = new BusinessUnitService();
const businessUnitSettingService = new BusinessUnitSettingService();

export class BusinessUnitController {
  async getHeaderBusinessUnits(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const businessUnits = await businessUnitService.getHeaderBusinessUnits(req.user);
      res.success(businessUnits, 'Business units fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getAllBusinessUnits(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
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
      next(error);
    }
  }

  async getEventBusinessUnits(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const business_units = await businessUnitService.getEventBusinessUnits(req.user);
      res.success(business_units, 'Business units fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getBusinessUnitById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    const { id } = req.params;
    try {
      const businessUnit = await businessUnitService.getBusinessUnitById(Number(id));
      res.success(businessUnit, 'Business unit found successfully');
    } catch (error) {
      console.log('getBusinessUnitById error:', error);
      next(error);
    }
  }

  async getBusinessUnitSettings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const rows = await businessUnitSettingService.listForBusinessUnit(Number(id));
      res.success(rows, 'Business unit settings fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async upsertBusinessUnitSetting(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id, settingKey } = req.params;
      const key = settingKey as BusinessUnitSettingKey;
      const row = await businessUnitSettingService.upsert(Number(id), key, req.body ?? {});
      res.success(row, 'Business unit setting saved successfully');
    } catch (error) {
      next(error);
    }
  }

  async createBusinessUnit(req: AuthenticatedRequest, res: Response, next: NextFunction) {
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
      next(error);
    }
  }

  async updateBusinessUnit(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const businessUnitData: UpdateBusinessUnitPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const businessUnit = await businessUnitService.updateBusinessUnit(
        Number(id),
        businessUnitData,
        organization_id,
      );
      res.success(businessUnit, 'Business unit updated successfully');
    } catch (error) {
      console.log('updateBusinessUnit error:', error);
      next(error);
    }
  }

  async deleteBusinessUnit(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const businessUnit = await businessUnitService.deleteBusinessUnit(Number(id));
      res.success(businessUnit, 'Business unit deleted successfully');
    } catch (error) {
      console.log('deleteBusinessUnit error:', error);
      next(error);
    }
  }

  async deleteBusinessUnitBulk(req: Request, res: Response, next: NextFunction) {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await businessUnitService.deleteBusinessUnitBulk(ids);
      res.success(
        result,
        `Business unit(s) deleted successfully (${result.count} deleted)`,
      );
    } catch (error) {
      console.log('deleteBusinessUnitBulk error:', error);
      next(error);
    }
  }
}
