import type { ExternalRequest } from '@/middleware/externalAuth';
import type { GetProductsQuery } from './product.types';
import { resolveTranslationLanguageId } from '../utils/common';
import moment from 'moment';
import { prisma } from '@/config/prisma';
import { Prisma } from '@prisma/client';
export class ProductService {
  async getHealth() {
    return {
      module: 'products',
      status: 'ok',
    };
  }

  async getAllProducts(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const {
      page = 1,
      limit = 10,
      product_ids,
      category_ids,
      screen_ids,
      start_date,
      end_date,
      product_type,
      locale,
    } = req.query as unknown as GetProductsQuery;

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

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

    const categoryIds = category_ids
      ? category_ids
          .split(',')
          .map(id => Number(id))
          .filter(id => Number.isFinite(id) && id > 0)
      : [];
    const screenIds = screen_ids
      ? screen_ids
          .split(',')
          .map(id => Number(id))
          .filter(id => Number.isFinite(id) && id > 0)
      : [];
    const productIds = product_ids
      ? product_ids
          .split(',')
          .map(id => Number(id))
          .filter(id => Number.isFinite(id) && id > 0 && allowedProductIds.includes(id))
      : [];

    let startDate = start_date ? moment(start_date).startOf('day').toDate() : null;
    let endDate = end_date ? moment(end_date).endOf('day').toDate() : null;
    const now = moment().toDate();

    const productWhere: Prisma.productWhereInput = {
      is_deleted: false,
      status: 'PUBLISHED',
      product_type: product_type,
      ...(productIds.length > 0 && { id: { in: productIds } }),
      ...(categoryIds.length > 0 && { category_id: { in: categoryIds } }),
      ...(allowedBusinessUnitIds.length > 0 && {
        business_unit_id: { in: allowedBusinessUnitIds },
      }),
      ...(screenIds.length > 0 && {
        eventConfigs: {
          some: {
            screen_id: { in: screenIds },
          },
        },
      }),
      ...(startDate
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
              },
            },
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
            where: {
              is_deleted: false,
              is_active: true,
              ...(screenIds.length > 0 && {
                screen_id: { in: screenIds },
              }),
              ...(startDate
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
          ...(product_type === 'EVENT' && {
            eventPricings: {
              select: {
                price: true,
              },
              orderBy: {
                price: 'asc',
              },
              take: 1,
            },
          }),
          category: {
            select: {
              id: true,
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
                      id: true,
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

    const transformedRows = rows.map((row: any) => {
      const eventDates = (row.eventConfigs || [])
        .map((ec: any) => ec?.start_datetime)
        .filter((d: any) => d != null)
        .map((d: any) => new Date(d))
        .filter((d: Date) => !Number.isNaN(d.getTime()));
      const isScheduleUpcoming = eventDates.some((d: Date) => d > now);

      const startDate =
        eventDates.length > 0
          ? new Date(Math.min(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      const endDate =
        eventDates.length > 0
          ? new Date(Math.max(...eventDates.map((d: Date) => d.getTime()))).toISOString()
          : null;
      const seasonLabel =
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

      const screens = Array.from(
        new Map(
          (row.eventConfigs || [])
            .map((ec: any) => ec?.screen)
            .filter((s: any) => s?.id != null)
            .map((s: any) => [s.id, s.name ?? null]),
        ).values(),
      );

      let minPrice = null;
      switch (row.product_type) {
        case 'EVENT': {
          minPrice = row.eventPricings?.[0]?.price ?? null;
          break;
        }
        default: {
          const ticketPrices =
            row.base_price_card?.priceCardClasses?.flatMap((pc: any) =>
              (pc?.priceCardTicketTypes ?? []).map((ptt: any) => ptt?.price),
            ) ?? [];
          const numericPrices = ticketPrices
            .map((p: unknown) => Number(p))
            .filter((n: number) => !Number.isNaN(n));
          minPrice = numericPrices.length > 0 ? Math.min(...numericPrices) : null;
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
        price: minPrice,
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
        screens: screens,
        season_label: seasonLabel,
      };
    });

    return {
      data: transformedRows,
      total,
      page: pageNum,
      limit: limitNum,
      total_pages: Math.ceil(total / limitNum),
    };
  }

  async getProductBySlug(slug: string) {
    return {
      slug,
    };
  }
}
