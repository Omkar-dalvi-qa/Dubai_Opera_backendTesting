import type { ExternalRequest } from '@/middleware/externalAuth';
import type { GetProductsQuery } from './product.types';
import { productTypeMap, resolveTranslationLanguageId } from '../utils/common';
import moment from 'moment';
import { prisma } from '@/config/prisma';
import { Prisma, product_status } from '@prisma/client';
import { AppError } from '@/middleware/errorHandler';
import bcrypt from 'bcryptjs';
export class ProductService {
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
      product_type: { in: productTypeMap[product_type] },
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

  async getProductBySlug(req: ExternalRequest, slug: string) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const { locale } = req.query as { locale?: string };
    const translationLanguageId = await resolveTranslationLanguageId(locale);

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const passwordFromQuery =
      typeof (req.query as { password?: string })?.password === 'string'
        ? String((req.query as { password?: string }).password).trim()
        : '';
    const hasDraftPassword = passwordFromQuery.length > 0;

    const statusFilter = [product_status.PUBLISHED, product_status.PRIVATE, product_status.DRAFT];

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
          select: {
            id: true,
            cast_and_crew_id: true,
            cast_and_crew: {
              select: {
                id: true,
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
          select: {
            id: true,
            title: true,
            description: true,
            duration: true,
            sort_order: true,
          },
        },
        eventGalleries: {
          select: {
            id: true,
            image_url: true,
            sort_order: true,
          },
        },
        event_terms_and_conditions: true,
        is_grouping: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        business_unit: {
          select: {
            id: true,
            name: true,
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
              event_cast_and_crew_description: true,
              event_seo_title: true,
              event_seo_description: true,
              event_seo_keywords: true,
              event_seo_image_url: true,
              event_seo_image_alt_text: true,
            },
          },
        }),
        eventPricings: {
          select: {
            ticket_class: {
              select: {
                id: true,
                name: true,
              },
            },
            ticket_type: {
              select: {
                id: true,
                name: true,
              },
            },
            price: true,
          },
          orderBy: {
            price: 'asc',
          },
        },
      },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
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

    const thirdPartysalesChannel = await prisma.sale_channel.findFirst({
      where: {
        code: 'THIRD_PARTY',
        is_active: true,
        is_deleted: false,
      },
      select: {
        id: true,
      },
    });

    if (!thirdPartysalesChannel) {
      throw new AppError('Sales channel not found', 404);
    }

    const schedules = await prisma.schedule.findMany({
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
            sale_channel_id: thirdPartysalesChannel.id,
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

    // const finalSchedules = [];
    // let minPrice: number | null = null;
    // let maxPrice: number | null = null;
    // let minDuration: number | null = null;
    // let maxDuration: number | null = null;

    // switch (product.product_type) {
    //   case 'EVENT': {
    //     const eventSchedules = (schedules || [])
    //       .filter(schedule => {
    //         const scheduleDate = schedule?.start_datetime
    //           ? new Date(schedule.start_datetime)
    //           : null;
    //         if (!scheduleDate || Number.isNaN(scheduleDate.getTime())) return false;

    //         const startDateTime = new Date(scheduleDate);
    //         if (scheduleDate && !Number.isNaN(scheduleDate.getTime())) {
    //           startDateTime.setUTCHours(
    //             scheduleDate.getUTCHours(),
    //             scheduleDate.getUTCMinutes(),
    //             0,
    //             0,
    //           );
    //         } else {
    //           startDateTime.setUTCHours(23, 59, 59, 999);
    //         }

    //         return startDateTime >= new Date();
    //       })
    //       .map(schedule => {
    //         const startTime = schedule.start_datetime;
    //         const endTime = schedule.end_datetime;
    //         const ec0 = schedule.eventConfigs?.[0];

    //         let duration: number | null = null;

    //         if (startTime && endTime) {
    //           duration = moment(endTime).diff(moment(startTime), 'minutes');

    //           if (minDuration === null || duration < minDuration) {
    //             minDuration = duration;
    //           }

    //           if (maxDuration === null || duration > maxDuration) {
    //             maxDuration = duration;
    //           }
    //         }

    //         return {
    //           event_config_id: ec0?.id || null,
    //           schedule_id: schedule.id,
    //           date: schedule.start_datetime
    //             ? moment(schedule.start_datetime).format('YYYY-MM-DD')
    //             : '',
    //           time_slot: {
    //             // product_time_slot_id: schedule.product_time_slot?.id || null,
    //             time_slot_id: schedule.product_time_slot?.time_slot_range?.id || null,
    //             start_time: startTime ? moment(startTime).format('HH:mm') : null,
    //             end_time: endTime ? moment(endTime).format('HH:mm') : null,
    //           },
    //           screen: ec0?.screen || null,
    //           is_seat_booking_enabled: ec0?.is_seat_booking_enabled ?? false,
    //           registration_start_date: ec0?.registration_start_date ?? null,
    //           registration_end_date: ec0?.registration_end_date ?? null,
    //           chart_id: ec0?.layout?.chart_id ?? null,
    //           tickets:
    //             product.eventPricings.map(pricing => {
    //               const price = Number(pricing.price ?? 0);
    //               // min/max price
    //               if (minPrice === null || price < minPrice) {
    //                 minPrice = price;
    //               }

    //               if (maxPrice === null || price > maxPrice) {
    //                 maxPrice = price;
    //               }
    //               return {
    //                 class_id: pricing.ticket_class?.id,
    //                 class_name: pricing.ticket_class?.name,
    //                 types: pricing.ticket_type
    //                   ? [
    //                       {
    //                         type_id: pricing.ticket_type.id,
    //                         type_name: pricing.ticket_type.name,
    //                         price: pricing.price,
    //                       },
    //                     ]
    //                   : [],
    //               };
    //             }) ?? [],
    //         };
    //       })
    //       .sort((a: any, b: any) => a.date.localeCompare(b.date));

    //     finalSchedules.push(...eventSchedules);

    //     break;
    //   }
    //   default: {
    //     const productSchedules =
    //       schedules?.map(schedule => {
    //         const startTime = schedule.product_time_slot?.time_slot_range?.start_time;
    //         const endTime = schedule.product_time_slot?.time_slot_range?.end_time;

    //         let duration: number | null = null;

    //         if (startTime && endTime) {
    //           duration = moment(endTime).diff(moment(startTime), 'minutes');

    //           if (minDuration === null || duration < minDuration) {
    //             minDuration = duration;
    //           }

    //           if (maxDuration === null || duration > maxDuration) {
    //             maxDuration = duration;
    //           }
    //         }

    //         return {
    //           schedule_id: schedule.id,
    //           date: moment(schedule.start_datetime).format('YYYY-MM-DD'),
    //           time_slot: {
    //             time_slot_id: schedule.product_time_slot?.time_slot_range?.id,
    //             start_time: startTime ? moment(startTime).format('HH:mm') : null,
    //             end_time: endTime ? moment(endTime).format('HH:mm') : null,
    //           },
    //           tickets: schedule.schedulePriceCards?.map(pc => {
    //             const ticketClasses = pc.price_card.priceCardClasses;
    //             const ticketClassesData = ticketClasses.map(tc => {
    //               return {
    //                 class_id: tc.ticket_class.id,
    //                 class_name: tc.ticket_class.name,
    //                 types: tc.priceCardTicketTypes.map(ptt => {
    //                   const price = Number(ptt.price ?? 0);

    //                   // min/max price
    //                   if (minPrice === null || price < minPrice) {
    //                     minPrice = price;
    //                   }

    //                   if (maxPrice === null || price > maxPrice) {
    //                     maxPrice = price;
    //                   }

    //                   return {
    //                     type_id: ptt.ticket_type.id,
    //                     type_name: ptt.ticket_type.name,
    //                     price: Number(ptt.price ?? 0),
    //                   };
    //                 }),
    //               };
    //             });
    //             return ticketClassesData;
    //           }),
    //         };
    //       }) ?? [];
    //     finalSchedules.push(...productSchedules);

    //     break;
    //   }
    // }

    const finalSchedules = [];

    let minPrice: number | null = null;
    let maxPrice: number | null = null;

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

            return {
              event_config_id: ec0?.id || null,
              schedule_id: schedule.id,
              date: startTime ? moment(startTime).format('YYYY-MM-DD') : '',
              time_slot: {
                time_slot_id: schedule.product_time_slot?.time_slot_range?.id || null,
                start_time: startTime ? moment(startTime).format('HH:mm') : null,
                end_time: endTime ? moment(endTime).format('HH:mm') : null,
              },
              screen: ec0?.screen || null,
              is_seat_booking_enabled: ec0?.is_seat_booking_enabled ?? false,
              registration_start_date: ec0?.registration_start_date ?? null,
              registration_end_date: ec0?.registration_end_date ?? null,
              chart_id: ec0?.layout?.chart_id ?? null,
              tickets:
                product.eventPricings?.map(pricing => {
                  const price = Number(pricing.price ?? 0);

                  updatePriceRange(price);

                  return {
                    class_id: pricing.ticket_class?.id,
                    class_name: pricing.ticket_class?.name,
                    types: pricing.ticket_type
                      ? [
                          {
                            type_id: pricing.ticket_type.id,
                            type_name: pricing.ticket_type.name,
                            price,
                          },
                        ]
                      : [],
                  };
                }) ?? [],
            };
          })

          .sort((a, b) => a.date.localeCompare(b.date));

        finalSchedules.push(...eventSchedules);

        break;
      }

      default: {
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

    const tr = translationLanguageId != null ? product.productTranslations?.[0] : null;
    const pickStr = (localized: string | null | undefined, en: string | null | undefined) =>
      localized != null && String(localized).trim() !== '' ? localized : (en ?? null);
    const pickKeywords = (
      localized: string[] | null | undefined,
      en: string[] | null | undefined,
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
      business_unit: product.business_unit,
      currency: product.business_unit?.country?.currency ?? null,
      timeline: {
        heading: timelineHeading,
        late_comer_policy: timelineSubheading,
        timeline_data: product.eventTimelines
          .map((timeline: any) => ({
            id: timeline.id,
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
            id: cc.id,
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
            id: gallery.id,
            image_url: gallery.image_url,
            sort_order: gallery.sort_order,
          }))
          .sort((a: any, b: any) => a.sort_order - b.sort_order),
      },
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
      schedules: finalSchedules,
      min_price: minPrice,
      images:
        product.images.map((image: any) => ({
          imageUrl: image.imageUrl,
          name: image.image_set.name,
          height: image.image_set.height,
          width: image.image_set.width,
        })) ?? [],
    };

    return transformedProduct;
  }
}
