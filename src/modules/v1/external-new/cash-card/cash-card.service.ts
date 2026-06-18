import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { ExternalRequest } from '@/middleware/externalAuth';
import { Prisma, product_status } from '@prisma/client';

type CashCardLogContext = {
  operation: string;
  distributorId?: number;
  reservationId?: string;
};

function logCashCardSuccess(ctx: CashCardLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'external_cash_card_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'External cash card fetched',
  );
}

function logCashCardFailed(ctx: CashCardLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_cash_card_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
      err: error,
    },
    'External cash card failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'cash-card.service',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
  });
}

export class CashCardService {
  async getAllCashCards(req: ExternalRequest): Promise<any[]> {
    const ctx: CashCardLogContext = {
      operation: 'getAllCashCards',
      distributorId: req.distributor?.id,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    // const { settings } = req.distributor;

    const allowedBusinessUnitIds = [
      ...new Set(req.distributor.business_unit_ids.map(Number)),
    ].filter(id => Number.isFinite(id) && id > 0);
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))].filter(
      id => Number.isFinite(id) && id > 0,
    );

    const filterProductId = Number((req.query as { product_id?: number | string })?.product_id);
    const hasProductIdFilter =
      Number.isInteger(filterProductId) && filterProductId > 0 && !Number.isNaN(filterProductId);

    if (
      !allowedBusinessUnitIds.length ||
      !allowedProductIds.length
    ) {
      logCashCardSuccess(ctx, 0);
      return [];
    }

    if (hasProductIdFilter && !allowedProductIds.includes(filterProductId)) {
      logCashCardSuccess(ctx, 0);
      return [];
    }

    const where: Prisma.productWhereInput = {
      is_deleted: false,
      status: product_status.PUBLISHED,
      product_type: 'CASH_CARD',
      business_unit_id: { in: allowedBusinessUnitIds },
      ...(hasProductIdFilter ? { id: filterProductId } : { id: { in: allowedProductIds } }),
      OR: [
        { cashCardConfig: { is: null } },
        {
          cashCardConfig: {
            is: {
              is_active: true,
              is_deleted: false,
            },
          },
        },
      ],
    };

    const products = await prisma.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        sku: true,
        product_type: true,
        status: true,
        description: true,
        short_description: true,
        base_price_card_id: true,
        business_unit_id: true,
        schedules: {
          where: {
            is_active: true,
            is_deleted: false,
            business_unit_id: { in: allowedBusinessUnitIds },
            schedulePriceCards: {
              some: {
                sale_channel_id: req.distributor.sale_channel?.id ?? null,
                is_deleted: false,
                is_active: true,
              },
            },
          },
          select: {
            id: true,
          },
          orderBy: {
            id: 'asc',
          },
          take: 1,
        },
        base_price_card: {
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
                  orderBy: {
                    ticket_type_id: 'asc',
                  },
                },
              },
              orderBy: {
                ticket_class_id: 'asc',
              },
            },
          },
        },
        cashCardConfig: {
          select: {
            validity_days: true,
            terms_and_conditions: true,
          },
        },
        created_at: true,
        updated_at: true,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    const basePriceCardIds = products
      .map(p => p.base_price_card_id)
      .filter((id): id is number => typeof id === 'number' && id > 0);

    // const minPriceByCardId = await this.getMinPriceByPriceCardIds(
    //   products
    //     .map(p => p.base_price_card_id)
    //     .filter((id): id is number => typeof id === 'number' && id > 0),
    // );
    let minPriceByCardId = new Map<number, number>();
    const priceCards = await prisma.price_card.findMany({
      where: { id: { in: basePriceCardIds }, is_deleted: false },
      select: {
        id: true,
        priceCardClasses: {
          select: {
            priceCardTicketTypes: {
              select: { price: true },
            },
          },
        },
      },
    });

    for (const pc of priceCards) {
      let min: number | null = null;
      for (const cls of pc.priceCardClasses) {
        for (const tt of cls.priceCardTicketTypes) {
          const p = Number(tt.price);
          if (Number.isNaN(p)) continue;
          if (min === null || p < min) min = p;
        }
      }
      if (min !== null) minPriceByCardId.set(pc.id, min);
    }

    const result = products.map(product => {
      const { cashCardConfig, base_price_card, schedules, ...productData } = product;
      return {
        ...productData,
        schedule_id: schedules?.[0]?.id ?? null,
        validity: cashCardConfig?.validity_days ?? null,
        tnc: cashCardConfig?.terms_and_conditions ?? null,
        tickets:
          base_price_card?.priceCardClasses?.map(pc => ({
            class_id: pc.ticket_class_id,
            class_name: pc.ticket_class?.name ?? null,
            types:
              pc.priceCardTicketTypes?.map(ptt => ({
                type_id: ptt.ticket_type_id,
                type_name: ptt.ticket_type?.name ?? null,
                price: Number(ptt.price),
              })) ?? [],
          })) ?? [],
        price:
          typeof product.base_price_card_id === 'number'
            ? (minPriceByCardId.get(product.base_price_card_id) ?? 0)
            : 0,
      };
    });

    logCashCardSuccess(ctx, result.length);
    return result;
    } catch (error) {
      logCashCardFailed(ctx, error);
      throw error;
    }
  }
}
