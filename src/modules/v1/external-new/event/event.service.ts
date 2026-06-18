import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { Prisma, product_status, product_type } from '@prisma/client';
import {  resolveTranslationLanguageId } from '../utils/common';
import { AppError } from '@/middleware/errorHandler';

type EventLogContext = {
  operation: string;
  distributorId?: number;
  slug?: string;
};

function logEventFetched(ctx: EventLogContext, resultCount: number): void {
  logger.info(
    {
      type: 'external_event_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.slug ? { slug: ctx.slug } : {}),
      resultCount,
    },
    'External event fetched',
  );
}

function logEventFailed(ctx: EventLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_event_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.slug ? { slug: ctx.slug } : {}),
      err: error,
    },
    'External event fetch failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'event.service',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.slug ? { slug: ctx.slug } : {}),
  });
}

export class MasterService {
 

  async getAllEventSeries(req: ExternalRequest) {
    const ctx: EventLogContext = {
      operation: 'getAllEventSeries',
      distributorId: req.distributor?.id,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];
    const now = new Date();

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
      orderBy: { sort_order: 'asc' },
      select: {
        id: true,
        name: true,
        short_description: true,
        description: true,
        slug: true,
        sort_order: true,
        thumbnail_url: true,
      },
    });

    const seriesIds = rows.map(row => row.id);
    if (!seriesIds.length) {
      logEventFetched(ctx, 0);
      return [];
    }

    const upcomingSeriesRows = await prisma.product.findMany({
      where: {
        is_deleted: false,
        status: product_status.PUBLISHED,
        product_type: product_type.EVENT,
        id: { in: allowedProductIds },
        business_unit_id: { in: allowedBusinessUnitIds },
        event_series_id: { in: seriesIds },
        eventConfigs: {
          some: {
            is_deleted: false,
            start_datetime: { gt: now },
          },
        },
      },
      select: {
        event_series_id: true,
      },
      distinct: ['event_series_id'],
    });

    const upcomingSeriesSet = new Set(
      upcomingSeriesRows
        .map(row => row.event_series_id)
        .filter((eventSeriesId): eventSeriesId is number => eventSeriesId != null),
    );

    const result = rows.map(({ id, ...row }) => ({
      ...row,
      is_upcoming_booking: upcomingSeriesSet.has(id),
    }));

    logEventFetched(ctx, result.length);
    return result;
    } catch (error) {
      logEventFailed(ctx, error);
      throw error;
    }
  }

  async getSeriesBySlug(req: ExternalRequest, _slug: string) {
    const { slug } = req.params as { slug: string };
    const ctx: EventLogContext = {
      operation: 'getSeriesBySlug',
      distributorId: req.distributor?.id,
      slug,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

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
          // id: true,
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

    const result = {
      data: transformedRows,
      total: transformedRows.length,
    };

    logEventFetched(ctx, result.total);
    return result;
    } catch (error) {
      logEventFailed(ctx, error);
      throw error;
    }
  }

  async getSeasonBySlug(req: ExternalRequest, _slug: string) {
    const { slug } = req.params as { slug: string };
    const ctx: EventLogContext = {
      operation: 'getSeasonBySlug',
      distributorId: req.distributor?.id,
      slug,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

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
          // id: true,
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

    const result = {
      data: transformedRows,
      total: transformedRows.length,
    };

    logEventFetched(ctx, result.total);
    return result;
    } catch (error) {
      logEventFailed(ctx, error);
      throw error;
    }
  }

  async getAllEventSeasons(req: ExternalRequest) {
    const ctx: EventLogContext = {
      operation: 'getAllEventSeasons',
      distributorId: req.distributor?.id,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const seasons = await prisma.event_season.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        is_current: false,
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        image_url: true,
      },
    });

    logEventFetched(ctx, seasons.length);
    return seasons;
    } catch (error) {
      logEventFailed(ctx, error);
      throw error;
    }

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
}
