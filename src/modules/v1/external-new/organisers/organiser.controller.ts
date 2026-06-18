import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { OrganiserService } from './organiser.service';

const organiserService = new OrganiserService();

type OrganiserLogContext = {
  operation: string;
  distributorId?: number;
  organiserId?: number;
  productId?: number;
  identifier?: string;
};

function logOrganiserFetched(ctx: OrganiserLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'external_organiser_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.organiserId != null ? { organiserId: ctx.organiserId } : {}),
      ...(ctx.productId != null ? { productId: ctx.productId } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'External organiser fetched',
  );
}

function logOrganiserFailed(ctx: OrganiserLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_organiser_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.organiserId != null ? { organiserId: ctx.organiserId } : {}),
      ...(ctx.productId != null ? { productId: ctx.productId } : {}),
      err: error,
    },
    'External organiser failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'organiser.controller',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.organiserId != null ? { organiserId: ctx.organiserId } : {}),
    ...(ctx.productId != null ? { productId: ctx.productId } : {}),
  });
}

export class OrganiserController {
  async loginOrganiser(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await organiserService.loginOrganiser(req);
      res.success(data, 'Organiser login successful');
    } catch (error) {
      next(error);
    }
  }

  async getOrganiserProducts(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const ctx: OrganiserLogContext = {
      operation: 'getOrganiserProducts',
      distributorId: req.distributor?.id,
      organiserId: req.organiser?.id,
    };

    try {
      const data = await organiserService.getOrganiserProducts(req);
      const resultCount = Array.isArray(data?.data) ? data.data.length : undefined;
      logOrganiserFetched(ctx, resultCount);
      res.success(data, 'Organiser products fetched successfully');
    } catch (error) {
      logOrganiserFailed(ctx, error);
      next(error);
    }
  }

  async getOrganiserAnalytics(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const { product_id } = req.params as { product_id: string };
    const productId = Number(product_id);
    const ctx: OrganiserLogContext = {
      operation: 'getOrganiserAnalytics',
      distributorId: req.distributor?.id,
      organiserId: req.organiser?.id,
      productId,
    };

    try {
      const data = await organiserService.getOrganiserAnalytics(req, productId);
      const resultCount = Array.isArray(data?.data) ? data.data.length : undefined;
      logOrganiserFetched(ctx, resultCount);
      res.success(data, 'Organiser analytics fetched successfully');
    } catch (error) {
      logOrganiserFailed(ctx, error);
      next(error);
    }
  }
}
