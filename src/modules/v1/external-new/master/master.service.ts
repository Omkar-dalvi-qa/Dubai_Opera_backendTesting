import { prisma } from '@/config/prisma';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { Prisma, product_status, product_type } from '@prisma/client';
import { productTypeMap, resolveTranslationLanguageId } from '../utils/common';
import { AppError } from '@/middleware/errorHandler';

export class MasterService {
  async getHealth() {
    return {
      module: 'master',
      status: 'ok',
    };
  }

  async getAllEventSeries(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    const rows = await prisma.event_series.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        business_unit_id: { in: allowedBusinessUnitIds },
        products: {
          some: {
            id: { in: allowedProductIds },
            is_deleted: false,
            status: product_status.PUBLISHED,
            product_type: product_type.EVENT,
          },
        },
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        short_description: true,
        description: true,
        slug: true,
        thumbnail_url: true,
      },
    });

    return rows;
  }

  async getSeriesBySlug(req: ExternalRequest, _slug: string) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { slug } = req.params as { slug: string };
    const { locale } = req.query as { locale?: string };
    const translationLanguageId = await resolveTranslationLanguageId(locale);

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const seriesSlug = String(slug ?? '').trim();
    if (!seriesSlug) {
      throw new AppError('slug is required', 400);
    }

    const series = await prisma.event_series.findFirst({
      where: {
        slug: seriesSlug,
        is_deleted: false,
        is_active: true,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: { id: true },
    });

    if (!series) {
      throw new AppError('Event series not found', 404);
    }

    const eventConfigWhere: Prisma.event_configWhereInput = {
      is_deleted: false,
    };

    const productWhere: Prisma.productWhereInput = {
      is_deleted: false,
      status: product_status.PUBLISHED,
      product_type: product_type.EVENT,
      id: { in: allowedProductIds },
      business_unit_id: { in: allowedBusinessUnitIds },
      event_series_id: series.id,
      eventConfigs: {
        some: eventConfigWhere,
      },
    };

    const productSelect: Prisma.productSelect = {
      id: true,
      name: true,
      slug: true,
      description: true,
      short_description: true,
      status: true,
      event_thumbnail_url: true,
      eventPricings: {
        select: {
          price: true,
        },
        orderBy: {
          price: 'asc',
        },
        take: 1,
      },
      images: {
        select: {
          imageUrl: true,
          image_set: {
            select: {
              name: true,
              height: true,
              width: true,
            },
          },
        },
      },
      eventConfigs: {
        where: eventConfigWhere,
        select: {
          id: true,
          name: true,
          description: true,
          start_datetime: true,
          end_datetime: true,
          screen: {
            select: {
              id: true,
              name: true,
            },
          },
          layout: {
            select: {
              id: true,
              label: true,
            },
          },
        },
      },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    };

    if (translationLanguageId != null) {
      productSelect.productTranslations = {
        where: { language_id: translationLanguageId },
        take: 1,
        select: {
          name: true,
          description: true,
          short_description: true,
          event_thumbnail_url: true,
        },
      };
    }

    const rows = await prisma.product.findMany({
      where: productWhere,
      select: productSelect,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    const transformedRows = rows.map(row => {
      const eventDates = (row.eventConfigs || [])
        .map(ec => ec?.start_datetime)
        .filter(d => d != null)
        .map(d => new Date(d))
        .filter((d: Date) => !Number.isNaN(d.getTime()));

      const startDate =
        eventDates.length > 0
          ? new Date(Math.min(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      const endDate =
        eventDates.length > 0
          ? new Date(Math.max(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;

      const screens = Array.from(
        new Map(
          (row.eventConfigs || [])
            .map((ec: any) => ec?.screen)
            .filter(s => s?.id != null)
            .map(s => [s.id, s.name ?? null]),
        ).values(),
      );

      const price = row.eventPricings?.[0]?.price ?? null;

      const tr = translationLanguageId != null ? row.productTranslations?.[0] : null;
      const nameEn = row.name;
      const descEn = row.description;
      const shortEn = row.short_description;
      const thumbEn = row.event_thumbnail_url;

      const name =
        tr?.name != null && String(tr.name).trim() !== '' ? String(tr.name).trim() : nameEn;
      const description =
        tr?.description != null && String(tr.description).trim() !== '' ? tr.description : descEn;
      const short_description =
        tr?.short_description != null && String(tr.short_description).trim() !== ''
          ? tr.short_description
          : shortEn;
      const thumbnail_url =
        tr?.event_thumbnail_url != null && String(tr.event_thumbnail_url).trim() !== ''
          ? tr.event_thumbnail_url
          : thumbEn;

      return {
        id: row.id,
        name,
        slug: row.slug,
        description,
        short_description,
        status: row.status,
        category: row.category,
        thumbnail_url,
        start_date: startDate,
        end_date: endDate,
        screens: screens,
        price,
        images:
          row.images.map((image: any) => ({
            imageUrl: image.imageUrl,
            name: image.image_set.name,
            height: image.image_set.height,
            width: image.image_set.width,
          })) ?? [],
      };
    });

    return {
      data: transformedRows,
      total: transformedRows.length,
    };
  }

  async getSeasonBySlug(req: ExternalRequest, _slug: string) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { slug } = req.params as { slug: string };
    const { locale } = req.query as { locale?: string };
    const translationLanguageId = await resolveTranslationLanguageId(locale);

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const seasonSlug = String(slug ?? '').trim();
    if (!seasonSlug) {
      throw new AppError('slug is required', 400);
    }

    const season = await prisma.event_season.findFirst({
      where: {
        slug: seasonSlug,
        is_deleted: false,
        is_active: true,
        // business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: { id: true },
    });

    if (!season) {
      throw new AppError('Event season not found', 404);
    }

    const eventConfigWhere: Prisma.event_configWhereInput = {
      is_deleted: false,
    };

    const productWhere: Prisma.productWhereInput = {
      is_deleted: false,
      status: product_status.PUBLISHED,
      product_type: product_type.EVENT,
      id: { in: allowedProductIds },
      business_unit_id: { in: allowedBusinessUnitIds },
      event_season_id: season.id,
      eventConfigs: {
        some: eventConfigWhere,
      },
    };

    const productSelect: Prisma.productSelect = {
      id: true,
      name: true,
      slug: true,
      description: true,
      short_description: true,
      status: true,
      event_thumbnail_url: true,
      eventPricings: {
        select: {
          price: true,
        },
        orderBy: {
          price: 'asc',
        },
        take: 1,
      },
      images: {
        select: {
          imageUrl: true,
          image_set: {
            select: {
              name: true,
              height: true,
              width: true,
            },
          },
        },
      },
      eventConfigs: {
        where: eventConfigWhere,
        select: {
          id: true,
          name: true,
          description: true,
          start_datetime: true,
          end_datetime: true,
          screen: {
            select: {
              id: true,
              name: true,
            },
          },
          layout: {
            select: {
              id: true,
              label: true,
            },
          },
        },
      },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    };

    if (translationLanguageId != null) {
      productSelect.productTranslations = {
        where: { language_id: translationLanguageId },
        take: 1,
        select: {
          name: true,
          description: true,
          short_description: true,
          event_thumbnail_url: true,
        },
      };
    }

    const rows = await prisma.product.findMany({
      where: productWhere,
      select: productSelect,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    const transformedRows = rows.map(row => {
      const eventDates = (row.eventConfigs || [])
        .map(ec => ec?.start_datetime)
        .filter(d => d != null)
        .map(d => new Date(d))
        .filter((d: Date) => !Number.isNaN(d.getTime()));

      const startDate =
        eventDates.length > 0
          ? new Date(Math.min(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      const endDate =
        eventDates.length > 0
          ? new Date(Math.max(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;

      const screens = Array.from(
        new Map(
          (row.eventConfigs || [])
            .map((ec: any) => ec?.screen)
            .filter(s => s?.id != null)
            .map(s => [s.id, s.name ?? null]),
        ).values(),
      );

      const price = row.eventPricings?.[0]?.price ?? null;

      const tr = translationLanguageId != null ? row.productTranslations?.[0] : null;
      const nameEn = row.name;
      const descEn = row.description;
      const shortEn = row.short_description;
      const thumbEn = row.event_thumbnail_url;

      const name =
        tr?.name != null && String(tr.name).trim() !== '' ? String(tr.name).trim() : nameEn;
      const description =
        tr?.description != null && String(tr.description).trim() !== '' ? tr.description : descEn;
      const short_description =
        tr?.short_description != null && String(tr.short_description).trim() !== ''
          ? tr.short_description
          : shortEn;
      const thumbnail_url =
        tr?.event_thumbnail_url != null && String(tr.event_thumbnail_url).trim() !== ''
          ? tr.event_thumbnail_url
          : thumbEn;

      return {
        id: row.id,
        name,
        slug: row.slug,
        description,
        short_description,
        status: row.status,
        category: row.category,
        thumbnail_url,
        start_date: startDate,
        end_date: endDate,
        screens: screens,
        price,
        images:
          row.images.map((image: any) => ({
            imageUrl: image.imageUrl,
            name: image.image_set.name,
            height: image.image_set.height,
            width: image.image_set.width,
          })) ?? [],
      };
    });

    return {
      data: transformedRows,
      total: transformedRows.length,
    };
  }

  async getAllEventSeasons(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];


    const seasons = await prisma.event_season.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        // business_unit_id: { in: allowedBusinessUnitIds },
        products: {
          some: {
            id: { in: allowedProductIds },
            business_unit_id: { in: allowedBusinessUnitIds },
            is_deleted: false,
            status: product_status.PUBLISHED,
            product_type: product_type.EVENT,
          },
        },
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
       
      },
    });

    return seasons;

    // const schedule = await prisma.schedule.findMany({
    //   where: {
    //     product_id: { in: allowedProductIds },
    //     is_deleted: false,
    //     is_active: true,
    //     business_unit_id: { in: allowedBusinessUnitIds },
    //     product: {
    //       is_deleted: false,
    //       business_unit_id: { in: allowedBusinessUnitIds },
    //       product_type: product_type.EVENT,
    //     },
    //   },
    //   select: {
    //     id: true,
    //     start_datetime: true,
    //     end_datetime: true,
    //   },
    // });

    // const seasonsSet = new Set<string>();

    // for (const s of schedule) {
    //   const date = new Date(s.start_datetime ?? '');
    //   const month = date.getUTCMonth();
    //   const year = date.getUTCFullYear();

    //   // Financial year: Apr (month 3) to Mar (month 2)
    //   const startYear = month >= 3 ? year : year - 1;
    //   const endYearShort = String(startYear + 1).slice(-2);

    //   seasonsSet.add(`${startYear}-${endYearShort}`);
    // }

    // return Array.from(seasonsSet).sort();
  }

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
        id: true,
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
        id: true,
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

  async getAllPaymentModes(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    return await prisma.payment_mode.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: { name: 'asc' },
    });
  }
}
