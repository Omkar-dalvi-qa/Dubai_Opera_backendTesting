import { NextFunction, Response } from 'express';

import { PricingRuleService } from './pricing-rules.service';
import { CreatePricingRulePayload, UpdatePricingRulePayload } from './pricing-rules.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const pricingRuleService = new PricingRuleService();

export class PricingRuleController {
  async getAllPricingRules(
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

      const { pricingRules, total } = await pricingRuleService.getAllPricingRules(
        {
          page: Number(page),
          limit: Number(limit) || 10,
          search: search ? String(search) : undefined,
          is_all: isAll,
          sort: String(sort),
          is_limited: isLimited,
          filters: parsedFilters,
        },
        req.user,
      );

      if (isAll) {
        res.success(pricingRules.data, 'Pricing rules fetched successfully');
      } else {
        res.paginated(
          pricingRules,
          Number(page),
          Number(limit) || 10,
          Number(total),
          'Pricing rules fetched successfully',
        );
      }
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async getPricingRuleById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const pricingRule = await pricingRuleService.getPricingRuleById(Number(id));
      res.success(pricingRule, 'Pricing rule found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createPricingRule(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreatePricingRulePayload = req.body;
      const pricingRule = await pricingRuleService.createPricingRule(payload);
      res.created(pricingRule, 'Pricing rule created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updatePricingRule(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdatePricingRulePayload = req.body;
      const pricingRule = await pricingRuleService.updatePricingRule(Number(id), payload);
      res.success(pricingRule, 'Pricing rule updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deletePricingRule(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      await pricingRuleService.deletePricingRule(Number(id));
      res.success({}, 'Pricing rule deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
