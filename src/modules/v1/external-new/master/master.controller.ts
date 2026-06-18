import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { MasterService } from './master.service';

const masterService = new MasterService();

type MasterLogContext = {
  operation: string;
  distributorId?: number;
  productType?: string;
};

function logMasterFetched(ctx: MasterLogContext, resultCount: number): void {
  logger.info(
    {
      type: 'external_master_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.productType ? { productType: ctx.productType } : {}),
      resultCount,
    },
    'External master fetched',
  );
}

function logMasterFailed(ctx: MasterLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_master_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.productType ? { productType: ctx.productType } : {}),
      err: error,
    },
    'External master failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'master.controller',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.productType ? { productType: ctx.productType } : {}),
  });
}

export class MasterController {
  async getAllEventCategories(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const { product_type } = req.query as {
      product_type?: 'EVENT' | 'COURSE' | 'PRODUCT' | 'CASH_CARD';
    };
    const ctx: MasterLogContext = {
      operation: 'getAllEventCategories',
      distributorId: req.distributor?.id,
      productType: product_type,
    };

    try {
      const data = await masterService.getAllEventCategories(req);
      logMasterFetched(ctx, Array.isArray(data) ? data.length : 0);
      res.success(data, 'Event categories fetched successfully');
    } catch (error) {
      logMasterFailed(ctx, error);
      next(error);
    }
  }

  async getAllEventScreens(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const ctx: MasterLogContext = {
      operation: 'getAllEventScreens',
      distributorId: req.distributor?.id,
    };

    try {
      const data = await masterService.getAllEventScreens(req);
      logMasterFetched(ctx, Array.isArray(data) ? data.length : 0);
      res.success(data, 'Event screens fetched successfully');
    } catch (error) {
      logMasterFailed(ctx, error);
      next(error);
    }
  }

  async getAllPaymentModes(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const ctx: MasterLogContext = {
      operation: 'getAllPaymentModes',
      distributorId: req.distributor?.id,
    };

    try {
      const data = await masterService.getAllPaymentModes(req);
      logMasterFetched(ctx, Array.isArray(data) ? data.length : 0);
      res.success(data, 'Payment modes fetched successfully');
    } catch (error) {
      logMasterFailed(ctx, error);
      next(error);
    }
  }
}
