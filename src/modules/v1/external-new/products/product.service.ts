import type { ExternalRequest } from '@/middleware/externalAuth';
import type { GetProductsQuery } from './product.types';
import {
  extractEventPrices,
  isZeroPricedEvent,
  productTypeMap,
  resolveMinPrice,
  resolveTranslationLanguageId,
} from '../utils/common';
import {
  buildScheduleDistributorAccessWhere,
  eventPricingWithoutVoucherWhere,
  type EventPricingTicketRow,
  loadEventPricingsByScheduleId,
  mapEventPricingsToTickets,
  resolveScheduleAccess,
} from '../utils/schedule-sale-channel-access';
import { getSchedulesSoldOutMap } from '../utils/schedule-sold-out';
import moment from 'moment';
import { prisma } from '@/config/prisma';
import { Prisma, product_status, product_type } from '@prisma/client';
import { AppError } from '@/middleware/errorHandler';
import bcrypt from 'bcryptjs';
import { JsonValue } from '@prisma/client/runtime/client';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';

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
    source: 'product.service',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.productType ? { productType: ctx.productType } : {}),
    ...(ctx.slug ? { slug: ctx.slug } : {}),
  });
}

const PUBLISHED_PRODUCT_STATUSES: product_status[] = [
  product_status.PUBLISHED,
  product_status.OPEN_TO_REGISTER,
  product_status.OPEN_TO_SALE,
  product_status.SALE_OPENING_SOON,
];

