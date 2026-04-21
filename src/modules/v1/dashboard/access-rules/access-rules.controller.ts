import { NextFunction, Response } from 'express';

import { AccessRuleService } from './access-rules.service';
import { CreateAccessRulePayload, UpdateAccessRulePayload } from './access-rules.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const accessRuleService = new AccessRuleService();

export class AccessRuleController {
  async getAllAccessRules(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        filters,
      } = req.query;

      const isAll = String(is_all) === 'true';
      const isLimited = String(is_limited) === 'true';

      // Parse filters if provided
      let parsedFilters;
      if (filters && typeof filters === 'string') {
        try {
          parsedFilters = JSON.parse(filters);
        } catch (error) {
          console.error('Error parsing filters:', error);
        }
      }

      const { accessRules, total } = await accessRuleService.getAllAccessRules({
        page: Number(page),
        limit: Number(limit) || 10,
        search: search ? String(search) : undefined,
        is_all: isAll,
        sort: String(sort),
        is_limited: isLimited,
        filters: parsedFilters,
      });

      if (isAll) {
        res.success(accessRules.data, 'Access rules fetched successfully');
      } else {
        res.paginated(
          accessRules,
          Number(page),
          Number(limit) || 10,
          Number(total),
          'Access rules fetched successfully',
        );
      }
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async getAccessRuleById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const accessRule = await accessRuleService.getAccessRuleById(Number(id));
      res.success(accessRule, 'Access rule found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createAccessRule(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreateAccessRulePayload = req.body;
      const accessRule = await accessRuleService.createAccessRule(payload);
      res.created(accessRule, 'Access rule created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateAccessRule(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateAccessRulePayload = req.body;
      const accessRule = await accessRuleService.updateAccessRule(Number(id), payload);
      res.success(accessRule, 'Access rule updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteAccessRule(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      await accessRuleService.deleteAccessRule(Number(id));
      res.success({}, 'Access rule deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
