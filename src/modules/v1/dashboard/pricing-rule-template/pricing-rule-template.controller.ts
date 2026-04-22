import { NextFunction, Response } from 'express';

import { PricingRuleTemplateService } from './pricing-rule-template.service';
import {
  CreatePricingRuleTemplatePayload,
  // TemplateConfigurationPayload,
  UpdatePricingRuleTemplatePayload,
} from './pricing-rule-template.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBoolean } from '@/utils/commonFunctions';

const pricingRuleTemplateService = new PricingRuleTemplateService();

export class PricingRuleTemplateController {
  async getAllPricingRuleTemplates(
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
        business_unit_id,
        is_active,
      } = req.query;

      const { templates, total } = await pricingRuleTemplateService.getAllPricingRuleTemplates(
        {
          page: Number(page),
          limit: Number(limit),
          search: String(search),
          is_all: Boolean(is_all),
          sort: String(sort),
          is_limited: false,
          business_unit_id: business_unit_id ? Number(business_unit_id) : undefined,
          is_active: parseBoolean(is_active),
        },
        req.user!,
      );

      if (is_all) {
        res.success(templates.data, 'Pricing rule templates fetched successfully');
      } else {
        res.paginated(
          templates,
          Number(page),
          Number(limit),
          Number(total),
          'Pricing rule templates fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllPricingRuleTemplates error:', error);
      next(error);
    }
  }

  async getPricingRuleTemplateById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const template = await pricingRuleTemplateService.getPricingRuleTemplateById(Number(id));
      res.success(template, 'Pricing rule template found successfully');
    } catch (error) {
      console.log('getPricingRuleTemplateById error:', error);
      next(error);
    }
  }

  async createPricingRuleTemplate(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreatePricingRuleTemplatePayload = req.body;
      const template = await pricingRuleTemplateService.createPricingRuleTemplate(payload);
      res.created(template, 'Pricing rule template created successfully');
    } catch (error) {
      console.log('createPricingRuleTemplate error:', error);
      next(error);
    }
  }

  async updatePricingRuleTemplate(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdatePricingRuleTemplatePayload = req.body;
      const template = await pricingRuleTemplateService.updatePricingRuleTemplate(
        Number(id),
        payload,
      );
      res.success(template, 'Pricing rule template updated successfully');
    } catch (error) {
      console.log('updatePricingRuleTemplate error:', error);
      next(error);
    }
  }

  async deletePricingRuleTemplate(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const template = await pricingRuleTemplateService.deletePricingRuleTemplate(Number(id));
      res.success(template, 'Pricing rule template deleted successfully');
    } catch (error) {
      console.log('deletePricingRuleTemplate error:', error);
      next(error);
    }
  }

  async deletePricingRuleTemplateBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await pricingRuleTemplateService.deletePricingRuleTemplateBulk(ids);
      res.success(
        result,
        `Pricing rule template(s) deleted successfully (${result.count} deleted)`,
      );
    } catch (error) {
      console.log('deletePricingRuleTemplateBulk error:', error);
      next(error);
    }
  }

  async checkExistingSchedulesForConfigurations(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { business_unit_id, product_id, sale_channel_ids, configurations } = req.body;
      const result = await pricingRuleTemplateService.checkExistingSchedulesForConfigurations(
        Number(business_unit_id),
        Number(product_id),
        sale_channel_ids,
        configurations,
      );
      res.success(result, 'Existing schedules for configurations checked successfully');
    } catch (error) {
      console.log('checkExistingSchedulesForConfigurations error:', error);
      next(error);
    }
  }
}
