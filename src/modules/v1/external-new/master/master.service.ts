import { prisma } from '@/config/prisma';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { product_status } from '@prisma/client';
import { productTypeMap } from '../utils/common';


export class MasterService {

  async getAllEventCategories(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    const { product_type } = req.query as {
      product_type: 'EVENT' | 'COURSE' | 'PRODUCT' | 'CASH_CARD';
    };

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

    return categories;
  }

  async getAllEventScreens(req: ExternalRequest) {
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
        description: true,
      },
      orderBy: {
        sort_order: 'asc',
      },
    });

    return screens;
  }


  async getAllEventSeries(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];

    const screens = await prisma.event_series.findMany({
      where: {
        business_unit_id: { in: allowedBusinessUnitIds },
        is_deleted: false,
        is_active: true,
      }, 
      select: {
        // id: true,
        name: true,
        slug: true,
      },
    });

    return screens;
  }


  async getAllEventSeasons(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];

    const screens = await prisma.event_season.findMany({
      where: {
        business_unit_id: { in: allowedBusinessUnitIds },
        is_deleted: false,
        is_active: true,
      },
      select: {
        // id: true,
        name: true,
        slug: true,
      },
    });

    return screens;
  }

  async getAllPaymentModes(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const allowedPaymentModeIds = [2,3];

    return await prisma.payment_mode.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        id: { in: allowedPaymentModeIds },
      },
      select: {
        // id: true,
        name: true,
        code: true,
      },
      orderBy: { name: 'asc' },
    });
  }
}
