import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { ProductService } from './product.service';

const productService = new ProductService();

type ProductLogContext = {
  operation: string;
  distributorId?: number;
  productType?: string;
  slug?: string;
};

function logProductFetched(ctx: ProductLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'external_product_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.productType ? { productType: ctx.productType } : {}),
      ...(ctx.slug ? { slug: ctx.slug } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'External product fetched',
  );
}

function logProductFailed(ctx: ProductLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_product_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.productType ? { productType: ctx.productType } : {}),
      ...(ctx.slug ? { slug: ctx.slug } : {}),
      err: error,
    },
    'External product failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'product.controller',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.productType ? { productType: ctx.productType } : {}),
    ...(ctx.slug ? { slug: ctx.slug } : {}),
  });
}

export class ProductController {
  async getAllProducts(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const { product_type = 'EVENT' } = req.query as { product_type?: string };
    const ctx: ProductLogContext = {
      operation: 'getAllProducts',
      distributorId: req.distributor?.id,
      productType: product_type,
    };

    try {
      const data = await productService.getAllProducts(req);
      const resultCount = Array.isArray(data?.data) ? data.data.length : undefined;
      logProductFetched(ctx, resultCount);
      res.success(data, 'Products fetched successfully');
    } catch (error) {
      logProductFailed(ctx, error);
      next(error);
    }
  }

  async getProductBySlug(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const { slug } = req.params as { slug: string };
    const ctx: ProductLogContext = {
      operation: 'getProductBySlug',
      distributorId: req.distributor?.id,
      slug,
    };

    try {
      const data = await productService.getProductBySlug(req, slug);
      logProductFetched(ctx, 1);
      res.success(data, 'Product fetched successfully');
    } catch (error) {
      logProductFailed(ctx, error);
      next(error);
    }
  }

  async getAllEvents(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const ctx: ProductLogContext = {
      operation: 'getAllEvents',
      distributorId: req.distributor?.id,
      productType: 'EVENT',
    };

    try {
      const data = await productService.getAllEvents(req);
      logProductFetched(ctx, Array.isArray(data) ? data.length : 0);
      res.success(data, 'Events fetched successfully');
    } catch (error) {
      logProductFailed(ctx, error);
      next(error);
    }
  }

  async getschedulesBySlug(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const { slug } = req.params as { slug: string };
    const ctx: ProductLogContext = {
      operation: 'getschedulesBySlug',
      distributorId: req.distributor?.id,
      slug,
    };

    try {
      const data = await productService.getschedulesBySlug(req, slug);
      const resultCount = Array.isArray(data?.schedules) ? data.schedules.length : undefined;
      logProductFetched(ctx, resultCount);
      res.success(data, 'Schedules fetched successfully');
    } catch (error) {
      logProductFailed(ctx, error);
      next(error);
    }
  }
}
