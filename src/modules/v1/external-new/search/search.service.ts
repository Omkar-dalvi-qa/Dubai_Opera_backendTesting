import { ExternalRequest } from '@/middleware/externalAuth';
import { productTypeMap, resolveTranslationLanguageId } from '../utils/common';
import { prisma } from '@/config/prisma';
import { Prisma } from '@prisma/client';

export class SearchService {
  async search(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { search, date, page, limit, locale, product_type } = req.query as {
      search?: string;
      date?: string;
      page?: string;
      limit?: string;
      locale?: string;
      product_type?: 'EVENT' | 'COURSE' | 'PRODUCT' | 'CASH_CARD';
    };

    console.log('req.query===>', req.query);

    const productTypeFilter = product_type ? productTypeMap[product_type] : undefined;

    const queryRaw = String(search ?? '').trim();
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
      return { data: [], total: 0, page: pageNum, limit: limitNum, total_pages: 0 };
    }

    const eventConfigWhere: Prisma.event_configWhereInput = {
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

    const where: Prisma.productWhereInput = {
      is_deleted: false,
      status: 'PUBLISHED',
      ...(productTypeFilter && { product_type: { in: productTypeFilter } }),
      id: { in: allowedProductIds },
      business_unit_id: { in: allowedBusinessUnitIds },
      eventConfigs: { some: eventConfigWhere },
      // schedules: {
      //   some: {
      //     schedulePriceCards: {
      //       some: {
      //         sale_channel_id: req.distributor.sale_channel.id,
      //         is_deleted: false,
      //         is_active: true,
      //       },
      //     },
      //   },
      // },
    };

    if (query) {
      where.OR = [
        { name: { contains: query, mode: 'insensitive' } },
        { short_description: { contains: query, mode: 'insensitive' } },
        { event_seo_title: { contains: query, mode: 'insensitive' } },
        { event_seo_description: { contains: query, mode: 'insensitive' } },
        // Exact keyword match inside the keywords array (most reliable without raw SQL).
        { event_seo_keywords: { has: query } },
        {
          eventCastAndCrews: {
            some: {
              is_deleted: false,
              cast_and_crew: {
                is_deleted: false,
                name: { contains: query, mode: 'insensitive' },
              },
            },
          },
        },
      ];
    }

    const includeEventPricings = !product_type || product_type === 'EVENT';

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
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      base_price_card: {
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
              currency: { select: { id: true, name: true, code: true, symbol: true } },
            },
          },
        },
      },
      ...(includeEventPricings && {
        eventPricings: {
          select: { price: true },
          orderBy: { price: 'asc' },
          take: 1,
        },
      }),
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

    const data = rows.map((p: any) => {
      const eventDates = (p.eventConfigs || [])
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
          (p.eventConfigs || [])
            .map((ec: any) => ec?.screen)
            .filter((s: any) => s?.id != null)
            .map((s: any) => [s.id, s.name ?? null]),
        ).values(),
      );

      let minPrice: number | null = null;
      switch (p.product_type) {
        case 'EVENT': {
          minPrice = p.eventPricings?.[0]?.price ?? null;
          break;
        }
        default: {
          const ticketPrices =
            p.base_price_card?.priceCardClasses?.flatMap((pc: any) =>
              (pc?.priceCardTicketTypes ?? []).map((ptt: any) => ptt?.price),
            ) ?? [];
          const numericPrices = ticketPrices
            .map((v: unknown) => Number(v))
            .filter((n: number) => !Number.isNaN(n));
          minPrice = numericPrices.length > 0 ? Math.min(...numericPrices) : null;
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
        screens,
        season_label: seasonLabel,
      };
    });

    return {
      data,
      total,
      page: pageNum,
      limit: limitNum,
      total_pages: Math.ceil(total / limitNum),
    };
  }
}