export class ProductService {
  async getAllProducts(req: ExternalRequest) {
    const { product_type = 'EVENT' } = req.query as unknown as Partial<GetProductsQuery>;
    const ctx: ProductLogContext = {
      operation: 'getAllProducts',
      distributorId: req.distributor?.id,
      productType: product_type,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const {
      page = 1,
      limit = 10,
      product_ids,
      category,
      series,
      season,
      screen,
      start_date,
      end_date,
      type,
      locale,
    } = req.query as unknown as GetProductsQuery;

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const translationLanguageId = await resolveTranslationLanguageId(locale);

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const pageNum = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limitNum =
      Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 8;
    const skip = (pageNum - 1) * limitNum;

    const normalizeSlug = (value?: string) => {
      if (typeof value !== 'string') return undefined;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    };
    const categorySlug = normalizeSlug(category);
    const seriesSlug = normalizeSlug(series);
    const seasonSlug = normalizeSlug(season);
    const screenSlug = normalizeSlug(screen);

    // Season slug — all linked events, ignore schedule dates — comment out block below to disable
    if (seasonSlug) {
      const seasonResult = await this.getPastSeasonProducts(req);
      logProductFetched(ctx, seasonResult.data.length);
      return seasonResult;
    }

    const productIds = product_ids
      ? product_ids
          .split(',')
          .map(id => Number(id))
          .filter(id => Number.isFinite(id) && id > 0 && allowedProductIds.includes(id))
      : [];

    let startDate = start_date ? moment(start_date).startOf('day').toDate() : null;
    let endDate = end_date ? moment(end_date).endOf('day').toDate() : null;
    const now = moment().toDate();
    const todayStart = moment().startOf('day').toDate();
    const scheduleAccessWhere = buildScheduleDistributorAccessWhere(
      req.distributor.sale_channel.id,
      req.distributor.id,
    );
    const activeFutureOccurrenceWhere: Prisma.event_configWhereInput = {
      is_deleted: false,
      is_active: true,
      OR: [{ end_datetime: { gte: todayStart } }, { start_datetime: { gte: now } }],
    };

    const productWhere: Prisma.productWhereInput = {
      is_deleted: false,
      status: {
        in: PUBLISHED_PRODUCT_STATUSES,
      },
      product_type: { in: productTypeMap[product_type] },
      ...(productIds.length > 0 && { id: { in: productIds } }),
      id: { in: allowedProductIds },
      ...(categorySlug && {
        category: {
          slug: categorySlug,
        },
      }),
      ...(seriesSlug && {
        event_series: {
          slug: seriesSlug,
        },
      }),
      ...(seasonSlug && {
        event_season: {
          slug: seasonSlug,
        },
      }),
      ...(screenSlug && {
        screen: {
          slug: screenSlug,
        },
      }),
      ...(allowedBusinessUnitIds.length > 0 && {
        business_unit_id: { in: allowedBusinessUnitIds },
      }),
      ...(type === 'past'
        ? {
            AND: [
              {
                eventConfigs: {
                  some: {
                    is_deleted: false,
                    is_active: true,
                    end_datetime: {
                      lt: todayStart,
                      ...(endDate && {
                        lte: endDate,
                      }),
                    },
                  },
                },
              },
              {
                NOT: {
                  eventConfigs: {
                    some: activeFutureOccurrenceWhere,
                  },
                },
              },
              ...(product_type === 'EVENT'
                ? [
                    {
                      schedules: {
                        some: {
                          ...scheduleAccessWhere,
                          end_datetime: {
                            lt: todayStart,
                            ...(endDate && {
                              lte: endDate,
                            }),
                          },
                        },
                      },
                    },
                    {
                      NOT: {
                        schedules: {
                          some: {
                            ...scheduleAccessWhere,
                            OR: [
                              { end_datetime: { gte: todayStart } },
                              { start_datetime: { gte: now } },
                            ],
                          },
                        },
                      },
                    },
                  ]
                : []),
            ],
          }
        : startDate
          ? {
              eventConfigs: {
                some: {
                  is_deleted: false,
                  is_active: true,
                  start_datetime: {
                    gte: startDate,
                  },
                  ...(endDate && {
                    end_datetime: {
                      lte: endDate,
                    },
                  }),
                },
              },
            }
          : {
              eventConfigs: {
                some: {
                  is_deleted: false,
                  is_active: true,
                  start_datetime: {
                    gte: now,
                  },
                  ...(endDate && {
                    end_datetime: {
                      lte: endDate,
                    },
                  }),
                },
              },
            }),
      ...(product_type === 'EVENT' && type !== 'past'
        ? {
            schedules: {
              some: scheduleAccessWhere,
            },
          }
        : product_type !== 'EVENT'
          ? {
              schedules: {
                some: {
                  schedulePriceCards: {
                    some: {
                      sale_channel_id: req.distributor.sale_channel.id,
                      is_deleted: false,
                      is_active: true,
                    },
                  },
                },
              },
            }
          : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where: productWhere,
        skip,
        take: limitNum,
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          short_description: true,
          status: true,
          event_thumbnail_url: true,
          product_type: true,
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
          screen: {
            select: {
              slug: true,
              name: true,
            },
          },
          eventConfigs: {
            where: {
              is_deleted: false,
              is_active: true,
              ...(type === 'past'
                ? {
                    end_datetime: {
                      lt: todayStart,
                      ...(endDate && {
                        lte: endDate,
                      }),
                    },
                  }
                : startDate
                  ? {
                      start_datetime: {
                        gte: startDate,
                      },
                      ...(endDate && {
                        end_datetime: {
                          lte: endDate,
                        },
                      }),
                    }
                  : {
                      start_datetime: {
                        gte: now,
                      },
                    }),
            },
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
          ...(product_type === 'EVENT'
            ? {
                eventPricings: {
                  where: {
                    is_deleted: false,
                    is_active: true,
                    ...eventPricingWithoutVoucherWhere,
                    eventPricingSchedules: {
                      some: {
                        is_deleted: false,
                        is_active: true,
                        schedule: buildScheduleDistributorAccessWhere(
                          req.distributor.sale_channel.id,
                          req.distributor.id,
                        ),
                      },
                    },
                  },
                  select: {
                    price: true,
                  },
                  orderBy: {
                    price: 'asc',
                  },
                },
              }
            : {
                schedules: {
                  where: {
                    schedulePriceCards: {
                      some: {
                        sale_channel_id: req.distributor.sale_channel.id,
                        is_deleted: false,
                        is_active: true,
                      },
                    },
                  },
                  select: {
                    id: true,
                    start_datetime: true,
                    end_datetime: true,
                    schedulePriceCards: {
                      where: {
                        sale_channel_id: req.distributor.sale_channel.id,
                        is_deleted: false,
                        is_active: true,
                      },
                      select: {
                        price_card: {
                          select: {
                            priceCardClasses: {
                              select: {
                                priceCardTicketTypes: {
                                  select: {
                                    price: true,
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                  orderBy: { id: 'asc' },
                },
              }),
          category: {
            select: {
              // id: true,
              name: true,
              slug: true,
            },
          },
          business_unit: {
            select: {
              country: {
                select: {
                  currency: {
                    select: {
                      // id: true,
                      name: true,
                      code: true,
                      symbol: true,
                    },
                  },
                },
              },
            },
          },
          ...(translationLanguageId != null && {
            productTranslations: {
              where: { language_id: translationLanguageId },
              take: 1,
              select: {
                name: true,
                description: true,
                short_description: true,
                event_thumbnail_url: true,
              },
            },
          }),
        },
      }),
      prisma.product.count({ where: productWhere }),
    ]);

    const validateSaleChannel = (p: any) => {
      if (!p.product_type) return false;
      let validate = false;
      switch (p.product_type) {
        case 'EVENT': {
          const hasSaleChannel =
            (p.eventPricings && p.eventPricings.length > 0) ||
            (p.eventConfigs && p.eventConfigs.length > 0);
          validate = hasSaleChannel;
          break;
        }
        default: {
          const hasSaleChannel = p.schedules && p.schedules.length > 0;
          validate = hasSaleChannel;
          break;
        }
      }
      return validate;
    };

    const transformedRows = rows
      .filter(p => validateSaleChannel(p))
      .filter(p => p.product_type !== 'EVENT' || !isZeroPricedEvent((p as any).eventPricings))
      .map((row: any) => {
        let minPrice: number | null = null;
        let startDate: string | null = null;
        let endDate: string | null = null;
        let seasonLabel: string | null = null;
        let isScheduleUpcoming: boolean = false;

        switch (row.product_type) {
          case 'EVENT': {
            const eventPrices = extractEventPrices(row.eventPricings);
            minPrice = resolveMinPrice(eventPrices);

            const eventDates = (row.eventConfigs || [])
              .map((ec: any) => ec?.start_datetime)
              .filter((d: any) => d != null)
              .map((d: any) => new Date(d))
              .filter((d: Date) => !Number.isNaN(d.getTime()));

            isScheduleUpcoming = eventDates.some((d: Date) => d > now);

            startDate =
              eventDates.length > 0
                ? new Date(Math.min(...eventDates.map((d: Date) => d.getTime()))).toISOString()
                : null;
            endDate =
              eventDates.length > 0
                ? new Date(Math.max(...eventDates.map((d: Date) => d.getTime()))).toISOString()
                : null;
            seasonLabel =
              eventDates.length > 0
                ? (() => {
                    const firstEventDate = new Date(
                      Math.min(...eventDates.map((d: Date) => d.getTime())),
                    );
                    const month = firstEventDate.getUTCMonth();
                    const year = firstEventDate.getUTCFullYear();
                    const startYear = month >= 3 ? year : year - 1;
                    const endYearShort = String(startYear + 1).slice(-2);
                    return `${startYear}-${endYearShort}`;
                  })()
                : null;

            break;
          }
          default: {
            const schedulePrices: number[] = [];
            for (const sched of row.schedules ?? []) {
              for (const spc of sched.schedulePriceCards ?? []) {
                const classes = spc.price_card?.priceCardClasses ?? [];
                for (const pc of classes) {
                  for (const ptt of pc.priceCardTicketTypes ?? []) {
                    const n = Number(ptt.price);
                    if (Number.isFinite(n)) schedulePrices.push(n);
                  }
                }
              }
            }
            minPrice = schedulePrices.length > 0 ? Math.min(...schedulePrices) : null;

            const schedules = row.schedules || [];
            startDate =
              schedules.length > 0
                ? new Date(
                    Math.min(...schedules.map((s: any) => s.start_datetime ?? '')),
                  ).toISOString()
                : null;

            endDate =
              schedules.length > 0
                ? new Date(
                    Math.max(...schedules.map((s: any) => s.end_datetime ?? '')),
                  ).toISOString()
                : null;

            isScheduleUpcoming = schedules.some((s: any) => new Date(s.start_datetime ?? '') > now);
            break;
          }
        }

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
          product_type: row.product_type,
          description,
          short_description,
          status: row.status,
          category: row.category,
          min_price: minPrice,
          currency: row.business_unit?.country?.currency ?? null,
          start_date: startDate,
          end_date: endDate,
          has_upcoming_schedule: isScheduleUpcoming,
          images:
            row.images.map((image: any) => ({
              imageUrl: image.imageUrl,
              name: image.image_set.name,
              height: image.image_set.height,
              width: image.image_set.width,
            })) ?? [],

          // EVENT specific fields
          thumbnail_url,
          screen: row.screen ?? null,
          season_label: seasonLabel,
        };
      });

    const sortedRows = transformedRows.sort((a, b) => {
      if (!a.start_date) return 1;
      if (!b.start_date) return -1;

      return new Date(a.start_date).getTime() - new Date(b.start_date).getTime();
    });

    const result = {
      data: sortedRows,
      total,
      page: pageNum,
      limit: limitNum,
      total_pages: Math.ceil(total / limitNum),
    };

    logProductFetched(ctx, sortedRows.length);
    return result;
    } catch (error) {
      logProductFailed(ctx, error);
      throw error;
    }
  }

  private async getPastSeasonProducts(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const {
      page = 1,
      limit = 10,
      product_ids,
      category,
      series,
      season,
      screen,
      product_type = 'EVENT',
      locale,
    } = req.query as unknown as GetProductsQuery;

    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const translationLanguageId = await resolveTranslationLanguageId(locale);

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const pageNum = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limitNum =
      Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 8;
    const skip = (pageNum - 1) * limitNum;

    const normalizeSlug = (value?: string) => {
      if (typeof value !== 'string') return undefined;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    };

    const categorySlug = normalizeSlug(category);
    const seriesSlug = normalizeSlug(series);
    const seasonSlug = normalizeSlug(season);
    const screenSlug = normalizeSlug(screen);
    const productIds = product_ids
      ? product_ids
          .split(',')
          .map(id => Number(id))
          .filter(id => Number.isFinite(id) && id > 0 && allowedProductIds.includes(id))
      : [];

    const now = moment().toDate();

    const productWhere: Prisma.productWhereInput = {
      is_deleted: false,
      status: {
        in: [...PUBLISHED_PRODUCT_STATUSES, product_status.ARCHIVED],
      },
      product_type: { in: productTypeMap[product_type] },
      ...(productIds.length > 0 && { id: { in: productIds } }),
      id: { in: allowedProductIds },
      ...(categorySlug && {
        category: {
          slug: categorySlug,
        },
      }),
      ...(seriesSlug && {
        event_series: {
          slug: seriesSlug,
        },
      }),
      ...(seasonSlug && {
        event_season: {
          slug: seasonSlug,
        },
      }),
      ...(screenSlug && {
        screen: {
          slug: screenSlug,
        },
      }),
      ...(allowedBusinessUnitIds.length > 0 && {
        business_unit_id: { in: allowedBusinessUnitIds },
      }),
    };

    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where: productWhere,
        skip,
        take: limitNum,
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          short_description: true,
          status: true,
          event_thumbnail_url: true,
          product_type: true,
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
          screen: {
            select: {
              slug: true,
              name: true,
            },
          },
          eventConfigs: {
            where: {
              is_deleted: false,
              is_active: true,
            },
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
          ...(product_type === 'EVENT'
            ? {
                eventPricings: {
                  where: {
                    is_deleted: false,
                    is_active: true,
                    ...eventPricingWithoutVoucherWhere,
                  },
                  select: {
                    price: true,
                  },
                  orderBy: {
                    price: 'asc',
                  },
                },
              }
            : {}),
          category: {
            select: {
              name: true,
              slug: true,
            },
          },
          business_unit: {
            select: {
              country: {
                select: {
                  currency: {
                    select: {
                      name: true,
                      code: true,
                      symbol: true,
                    },
                  },
                },
              },
            },
          },
          ...(translationLanguageId != null && {
            productTranslations: {
              where: { language_id: translationLanguageId },
              take: 1,
              select: {
                name: true,
                description: true,
                short_description: true,
                event_thumbnail_url: true,
              },
            },
          }),
        },
      }),
      prisma.product.count({ where: productWhere }),
    ]);

    const transformedRows = rows
      .filter((row: any) => !isZeroPricedEvent(row.eventPricings))
      .map((row: any) => {
      let minPrice: number | null = null;
      let startDate: string | null = null;
      let rowEndDate: string | null = null;
      let seasonLabel: string | null = null;
      let isScheduleUpcoming = false;

      const eventPrices = extractEventPrices(row.eventPricings);
      minPrice = resolveMinPrice(eventPrices);

      const eventDates = (row.eventConfigs || [])
        .map((ec: any) => ec?.start_datetime)
        .filter((d: any) => d != null)
        .map((d: any) => new Date(d))
        .filter((d: Date) => !Number.isNaN(d.getTime()));

      isScheduleUpcoming = eventDates.some((d: Date) => d > now);

      startDate =
        eventDates.length > 0
          ? new Date(Math.min(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      rowEndDate =
        eventDates.length > 0
          ? new Date(Math.max(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      seasonLabel =
        eventDates.length > 0
          ? (() => {
              const firstEventDate = new Date(Math.min(...eventDates.map((d: Date) => d.getTime())));
              const month = firstEventDate.getUTCMonth();
              const year = firstEventDate.getUTCFullYear();
              const startYear = month >= 3 ? year : year - 1;
              const endYearShort = String(startYear + 1).slice(-2);
              return `${startYear}-${endYearShort}`;
            })()
          : null;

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
        product_type: row.product_type,
        description,
        short_description,
        status: row.status,
        category: row.category,
        min_price: minPrice,
        currency: row.business_unit?.country?.currency ?? null,
        start_date: startDate,
        end_date: rowEndDate,
        has_upcoming_schedule: isScheduleUpcoming,
        images:
          row.images.map((image: any) => ({
            imageUrl: image.imageUrl,
            name: image.image_set.name,
            height: image.image_set.height,
            width: image.image_set.width,
          })) ?? [],
        thumbnail_url,
        screen: row.screen ?? null,
        season_label: seasonLabel,
      };
    });

    const sortedRows = transformedRows.sort((a, b) => {
      if (!a.start_date) return 1;
      if (!b.start_date) return -1;
      return new Date(a.start_date).getTime() - new Date(b.start_date).getTime();
    });

    return {
      data: sortedRows,
      total,
      page: pageNum,
      limit: limitNum,
      total_pages: Math.ceil(total / limitNum),
    };
  }

  async getProductBySlug(req: ExternalRequest, slug: string) {
    const ctx: ProductLogContext = {
      operation: 'getProductBySlug',
      distributorId: req.distributor?.id,
      slug,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { locale } = req.query as { locale?: string };
    const translationLanguageId = await resolveTranslationLanguageId(locale);

    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const passwordFromQuery =
      typeof (req.query as { password?: string })?.password === 'string'
        ? String((req.query as { password?: string }).password).trim()
        : '';
    const hasDraftPassword = passwordFromQuery.length > 0;

    const statusFilter = [
      product_status.PUBLISHED,
      product_status.PRIVATE,
      product_status.DRAFT,
      product_status.OPEN_TO_SALE,
      product_status.SALE_OPENING_SOON,
      product_status.OPEN_TO_REGISTER,
      product_status.ARCHIVED,
    ];

    const product = await prisma.product.findFirst({
      where: {
        slug,
        is_deleted: false,
        id: { in: allowedProductIds },
        status: { in: statusFilter },
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        product_type: true,
        description: true,
        short_description: true,
        status: true,
        draft_password: true,
        event_default_duration: true,
        event_cast_and_crew_description: true,
        event_dress_code_description: true,
        event_dress_code_image_url: true,
        event_timeline_heading: true,
        event_timeline_subheading: true,
        event_timeline_programme: true,
        event_thumbnail_url: true,
        event_media_url: true,
        event_seo_title: true,
        event_seo_description: true,
        event_seo_keywords: true,
        event_seo_image_url: true,
        event_seo_image_alt_text: true,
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
        base_price_card: {
          select: {
            priceCardClasses: {
              select: {
                priceCardTicketTypes: {
                  select: {
                    price: true,
                  },
                },
              },
            },
          },
        },
        eventCastAndCrews: {
          where: { is_deleted: false, cast_and_crew: { is_deleted: false } },
          orderBy: { sort_order: 'asc' },
          select: {
            id: true,
            cast_and_crew_id: true,
            cast_and_crew: {
              select: {
                // id: true,
                name: true,
                description: true,
                image_url: true,
                type: true,
              },
            },
            stage_name: true,
            sort_order: true,
          },
        },
        eventTimelines: {
          where: { is_deleted: false },
          orderBy: { sort_order: 'asc' },
          select: {
            // id: true,
            title: true,
            description: true,
            duration: true,
            sort_order: true,
          },
        },
        eventGalleries: {
          where: { is_deleted: false },
          orderBy: { sort_order: 'asc' },
          select: {
            // id: true,
            image_url: true,
            sort_order: true,
          },
        },
        event_terms_and_conditions: true,
        is_grouping: true,
        category: {
          select: {
            // id: true,
            name: true,
            slug: true,
          },
        },
        business_unit: {
          select: {
            // id: true,
            name: true,
            country: {
              select: {
                currency: {
                  select: {
                    // id: true,
                    name: true,
                    code: true,
                    symbol: true,
                  },
                },
              },
            },
          },
        },
        product_addon: {
          where: { addon: { is_deleted: false, is_active: true } },
          take: 1,
          select: { addon_id: true },
        },
        ...(translationLanguageId != null && {
          productTranslations: {
            where: { language_id: translationLanguageId },
            take: 1,
            select: {
              name: true,
              description: true,
              short_description: true,
              event_thumbnail_url: true,
              event_media_url: true,
              event_terms_and_conditions: true,
              event_dress_code_description: true,
              event_timeline_heading: true,
              event_timeline_subheading: true,
              event_timeline_programme: true,
              event_cast_and_crew_description: true,
              event_seo_title: true,
              event_seo_description: true,
              event_seo_keywords: true,
              event_seo_image_url: true,
              event_seo_image_alt_text: true,
            },
          },
        }),
        schedules: {
          where: {
            schedulePriceCards: {
              some: {
                sale_channel_id: req.distributor.sale_channel.id,
                is_deleted: false,
                is_active: true,
              },
            },
          },
          select: {
            id: true,
            schedulePriceCards: {
              where: {
                sale_channel_id: req.distributor.sale_channel.id,
                is_deleted: false,
                is_active: true,
              },
              select: {
                price_card: {
                  select: {
                    priceCardClasses: {
                      select: {
                        ticket_class_id: true,
                        ticket_class: {
                          select: {
                            id: true,
                            name: true,
                          },
                        },
                        priceCardTicketTypes: {
                          select: {
                            price: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const accessCtx = {
      saleChannelId: req.distributor.sale_channel.id,
      distributorId: req.distributor.id,
    };

    let eventPricingsForProduct: Awaited<ReturnType<typeof loadEventPricingsByScheduleId>> | null =
      null;

    if (product.product_type === 'EVENT') {
      if (product.status === product_status.ARCHIVED) {
        const archivedPricings = await prisma.event_pricing.findMany({
          where: {
            product_id: product.id,
            is_deleted: false,
            is_active: true,
            ...eventPricingWithoutVoucherWhere,
          },
          select: {
            price: true,
            ticket_class: {
              select: { id: true, name: true },
            },
            ticket_type: {
              select: { id: true, name: true },
            },
          },
        });
        if (archivedPricings.length > 0) {
          const rows: EventPricingTicketRow[] = archivedPricings.map(pricing => ({
            ticket_class: pricing.ticket_class,
            ticket_type: pricing.ticket_type,
            price: pricing.price,
          }));
          eventPricingsForProduct = new Map([[0, rows]]);
        }
      } else {
        const eventSchedules = await prisma.schedule.findMany({
          where: {
            product_id: product.id,
            is_deleted: false,
            is_active: true,
          },
          select: { id: true },
        });
        const scheduleIds = eventSchedules.map(s => s.id);
        const { scheduleIdsUsingOverrides, allowedScheduleIds } = await resolveScheduleAccess(
          scheduleIds,
          accessCtx,
        );

        if (allowedScheduleIds.size === 0) {
          throw new AppError('Product not available for this distributor', 404);
        }

        eventPricingsForProduct = await loadEventPricingsByScheduleId(
          product.id,
          [...allowedScheduleIds],
          accessCtx,
          scheduleIdsUsingOverrides,
        );
      }
    } else {
      let saleChannelValidate = true;
      if (!product.schedules || product.schedules.length === 0) {
        saleChannelValidate = false;
      }
      if (!saleChannelValidate) {
        throw new AppError('Product not available for this distributor', 404);
      }
    }

    if (product.status === product_status.DRAFT) {
      if (!hasDraftPassword) {
        throw new AppError('DRAFT_PASSWORD_REQUIRED', 400);
      }
      const hash = product.draft_password as string | null;
      if (!hash || !(await bcrypt.compare(passwordFromQuery, hash))) {
        throw new AppError('Invalid draft password', 401);
      }
    }

    // const schedules = await prisma.schedule.findMany({
    //   where: {
    //     product_id: product.id,
    //     is_deleted: false,
    //     is_active: true,
    //   },
    //   select: {
    //     id: true,
    //     start_datetime: true,
    //     end_datetime: true,
    //     product_time_slot: {
    //       select: {
    //         id: true,
    //         time_slot_range: {
    //           select: {
    //             id: true,
    //             start_time: true,
    //             end_time: true,
    //           },
    //         },
    //       },
    //     },
    //     eventConfigs: {
    //       select: {
    //         id: true,
    //         is_seat_booking_enabled: true,
    //         registration_start_date: true,
    //         registration_end_date: true,
    //         screen: {
    //           select: {
    //             id: true,
    //             name: true,
    //           },
    //         },
    //         layout: {
    //           select: {
    //             chart_id: true,
    //           },
    //         },
    //       },
    //     },
    //     schedulePriceCards: {
    //       where: {
    //         sale_channel_id: req.distributor.sale_channel.id,
    //         is_deleted: false,
    //         is_active: true,
    //       },
    //       select: {
    //         price_card: {
    //           select: {
    //             priceCardClasses: {
    //               select: {
    //                 ticket_class_id: true,
    //                 ticket_class: {
    //                   select: {
    //                     id: true,
    //                     name: true,
    //                   },
    //                 },
    //                 priceCardTicketTypes: {
    //                   select: {
    //                     ticket_type_id: true,
    //                     ticket_type: {
    //                       select: {
    //                         id: true,
    //                         name: true,
    //                       },
    //                     },
    //                     price: true,
    //                   },
    //                 },
    //               },
    //             },
    //           },
    //         },
    //       },
    //     },
    //   },
    // });

    // const finalSchedules = [];

    let minPrice: number | null = null;
    // let maxPrice: number | null = null;

    // let minDuration: number | null = null;
    // let maxDuration: number | null = null;

    // const updatePriceRange = (price: number) => {
    //   if (minPrice === null || price < minPrice) {
    //     minPrice = price;
    //   }

    //   if (maxPrice === null || price > maxPrice) {
    //     maxPrice = price;
    //   }
    // };

    // const updateDurationRange = (
    //   startTime?: string | Date | null,
    //   endTime?: string | Date | null,
    // ) => {
    //   if (!startTime || !endTime) return;

    //   const duration = moment(endTime).diff(moment(startTime), 'minutes');

    //   if (minDuration === null || duration < minDuration) {
    //     minDuration = duration;
    //   }

    //   if (maxDuration === null || duration > maxDuration) {
    //     maxDuration = duration;
    //   }
    // };

    // switch (product.product_type) {
    //   case 'EVENT': {
    //     if (!product.eventPricings || product.eventPricings.length === 0) {
    //       break;
    //     }
    //     const eventSchedules = (schedules || [])
    //       .filter(schedule => {
    //         if (!schedule?.start_datetime) return false;

    //         return new Date(schedule.start_datetime) >= new Date();
    //       })
    //       .map(schedule => {
    //         const startTime = schedule.start_datetime;
    //         const endTime = schedule.end_datetime;

    //         updateDurationRange(startTime, endTime);

    //         const ec0 = schedule.eventConfigs?.[0];

    //         return {
    //           // event_config_id: ec0?.id || null,
    //           schedule_id: schedule.id,
    //           date: startTime ? moment(startTime).format('YYYY-MM-DD') : '',
    //           time_slot: {
    //             // time_slot_id: schedule.product_time_slot?.time_slot_range?.id || null,
    //             start_time: startTime ? moment(startTime).format('HH:mm') : null,
    //             end_time: endTime ? moment(endTime).format('HH:mm') : null,
    //           },
    //           screen: ec0?.screen || null,
    //           is_seat_booking_enabled: ec0?.is_seat_booking_enabled ?? false,
    //           registration_start_date: ec0?.registration_start_date ?? null,
    //           registration_end_date: ec0?.registration_end_date ?? null,
    //           chart_id: ec0?.layout?.chart_id ?? null,
    //           tickets:
    //             product.eventPricings?.map(pricing => {
    //               const price = Number(pricing.price ?? 0);

    //               updatePriceRange(price);

    //               return {
    //                 class_id: pricing.ticket_class?.id,
    //                 class_name: pricing.ticket_class?.name,
    //                 types: pricing.ticket_type
    //                   ? [
    //                       {
    //                         type_id: pricing.ticket_type.id,
    //                         type_name: pricing.ticket_type.name,
    //                         price,
    //                       },
    //                     ]
    //                   : [],
    //               };
    //             }) ?? [],
    //         };
    //       })
    //       .sort((a, b) => a.date.localeCompare(b.date));

    //     finalSchedules.push(...eventSchedules);

    //     break;
    //   }

    //   default: {
    //     const productSchedules =
    //       schedules?.map(schedule => {
    //         const startTime = schedule.product_time_slot?.time_slot_range?.start_time;
    //         const endTime = schedule.product_time_slot?.time_slot_range?.end_time;

    //         updateDurationRange(startTime, endTime);

    //         return {
    //           schedule_id: schedule.id,
    //           date: moment(schedule.start_datetime).format('YYYY-MM-DD'),
    //           time_slot: {
    //             time_slot_id: schedule.product_time_slot?.time_slot_range?.id,
    //             start_time: startTime ? moment(startTime).format('HH:mm') : null,
    //             end_time: endTime ? moment(endTime).format('HH:mm') : null,
    //           },

    //           tickets:
    //             schedule.schedulePriceCards?.map(pc =>
    //               pc.price_card.priceCardClasses.map(tc => ({
    //                 class_id: tc.ticket_class.id,
    //                 class_name: tc.ticket_class.name,
    //                 types: tc.priceCardTicketTypes.map(ptt => {
    //                   const price = Number(ptt.price ?? 0);

    //                   updatePriceRange(price);

    //                   return {
    //                     type_id: ptt.ticket_type.id,
    //                     type_name: ptt.ticket_type.name,
    //                     price,
    //                   };
    //                 }),
    //               })),
    //             ) ?? [],
    //         };
    //       }) ?? [];

    //     finalSchedules.push(...productSchedules);

    //     break;
    //   }
    // }

    const minFromEventPricings = (): number | null => {
      if (eventPricingsForProduct) {
        const prices: number[] = [];
        for (const rows of eventPricingsForProduct.values()) {
          for (const row of rows) {
            const n = Number(row.price);
            if (Number.isFinite(n)) prices.push(n);
          }
        }
        return resolveMinPrice(prices);
      }
      const prices = (product as { eventPricings?: { price?: unknown }[] }).eventPricings ?? [];
      const nums = prices.map((ep: { price?: unknown }) => Number(ep.price));
      return resolveMinPrice(nums);
    };

    const minFromSchedulePriceCards = (): number | null => {
      const prices: number[] = [];
      for (const sched of product.schedules ?? []) {
        for (const spc of sched.schedulePriceCards ?? []) {
          const classes = spc.price_card?.priceCardClasses ?? [];
          for (const pc of classes) {
            for (const ptt of pc.priceCardTicketTypes ?? []) {
              const n = Number(ptt.price);
              if (Number.isFinite(n)) prices.push(n);
            }
          }
        }
      }
      return prices.length > 0 ? Math.min(...prices) : null;
    };

    switch (product.product_type) {
      case 'EVENT': {
        minPrice = minFromEventPricings();
        if (minPrice == null) {
          throw new AppError('Product not found', 404);
        }
        break;
      }
      default: {
        minPrice = minFromSchedulePriceCards();
        break;
      }
    }

    const tr = translationLanguageId != null ? product.productTranslations?.[0] : null;
    const pickStr = (localized: string | null | undefined, en: string | null | undefined) =>
      localized != null && String(localized).trim() !== '' ? localized : (en ?? null);
    const pickKeywords = (
      localized: JsonValue | string[] | null | undefined,
      en: JsonValue | string[] | null | undefined,
    ) =>
      Array.isArray(localized) && localized.length > 0 ? localized : Array.isArray(en) ? en : [];

    const name = pickStr(tr?.name, product.name);
    const description = pickStr(tr?.description, product.description);
    const short_description = pickStr(tr?.short_description, product.short_description);
    const thumbnail_url = pickStr(tr?.event_thumbnail_url, product.event_thumbnail_url);
    const media_url = pickStr(tr?.event_media_url, product.event_media_url);
    const terms_and_conditions = pickStr(
      tr?.event_terms_and_conditions,
      product.event_terms_and_conditions,
    );
    const dressDescription = pickStr(
      tr?.event_dress_code_description,
      product.event_dress_code_description,
    );
    const timelineHeading = pickStr(tr?.event_timeline_heading, product.event_timeline_heading);
    const timelineSubheading = pickStr(
      tr?.event_timeline_subheading,
      product.event_timeline_subheading,
    );
    const timelineProgramme = pickStr(
      tr?.event_timeline_programme,
      product.event_timeline_programme,
    );
    const castSectionDescription = pickStr(
      tr?.event_cast_and_crew_description,
      product.event_cast_and_crew_description,
    );
    const seoTitle = pickStr(tr?.event_seo_title, product.event_seo_title);
    const seoDescription = pickStr(tr?.event_seo_description, product.event_seo_description);
    const seoKeywords = pickKeywords(tr?.event_seo_keywords, product.event_seo_keywords);
    const seoImageUrl = pickStr(tr?.event_seo_image_url, product.event_seo_image_url);
    const seoImageAlt = pickStr(tr?.event_seo_image_alt_text, product.event_seo_image_alt_text);

    const transformedProduct = {
      id: product.id,
      name,
      slug: product.slug,
      description,
      short_description,
      status: product.status,
      category: product.category,
      thumbnail_url,
      // business_unit: product.business_unit,
      currency: product.business_unit?.country?.currency ?? null,
      timeline: {
        event_default_duration: product.event_default_duration ?? null,
        heading: timelineHeading,
        late_comer_policy: timelineSubheading,
        timeline_data: product.eventTimelines
          .map((timeline: any) => ({
            // id: timeline.id,
            title: timeline.title,
            description: timeline.description,
            duration: timeline.duration,
            sort_order: timeline.sort_order,
          }))
          .sort((a: any, b: any) => a.sort_order - b.sort_order),
      },
      cast_and_crew: {
        description: castSectionDescription,
        cast_and_crew_data: product.eventCastAndCrews
          .map((cc: any) => ({
            // id: cc.id,
            name: cc.cast_and_crew.name,
            description: cc.cast_and_crew.description,
            image_url: cc.cast_and_crew.image_url,
            type: cc.cast_and_crew.type,
            stage_name: cc.stage_name,
          }))
          .sort((a: any, b: any) => a.sort_order - b.sort_order),
      },
      dress_code: {
        description: dressDescription,
        image_url: product.event_dress_code_image_url,
      },
      gallery: {
        gallery_data: product.eventGalleries
          .map((gallery: any) => ({
            // id: gallery.id,
            image_url: gallery.image_url,
            sort_order: gallery.sort_order,
          }))
          .sort((a: any, b: any) => a.sort_order - b.sort_order),
      },
      programme: timelineProgramme,
      terms_and_conditions,
      seo: {
        title: seoTitle,
        description: seoDescription,
        keywords: seoKeywords,
        image_url: seoImageUrl,
        image_alt_text: seoImageAlt,
      },
      media_url,
      has_addons: Array.isArray(product.product_addon) && product.product_addon.length > 0,
      // schedules: finalSchedules,
      min_price: minPrice,
      images:
        product.images.map((image: any) => ({
          imageUrl: image.imageUrl,
          name: image.image_set.name,
          height: image.image_set.height,
          width: image.image_set.width,
        })) ?? [],
    };

    logProductFetched(ctx, 1);
    return transformedProduct;
    } catch (error) {
      logProductFailed(ctx, error);
      throw error;
    }
  }

  async getschedulesBySlug(req: ExternalRequest, slug: string) {
    const ctx: ProductLogContext = {
      operation: 'getschedulesBySlug',
      distributorId: req.distributor?.id,
      slug,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const statusFilter = [
      product_status.PUBLISHED,
      product_status.PRIVATE,
      product_status.DRAFT,
      product_status.OPEN_TO_SALE,
      product_status.SALE_OPENING_SOON,
      product_status.OPEN_TO_REGISTER,
      product_status.ARCHIVED,
    ];

    const now = moment().toDate();

    const product = await prisma.product.findFirst({
      where: {
        slug,
        is_deleted: false,
        id: { in: allowedProductIds },
        status: { in: statusFilter },
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: {
        id: true,
        product_type: true,
        slug: true,
        status: true,
        schedules: {
          where: {
            // schedulePriceCards: {
            //   some: {
            //     sale_channel_id: req.distributor.sale_channel.id,
            //     is_deleted: false,
            //     is_active: true,
            //   },
            // },
            start_datetime: {
              gte: now,
            },
            // eventPricingSchedules: {
            //   some: {
            //     event_pricing: {
            //       eventPricingSaleChannels: {
            //         some: {
            //           sale_channel_id: req.distributor.sale_channel.id,
            //         },
            //       },
            //     },
            //   },
            // },
          },
          select: {
            id: true,
          },
        },
      },
    });

    // console.log('product===>', JSON.stringify(product, null, 2));

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const accessCtx = {
      saleChannelId: req.distributor.sale_channel.id,
      distributorId: req.distributor.id,
    };

    // console.log('accessCtx===>', JSON.stringify(accessCtx, null, 2));

    const schedulesRaw = await prisma.schedule.findMany({
      where: {
        product_id: product.id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        start_datetime: true,
        end_datetime: true,
        product_time_slot: {
          select: {
            id: true,
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              },
            },
          },
        },
        eventConfigs: {
          select: {
            id: true,
            is_seat_booking_enabled: true,
            registration_start_date: true,
            registration_end_date: true,
            screen: {
              select: {
                id: true,
                name: true,
              },
            },
            layout: {
              select: {
                chart_id: true,
              },
            },
          },
        },
        schedulePriceCards: {
          where: {
            sale_channel_id: req.distributor.sale_channel.id,
            is_deleted: false,
            is_active: true,
          },
          select: {
            price_card: {
              select: {
                priceCardClasses: {
                  select: {
                    ticket_class_id: true,
                    ticket_class: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                    priceCardTicketTypes: {
                      select: {
                        ticket_type_id: true,
                        ticket_type: {
                          select: {
                            id: true,
                            name: true,
                          },
                        },
                        price: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    // console.log('transformedProduct===>', JSON.stringify(schedulesRaw, null, 2));

    // Apply distributor's allowed_days_of_week (from settings_json, set on req in
    // verifyExternalAccessKey). Empty list = no day-of-week restriction.
    const allowedDaysSet = new Set(
      (req.distributor.allowed_days_of_week ?? []).map(d => String(d).trim().toUpperCase()),
    );
    let schedules =
      allowedDaysSet.size > 0
        ? schedulesRaw.filter(s => {
            const ref = s?.start_datetime ?? s?.product_time_slot?.time_slot_range?.start_time;
            if (!ref) return false;
            const day = moment(ref).format('ddd').toUpperCase();
            return allowedDaysSet.has(day);
          })
        : schedulesRaw;

    let eventPricingsByScheduleId: Awaited<
      ReturnType<typeof loadEventPricingsByScheduleId>
    > | null = null;

    if (product.product_type === 'EVENT') {
      const scheduleIds = schedules.map(s => s.id);
      const { scheduleIdsUsingOverrides, allowedScheduleIds } = await resolveScheduleAccess(
        scheduleIds,
        accessCtx,
      );

      // console.log('allowedScheduleIds===>1', allowedScheduleIds, scheduleIdsUsingOverrides);

      if (allowedScheduleIds.size === 0 && product.status !== product_status.ARCHIVED) {
        throw new AppError('Product not available for this distributor', 404);
      }

      if (allowedScheduleIds.size > 0) {
        schedules = schedules.filter(s => allowedScheduleIds.has(s.id));
        eventPricingsByScheduleId = await loadEventPricingsByScheduleId(
          product.id,
          schedules.map(s => s.id),
          accessCtx,
          scheduleIdsUsingOverrides,
        );
      }
      // console.log('eventPricingsByScheduleId===>1', JSON.stringify(eventPricingsByScheduleId, null, 2));
    } else if (!product.schedules || product.schedules.length === 0) {
      throw new AppError('Product not available for this distributor', 404);
    }

    const finalSchedules = [];

    let minPrice: number | null = null;
    let maxPrice: number | null = null;
    const eventPricesCollected: number[] = [];

    let minDuration: number | null = null;
    let maxDuration: number | null = null;

    const updatePriceRange = (price: number) => {
      if (minPrice === null || price < minPrice) {
        minPrice = price;
      }

      if (maxPrice === null || price > maxPrice) {
        maxPrice = price;
      }
    };

    const updateDurationRange = (
      startTime?: string | Date | null,
      endTime?: string | Date | null,
    ) => {
      if (!startTime || !endTime) return;

      const duration = moment(endTime).diff(moment(startTime), 'minutes');

      if (minDuration === null || duration < minDuration) {
        minDuration = duration;
      }

      if (maxDuration === null || duration > maxDuration) {
        maxDuration = duration;
      }
    };

    switch (product.product_type) {
      case 'EVENT': {
        if (!eventPricingsByScheduleId) {
          break;
        }
        const eventSchedules = (schedules || [])
          .filter(schedule => {
            if (!schedule?.start_datetime) return false;

            return new Date(schedule.start_datetime) >= new Date();
          })
          .map(schedule => {
            const startTime = schedule.start_datetime;
            const endTime = schedule.end_datetime;

            updateDurationRange(startTime, endTime);

            const ec0 = schedule.eventConfigs?.[0];
            const schedulePricings = eventPricingsByScheduleId.get(schedule.id) ?? [];

            return {
              schedule_id: schedule.id,
              date: startTime ? moment(startTime).format('YYYY-MM-DD') : '',
              time_slot: {
                start_time: startTime ? moment(startTime).format('HH:mm') : null,
                end_time: endTime ? moment(endTime).format('HH:mm') : null,
              },
              screen: ec0?.screen || null,
              is_seat_booking_enabled: ec0?.is_seat_booking_enabled ?? false,
              registration_start_date: ec0?.registration_start_date ?? null,
              registration_end_date: ec0?.registration_end_date ?? null,
              chart_id: ec0?.layout?.chart_id ?? null,
              tickets: mapEventPricingsToTickets(schedulePricings, price => {
                if (Number.isFinite(price)) eventPricesCollected.push(price);
                updatePriceRange(price);
              }),
            };
          })
          .filter(schedule => schedule.tickets.length > 0)
          .sort((a, b) => a.date.localeCompare(b.date));

        finalSchedules.push(...eventSchedules);

        minPrice = resolveMinPrice(eventPricesCollected);
        if (minPrice == null) {
          throw new AppError('Product not available for this distributor', 404);
        }

        break;
      }

      default: {
        if (!schedules || schedules.length === 0) {
          break;
        }
        const productSchedules =
          schedules?.map(schedule => {
            const startTime = schedule.product_time_slot?.time_slot_range?.start_time;
            const endTime = schedule.product_time_slot?.time_slot_range?.end_time;

            updateDurationRange(startTime, endTime);

            return {
              schedule_id: schedule.id,
              date: moment(schedule.start_datetime).format('YYYY-MM-DD'),
              time_slot: {
                time_slot_id: schedule.product_time_slot?.time_slot_range?.id,
                start_time: startTime ? moment(startTime).format('HH:mm') : null,
                end_time: endTime ? moment(endTime).format('HH:mm') : null,
              },
              tickets:
                schedule.schedulePriceCards?.map(pc =>
                  pc.price_card.priceCardClasses.map(tc => ({
                    class_id: tc.ticket_class.id,
                    class_name: tc.ticket_class.name,
                    types: tc.priceCardTicketTypes.map(ptt => {
                      const price = Number(ptt.price ?? 0);

                      updatePriceRange(price);

                      return {
                        type_id: ptt.ticket_type.id,
                        type_name: ptt.ticket_type.name,
                        price,
                      };
                    }),
                  })),
                ) ?? [],
            };
          }) ?? [];

        finalSchedules.push(...productSchedules);

        break;
      }
    }

    const seatAvailabilityByScheduleId = await getSchedulesSoldOutMap(
      finalSchedules.map(schedule => schedule.schedule_id),
    );

    const schedulesResult = {
      product_id: product.id,
      slug: product.slug,
      status: product.status,
      schedules: finalSchedules.map(schedule => {
        const availability = seatAvailabilityByScheduleId.get(schedule.schedule_id);
        return {
          ...schedule,
          is_sold_out: availability?.is_sold_out ?? false,
          available_seats: availability?.available_seats ?? null,
        };
      }),
      min_price: minPrice,
      max_price: maxPrice,
      min_duration: minDuration,
      max_duration: maxDuration,
    };

    logProductFetched(ctx, schedulesResult.schedules.length);
    return schedulesResult;
    } catch (error) {
      logProductFailed(ctx, error);
      throw error;
    }
  }

  async getAllEvents(req: ExternalRequest) {
    const ctx: ProductLogContext = {
      operation: 'getAllEvents',
      distributorId: req.distributor?.id,
      productType: 'EVENT',
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    // const settings = req.distributor.settings;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    const event = await prisma.product.findMany({
      where: {
        id: { in: allowedProductIds },
        is_deleted: false,
        product_type: product_type.EVENT,
        status: {
          in: [
            product_status.PUBLISHED,
            product_status.PRIVATE,
            product_status.DRAFT,
            product_status.OPEN_TO_SALE,
            product_status.SALE_OPENING_SOON,
            product_status.OPEN_TO_REGISTER,
          ],
        },
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      orderBy: {
        created_at: 'desc',
      },
      select: {
        id: true,
        name: true,
        short_description: true,
        description: true,
        slug: true,
        event_thumbnail_url: true,
        event_media_url: true,
        event_seo_title: true,
        event_seo_description: true,
        event_seo_keywords: true,
        event_seo_image_url: true,
        event_seo_image_alt_text: true,
        productTranslations: {
          select: {
            language_id: true,
            language: {
              select: {
                code: true,
                name: true,
              },
            },
            name: true,
            description: true,
            short_description: true,
            event_thumbnail_url: true,
            event_media_url: true,
            event_seo_title: true,
            event_seo_description: true,
            event_seo_keywords: true,
            event_seo_image_url: true,
            event_seo_image_alt_text: true,
          },
        },
      },
    });

    logProductFetched(ctx, event.length);
    return event;
    } catch (error) {
      logProductFailed(ctx, error);
      throw error;
    }
  }
}
