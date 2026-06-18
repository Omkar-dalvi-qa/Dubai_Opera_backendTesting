import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { product_status } from '@prisma/client';
import { productTypeMap } from '../utils/common';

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
    source: 'master.service',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.productType ? { productType: ctx.productType } : {}),
  });
}

export class MasterService {
  async getAllEventCategories(req: ExternalRequest) {
    const { product_type } = req.query as {
      product_type: 'EVENT' | 'COURSE' | 'PRODUCT' | 'CASH_CARD';
    };
    const ctx: MasterLogContext = {
      operation: 'getAllEventCategories',
      distributorId: req.distributor?.id,
      productType: product_type,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    const categories = await prisma.category.findMany({
      where: {
        product_type: { in: productTypeMap[product_type] },
        products: {
          some: {
            id: { in: allowedProductIds },
            is_deleted: false,
            status: product_status.PUBLISHED,
            business_unit_id: { in: allowedBusinessUnitIds },
          },
        },
        is_deleted: false,
        is_active: true,
      },
      select: {
        // id: true,
        name: true,
        slug: true,
      },
    });

    logMasterFetched(ctx, categories.length);
    return categories;
    } catch (error) {
      logMasterFailed(ctx, error);
      throw error;
    }
  }

  async getAllEventScreens(req: ExternalRequest) {
    const ctx: MasterLogContext = {
      operation: 'getAllEventScreens',
      distributorId: req.distributor?.id,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];

    const screens = await prisma.screen.findMany({
      where: {
        business_unit_id: { in: allowedBusinessUnitIds },
        is_deleted: false,
        is_active: true,
      },
      select: {
        // id: true,
        name: true,
        code: true,
        slug: true,
        description: true,
      },
      orderBy: {
        sort_order: 'asc',
      },
    });

    logMasterFetched(ctx, screens.length);
    return screens;
    } catch (error) {
      logMasterFailed(ctx, error);
      throw error;
    }
  }

  async getAllPaymentModes(req: ExternalRequest) {
    const ctx: MasterLogContext = {
      operation: 'getAllPaymentModes',
      distributorId: req.distributor?.id,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const allowedPaymentModeIds = [2, 3];

    const paymentModes = await prisma.payment_mode.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        id: { in: allowedPaymentModeIds },
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: { name: 'asc' },
    });

    logMasterFetched(ctx, paymentModes.length);
    return paymentModes;
    } catch (error) {
      logMasterFailed(ctx, error);
      throw error;
    }
  }
}
