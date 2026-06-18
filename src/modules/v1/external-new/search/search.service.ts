import { ExternalRequest } from '@/middleware/externalAuth';
import { isZeroPricedEvent, resolveMinPrice, resolveTranslationLanguageId } from '../utils/common';
import {
  buildScheduleDistributorAccessWhere,
  eventPricingWithoutVoucherWhere,
} from '../utils/schedule-sale-channel-access';
import { prisma } from '@/config/prisma';
import { Prisma, product_status, product_type } from '@prisma/client';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';

type SearchLogContext = {
  operation: string;
  distributorId?: number;
  searchQuery?: string;
};

function logSearchFetched(ctx: SearchLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'external_search_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.searchQuery ? { searchQuery: ctx.searchQuery } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'External search fetched',
  );
}

function logSearchFailed(ctx: SearchLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_search_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.searchQuery ? { searchQuery: ctx.searchQuery } : {}),
      err: error,
    },
    'External search failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'search.service',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.searchQuery ? { searchQuery: ctx.searchQuery } : {}),
  });
}

const SEARCHABLE_PRODUCT_STATUSES: product_status[] = [
  product_status.PUBLISHED,
  product_status.OPEN_TO_REGISTER,
  product_status.OPEN_TO_SALE,
];

export class SearchService {
  async search(req: ExternalRequest) {
    const queryRaw = String((req.query as { search?: string }).search ?? '').trim();
    const ctx: SearchLogContext = {
      operation: 'search',
      distributorId: req.distributor?.id,
      searchQuery: queryRaw || undefined,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { date, page, limit, locale } = req.query as {
      search?: string;
      date?: string;
      page?: string;
      limit?: string;
      locale?: string;
      // product_type?: 'EVENT' | 'COURSE' | 'PRODUCT' | 'CASH_CARD';
    };

    // const productTypeFilter = product_type ? productTypeMap[product_type] : undefined;

    if (!queryRaw) {
      throw new Error('search is required');
    }

    const translationLanguageId = await resolveTranslationLanguageId(locale);

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const pageNum = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limitNum =
      Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 20;
    const skip = (pageNum - 1) * limitNum;

    const allowedBusinessUnitIds = [
      ...new Set(req.distributor.business_unit_ids.map(Number)),
    ].filter(n => Number.isFinite(n) && n > 0);
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))].filter(
      n => Number.isFinite(n) && n > 0,
    );

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      const emptyResult = { data: [], total: 0, page: pageNum, limit: limitNum, total_pages: 0 };
      logSearchFetched(ctx, 0);
      return emptyResult;
    }

    const eventConfigWhere: Prisma.event_configWhereInput = {
      is_deleted: false,
      is_active: true,
    };

    const scheduleOccurrenceWhere: Prisma.scheduleWhereInput = {
      is_deleted: false,
      is_active: true,
    };

    const applyYmdOccurrenceFilter = (dateYmd: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) {
        throw new Error('date must be in YYYY-MM-DD format');
      }
      const dayStart = new Date(`${dateYmd}T00:00:00.000Z`);
      const dayEnd = new Date(`${dateYmd}T23:59:59.999Z`);
      eventConfigWhere.start_datetime = { gte: dayStart, lte: dayEnd };
      scheduleOccurrenceWhere.start_datetime = { gte: dayStart, lte: dayEnd };
    };

    // Optional explicit date filter: YYYY-MM-DD
    if (date) {
      applyYmdOccurrenceFilter(String(date).trim());
    }

    // If q is a date in DD-MM-YY or DD-MM-YYYY, treat it as an occurrence date filter too.
    // Examples: 28-05-26 or 28-05-2026
    let query = queryRaw;
    const qDateMatch = /^(\d{2})-(\d{2})-(\d{2}|\d{4})$/.exec(queryRaw);
    if (qDateMatch) {
      const day = Number(qDateMatch[1]);
      const month = Number(qDateMatch[2]);
      const yearRaw = qDateMatch[3]!;
      const year = yearRaw.length === 2 ? 2000 + Number(yearRaw) : Number(yearRaw);
      const d = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
      if (
        Number.isNaN(d.getTime()) ||
        d.getUTCFullYear() !== year ||
        d.getUTCMonth() !== month - 1 ||
        d.getUTCDate() !== day
      ) {
        throw new Error('q date is invalid (expected DD-MM-YY or DD-MM-YYYY)');
      }
      const ymd = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      applyYmdOccurrenceFilter(ymd);
      // When q is a date, do not also apply text search terms (otherwise results likely empty).
      query = '';
    }

    const saleChannelId = req.distributor.sale_channel.id;
    const distributorId = req.distributor.id;

    const andClauses: Prisma.productWhereInput[] = [
      {
        OR: [
          {
            product_type: product_type.EVENT,
            schedules: {
              some: buildScheduleDistributorAccessWhere(saleChannelId, distributorId),
            },
          },
          {
            product_type: {
              in: [product_type.COURSE, product_type.SINGLE, product_type.CASH_CARD],
            },
            schedules: {
              some: {
                is_deleted: false,
                is_active: true,
                schedulePriceCards: {
                  some: {
                    sale_channel_id: saleChannelId,
                    is_deleted: false,
                    is_active: true,
                  },
                },
              },
            },
          },
        ],
      },
    ];

    if (query) {
      const nameMatchClauses: Prisma.productWhereInput[] = [{ name: { contains: query } }];
      if (translationLanguageId != null) {
        nameMatchClauses.push({
          productTranslations: {
            some: {
              language_id: translationLanguageId,
              name: { contains: query },
            },
          },
        });
      }
      andClauses.push({ OR: nameMatchClauses });
    }

    const where: Prisma.productWhereInput = {
      is_deleted: false,
      status: { in: SEARCHABLE_PRODUCT_STATUSES },
      product_type: {
        in: [product_type.EVENT, product_type.COURSE, product_type.SINGLE, product_type.CASH_CARD],
      },
      id: { in: allowedProductIds },
      business_unit_id: { in: allowedBusinessUnitIds },
      AND: [
        {
          OR: [
            {
              product_type: product_type.EVENT,
              eventConfigs: { some: eventConfigWhere },
            },
            {
              product_type: product_type.SINGLE,
              schedules: {
                some: {
                  ...scheduleOccurrenceWhere,
                  schedulePriceCards: {
                    some: {
                      sale_channel_id: saleChannelId,
                      is_deleted: false,
                      is_active: true,
                    },
                  },
                },
              },
            },
          ],
        },
        ...andClauses,
      ],
    };

    // const includeEventPricings = !product_type || product_type === 'EVENT';

    const select: Prisma.productSelect = {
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
          name: true,
          slug: true,
        },
      },
      category: {
        select: {
          // id: true,
          name: true,
          slug: true,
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
          screen: { select: { id: true, name: true } },
          layout: { select: { id: true, label: true } },
        },
      },
      business_unit: {
        select: {
          country: {
            select: {
              currency: { select: { name: true, code: true, symbol: true } },
            },
          },
        },
      },
      eventPricings: {
        where: {
          is_deleted: false,
          is_active: true,
          ...eventPricingWithoutVoucherWhere,
          eventPricingSchedules: {
            some: {
              is_deleted: false,
              is_active: true,
              schedule: buildScheduleDistributorAccessWhere(saleChannelId, distributorId),
            },
          },
        },
        select: { price: true },
        orderBy: { price: 'asc' },
      },
      schedules: {
        where: {
          ...scheduleOccurrenceWhere,
          schedulePriceCards: {
            some: {
              sale_channel_id: saleChannelId,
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
              sale_channel_id: saleChannelId,
              is_deleted: false,
              is_active: true,
            },
            select: {
              price_card: {
                select: {
                  priceCardClasses: {
                    select: {
                      priceCardTicketTypes: {
                        select: { price: true },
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
    };

    if (translationLanguageId != null) {
      select.productTranslations = {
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

    const [total, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        select,
        orderBy: [{ id: 'desc' }],
        skip,
        take: limitNum,
      }),
    ]);

    const now = new Date();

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

    const data = rows
      .filter(p => validateSaleChannel(p))
      .filter(p => p.product_type !== 'EVENT' || !isZeroPricedEvent((p as any).eventPricings))
      .map((p: any) => {
        let minPrice: number | null = null;
        let startDate: string | null = null;
        let endDate: string | null = null;
        let seasonLabel: string | null = null;
        let isScheduleUpcoming: boolean = false;

        switch (p.product_type) {
          case 'EVENT': {
            const eventPrices = (p.eventPricings ?? []).map((ep: { price?: unknown }) =>
              Number(ep.price),
            );
            minPrice = resolveMinPrice(eventPrices);

            const eventDates = (p.eventConfigs || [])
              .map((ec: any) => ec?.start_datetime)
              .filter((d: any) => d != null)
              .map((d: any) => new Date(d))
              .filter((d: Date) => !Number.isNaN(d.getTime()));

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

            isScheduleUpcoming = eventDates.some((d: Date) => d > now);
            break;
          }
          default: {
            const schedulePrices: number[] = [];
            for (const sched of p.schedules ?? []) {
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

            const schedules = p.schedules || [];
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

        const tr = translationLanguageId != null ? p.productTranslations?.[0] : null;
        const nameEn = p.name;
        const descEn = p.description;
        const shortEn = p.short_description;
        const thumbEn = p.event_thumbnail_url;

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
          id: p.id,
          name,
          slug: p.slug,
          product_type: p.product_type,
          description,
          short_description,
          status: p.status,
          category: p.category,
          min_price: minPrice,
          currency: p.business_unit?.country?.currency ?? null,
          start_date: startDate,
          end_date: endDate,
          has_upcoming_schedule: isScheduleUpcoming,
          images:
            (p.images || []).map((image: any) => ({
              imageUrl: image.imageUrl,
              name: image.image_set?.name ?? null,
              height: image.image_set?.height ?? null,
              width: image.image_set?.width ?? null,
            })) ?? [],
          thumbnail_url,
          screen: p.screen ?? null,
          season_label: seasonLabel,
        };
      });

    const result = {
      data,
      total,
      page: pageNum,
      limit: limitNum,
      total_pages: Math.ceil(total / limitNum),
    };

    logSearchFetched(ctx, data.length);
    return result;
    } catch (error) {
      logSearchFailed(ctx, error);
      throw error;
    }
  }
}
