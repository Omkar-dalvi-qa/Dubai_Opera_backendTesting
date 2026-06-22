import { prisma } from '@/config/prisma';
// import { VoucherPromotionService } from '../voucherPromotion/voucher-promotion.service';
import { detService, DetApiError } from '@/utils/det.service';
// import { CreateVoucherPromotionPayloadForDet } from '../voucherPromotion/voucher-promotion.types';
import {
  DetPerformanceSyncResponse,
  ProductDetPriceMapperResponse,
  VoucherEventProductIdsResponse,
} from './products.types';
import { Prisma, product_type } from '@prisma/client';


type DetPriceMapperRow = ProductDetPriceMapperResponse['class_list'][number]['data'][number];
type DetPriceMapperClassGroup = ProductDetPriceMapperResponse['class_list'][number] & {
  det_ticket_class_id?: number | null;
};

function mergeUniqueNumbers(left: number[], right: number[]): number[] {
  return Array.from(new Set([...left, ...right]));
}

function mergeChannelDistributors(
  left: Record<string, number[]>,
  right: Record<string, number[]>,
): Record<string, number[]> {
  const merged: Record<string, number[]> = { ...left };
  for (const [channelId, distributorIds] of Object.entries(right)) {
    merged[channelId] = mergeUniqueNumbers(merged[channelId] ?? [], distributorIds);
  }
  return merged;
}

function mergeDetPriceMapperRow(
  keep: DetPriceMapperRow,
  incoming: DetPriceMapperRow,
): DetPriceMapperRow {
  const preferIncoming =
    (incoming.det_pricing === true && keep.det_pricing !== true) ||
    (incoming.det_pricing === keep.det_pricing &&
      (incoming.schedules?.length ?? 0) + (incoming.channels?.length ?? 0) >
      (keep.schedules?.length ?? 0) + (keep.channels?.length ?? 0));
  const base = preferIncoming ? { ...incoming } : { ...keep };
  const other = preferIncoming ? keep : incoming;
  return {
    ...base,
    schedules: mergeUniqueNumbers(base.schedules ?? [], other.schedules ?? []),
    channels: mergeUniqueNumbers(base.channels ?? [], other.channels ?? []),
    vouchers: mergeUniqueNumbers(base.vouchers ?? [], other.vouchers ?? []),
    channel_distributors: mergeChannelDistributors(
      base.channel_distributors ?? {},
      other.channel_distributors ?? {},
    ),
    is_active: base.is_active ?? other.is_active ?? true,
    pricing_tag: base.pricing_tag ?? other.pricing_tag ?? 'REGULAR',
    display_det_section_code:
      base.display_det_section_code?.trim() ||
      other.display_det_section_code?.trim() ||
      null,
  };
}

function dedupeDetPriceMapperRows(rows: DetPriceMapperRow[]): DetPriceMapperRow[] {
  const byPair = new Map<string, DetPriceMapperRow>();
  for (const row of rows) {
    const pairKey = `${row.name}::${row.code}`;
    const existing = byPair.get(pairKey);
    byPair.set(pairKey, existing ? mergeDetPriceMapperRow(existing, row) : { ...row });
  }
  return Array.from(byPair.values());
}

function mergeDetPriceMapperClassList(
  classList: DetPriceMapperClassGroup[],
): DetPriceMapperClassGroup[] {
  const mergedByClass = new Map<string, DetPriceMapperClassGroup>();

  for (const group of classList) {
    const classId = group.ticket_class_id ?? 0;
    const className = group.ticket_class_name?.trim() || '';
    const mergeKey = `${classId}::${className.toLowerCase()}`;
    const existing = mergedByClass.get(mergeKey);

    if (!existing) {
      mergedByClass.set(mergeKey, {
        ...group,
        data: dedupeDetPriceMapperRows(group.data),
      });
      continue;
    }

    const combinedRows = dedupeDetPriceMapperRows([...existing.data, ...group.data]);
    const existingHasDet = existing.data.some(row => row.det_pricing === true);
    const groupHasDet = group.data.some(row => row.det_pricing === true);

    // console.log(existing, "existing")

    mergedByClass.set(mergeKey, {
      ...existing,
      ticket_class_id: classId || existing.ticket_class_id,
      ticket_class_name: className || existing.ticket_class_name,
      class_label: className || existing.ticket_class_name,
      det_ticket_class_id:
        groupHasDet && !existingHasDet
          ? (group.det_ticket_class_id ?? existing.det_ticket_class_id)
          : (existing.det_ticket_class_id ?? group.det_ticket_class_id),
      data: combinedRows,
    });
  }

  return Array.from(mergedByClass.values());
}

export class ProductService {
  /**
   * EVENT product ids this voucher is linked to (event_pricing_vouchers + applicability scopes).
   */
  async getVoucherLinkedEventProductIds(voucherId: number): Promise<number[]> {
    if (!Number.isFinite(voucherId) || voucherId <= 0) {
      return [];
    }

    const ids = new Set<number>();

    const pricingLinks = await prisma.event_pricing_vouchers.findMany({
      where: {
        voucher_id: voucherId,
        is_deleted: false,
      },
      select: {
        event_pricing: {
          select: {
            product_id: true,
            is_deleted: true,
            product: {
              select: {
                product_type: true,
                is_deleted: true,
              },
            },
          },
        },
      },
    });

    for (const link of pricingLinks) {
      const pricing = link.event_pricing;
      if (!pricing || pricing.is_deleted) continue;
      const product = pricing.product;
      if (!product || product.is_deleted) continue;
      if (product.product_type !== product_type.EVENT) continue;
      if (Number.isFinite(pricing.product_id) && pricing.product_id > 0) {
        ids.add(pricing.product_id);
      }
    }

    const scopeLinks = await prisma.voucher_applicability_scope.findMany({
      where: {
        voucher_id: voucherId,
        product_id: { not: null },
      },
      select: {
        product_id: true,
        product: {
          select: {
            product_type: true,
            is_deleted: true,
          },
        },
      },
    });

    for (const scope of scopeLinks) {
      const productId = scope.product_id;
      const product = scope.product;
      if (productId == null || productId <= 0) continue;
      if (!product || product.is_deleted) continue;
      if (product.product_type !== product_type.EVENT) continue;
      ids.add(productId);
    }

    return Array.from(ids).sort((a, b) => a - b);
  }

  async getVoucherLinkedEventProductsResponse(
    voucherId: number,
  ): Promise<VoucherEventProductIdsResponse> {
    const voucher_event_product_ids = await this.getVoucherLinkedEventProductIds(voucherId);
    return {
      voucher_id: voucherId,
      voucher_event_product_ids,
      product_ids: voucher_event_product_ids,
    };
  }

  async getProductDetPriceMapperByProductId(
    productId: number,
    options?: { voucherId?: number },
  ): Promise<ProductDetPriceMapperResponse> {
    const allDetEventPerformances = await prisma.det_event.findMany({
      where: {
        product_id: productId,
        is_deleted: false,
      },

      include: {
        detEventPerformances: {
          orderBy: {
            created_at: 'desc',
          },
          take: 1,
          select: {
            performance_json: true,
          },
        },
      },
    });

    const combinedPerformanceJson = allDetEventPerformances.reduce<Record<string, unknown>>(
      (acc, eventRow) => {
        const performanceJson = eventRow.detEventPerformances[0]?.performance_json;
        // console.log(performanceJson, "performanceJson")
        if (
          performanceJson &&
          typeof performanceJson === 'object' &&
          !Array.isArray(performanceJson)
        ) {
          return {
            ...acc,
            ...(performanceJson as Record<string, unknown>),
          };
        }
        return acc;
      },
      {},
    );

    const pricingPairKey = (
      categoryKey: string | number | null | undefined,
      ticketClassId: number,
      code: string,
    ): string => {
      const cat =
        categoryKey != null && String(categoryKey).trim() !== ''
          ? String(categoryKey).trim()
          : String(ticketClassId);
      return `${cat}::${code}`;
    };

    // console.log(combinedPerformanceJson, "combinedPerformanceJson")

    const allTaggedRows = Object.values(combinedPerformanceJson).flatMap(value =>
      Array.isArray(value) ? value : [],
    );

    // console.log(allTaggedRows, "allTaggedRows")

    const detPairKeys = new Set<string>();
    const sectionMap = new Map<
      number,
      {
        det_ticket_class_id: number | null;
        ticket_class_id: number;
        ticket_class_name: string;
        data: {
          name: string;
          display_det_section_code?: string | null;
          price: number;
          code: string;
          date: string;
          is_active?: boolean;
          price_card_id: number | null;
          price_card_class_id: number | null;
          schedules: number[];
          channels: number[];
          vouchers: number[];
          channel_distributors?: Record<string, number[]>;
          det_pricing?: boolean;
          pricing_tag?: 'REGULAR' | 'DISCOUNTED' | 'COMPLIMENTRY';
        }[];
      }
    >();

    for (const row of allTaggedRows) {
      if (!row || typeof row !== 'object') continue;
      const section = (row as Record<string, unknown>)['category'];
      if (!section || typeof section !== 'object') continue;

      // console.log("row", row)
      const sectionRecord = section as Record<string, unknown>;
      const sectionIdRaw = sectionRecord['id'];
      const sectionNameRaw = sectionRecord['name'];
      const sectionCategoryIdRaw = sectionRecord['categoryId'];


      const sectionId =
        typeof sectionIdRaw === 'number'
          ? sectionIdRaw
          : typeof sectionIdRaw === 'string'
            ? Number(sectionIdRaw)
            : NaN;
      if (!Number.isFinite(sectionId)) continue;

      // console.log("sectionId", row)

      const ticketClassId =
        typeof sectionCategoryIdRaw === 'number'
          ? sectionCategoryIdRaw
          : typeof sectionCategoryIdRaw === 'string' && sectionCategoryIdRaw.trim() !== ''
            ? Number(sectionCategoryIdRaw)
            : sectionId;
      if (!Number.isFinite(ticketClassId)) continue;

      // console.log("sectionNameRaw", sectionNameRaw, sectionRecord)
      const ticketClassName =
        typeof sectionNameRaw === 'string' && sectionNameRaw.trim() !== ''
          ? sectionNameRaw
          : `Class #${ticketClassId}`;

      const rowRecord = row as Record<string, unknown>;
      // console.log("rowRecord", rowRecord)
      const priceType = rowRecord['priceType'] as any;
      const newName = String(
        (priceType && typeof priceType === 'object' ? priceType.name : priceType) || '',
      );
      // const sectionCodeRaw = sectionRecord['code'];
      const priceRaw = rowRecord['price'];
      const typeCodeRaw = rowRecord['typeCode'];
      const price =
        typeof priceRaw === 'number'
          ? priceRaw
          : typeof priceRaw === 'string' && priceRaw.trim() !== ''
            ? Number(priceRaw)
            : 0;
      const typeCode = typeof typeCodeRaw === 'string' ? typeCodeRaw : '';
      const detRowPairKey = pricingPairKey(ticketClassId, ticketClassId, typeCode);
      detPairKeys.add(detRowPairKey);
      const dataItem = {
        name: newName,
        display_det_section_code: null,
        price: Number.isFinite(price) ? price : 0,
        code: typeCode,
        date: '',
        is_active: true,
        price_card_id: null,
        price_card_class_id: null,
        schedules: [],
        channels: [],
        vouchers: [],
        det_pricing: true,
        pricing_tag: 'REGULAR' as const,
      };

      const existingSection = sectionMap.get(sectionId);
      if (existingSection) {
        existingSection.data.push(dataItem);
      } else {
        sectionMap.set(sectionId, {
          det_ticket_class_id: ticketClassId,
          ticket_class_id: ticketClassId,
          ticket_class_name: ticketClassName,
          data: [dataItem],
        });
      }
    }

    const existingEventPricingRows = await prisma.event_pricing.findMany({
      where: {
        product_id: productId,
        is_deleted: false,
      },
      select: {
        is_active: true,
        ticket_class_id: true,
        class_label: true,
        det_category_id: true,
        det_section: true,
        det_section_code: true,
        display_det_section_code: true,
        price: true,
        pricing_tag: true,
        ticket_class: {
          select: {
            id: true,
            name: true,
          },
        },
        eventPricingSchedules: {
          where: {
            // is_active: true,
            is_deleted: false,
          },
          select: {
            schedule_id: true,
          },
        },
        eventPricingSaleChannels: {
          where: {
            // is_active: true,
            is_deleted: false,
          },
          select: {
            sale_channel_id: true,
            distributor_ids: true,
          },
        },
        eventPricingVouchers: {
          where: {
            // is_active: true,
            is_deleted: false,
          },
          select: {
            voucher_id: true,
          },
        },
      },
    });

    const existingByPair = new Map<
      string,
      {
        schedules: number[];
        channels: number[];
        vouchers: number[];
        channel_distributors: Record<string, number[]>;
        is_active: boolean;
        pricing_tag: 'REGULAR' | 'DISCOUNTED' | 'COMPLIMENTRY';
        display_det_section_code?: string | null;
      }
    >();
    // console.log(existingEventPricingRows, "existingEventPricingRows")
    // console.log(sectionMap, "sectionMap")
    // console.log("existingEventPricingRows", existingEventPricingRows)
    const classLabelByTicketClassId = new Map<number, string>();
    for (const row of existingEventPricingRows) {
      if (
        typeof row.class_label === 'string' &&
        row.class_label.trim() !== '' &&
        !classLabelByTicketClassId.has(row.ticket_class_id)
      ) {
        classLabelByTicketClassId.set(row.ticket_class_id, row.class_label);
      }
      const code = row.det_section_code ?? '';
      if (!code) continue;
      const pairKey = pricingPairKey(row.det_category_id, row.ticket_class_id, code);
      const existing = existingByPair.get(pairKey) ?? {
        schedules: [],
        channels: [],
        vouchers: [],
        channel_distributors: {} as Record<string, number[]>,
        is_active: true,
        pricing_tag: 'REGULAR',
      };

      for (const scheduleRow of row.eventPricingSchedules) {
        if (!existing.schedules.includes(scheduleRow.schedule_id)) {
          existing.schedules.push(scheduleRow.schedule_id);
        }
      }
      for (const channelRow of row.eventPricingSaleChannels) {
        if (!existing.channels.includes(channelRow.sale_channel_id)) {
          existing.channels.push(channelRow.sale_channel_id);
        }
        const distributorIds = Array.isArray(channelRow.distributor_ids)
          ? channelRow.distributor_ids.filter(
            (id): id is number => typeof id === 'number' && Number.isFinite(id),
          )
          : [];
        if (distributorIds.length > 0) {
          const channelKey = String(channelRow.sale_channel_id);
          const prev = existing.channel_distributors[channelKey] ?? [];
          const merged = Array.from(new Set([...prev, ...distributorIds]));
          existing.channel_distributors[channelKey] = merged;
        }
      }
      for (const voucherRow of row.eventPricingVouchers) {
        if (!existing.vouchers.includes(voucherRow.voucher_id)) {
          existing.vouchers.push(voucherRow.voucher_id);
        }
      }
      existing.is_active = row.is_active;
      existing.pricing_tag = row.pricing_tag;
      if (row.display_det_section_code?.trim()) {
        existing.display_det_section_code = row.display_det_section_code.trim();
      }
      existingByPair.set(pairKey, existing);
    }

    const addedManualKeys = new Set<string>();
    for (const row of existingEventPricingRows) {
      const code = row.det_section_code ?? '';
      if (!code) continue;
      const pairKey = pricingPairKey(row.det_category_id, row.ticket_class_id, code);
      if (detPairKeys.has(pairKey)) continue;
      const key = `${row.ticket_class_id}::${code}`;
      if (addedManualKeys.has(key)) continue;
      addedManualKeys.add(key);

      const existing = existingByPair.get(pairKey) ?? {
        schedules: [],
        channels: [],
        vouchers: [],
        channel_distributors: {} as Record<string, number[]>,
        is_active: true,
        pricing_tag: 'REGULAR' as const,
      };
      const sectionId = row.ticket_class?.id ?? row.ticket_class_id;
      const sectionName = row.ticket_class?.name ?? `Class #${sectionId}`;
      const targetSection = sectionMap.get(sectionId) ?? {
        ticket_class_id: sectionId,
        det_ticket_class_id: sectionId,
        ticket_class_name: sectionName,
        data: [],
      };

      // console.log(row, "row")

      targetSection.data.push({
        name: row.det_section ?? '',
        display_det_section_code: row.display_det_section_code?.trim() || null,
        price: Number(row.price.toString()),
        code,
        date: '',
        is_active: row.is_active,
        price_card_id: null,
        price_card_class_id: null,
        schedules: existing.schedules,
        channels: existing.channels,
        vouchers: existing.vouchers,
        channel_distributors: existing.channel_distributors,
        det_pricing: false,
        pricing_tag: row.pricing_tag,
      });
      sectionMap.set(sectionId, targetSection);
    }

    const class_list = Array.from(sectionMap.values()).map(sectionItem => ({
      ticket_class_id: sectionItem.ticket_class_id,
      det_ticket_class_id: sectionItem.det_ticket_class_id,
      ticket_class_name: sectionItem.ticket_class_name,
      class_label: classLabelByTicketClassId.get(sectionItem.ticket_class_id) ?? null,
      data: sectionItem.data.map(dataItem => {
        const pairKey = pricingPairKey(
          sectionItem.ticket_class_id,
          sectionItem.ticket_class_id,
          dataItem.code,
        );
        const existing = existingByPair.get(pairKey);
        return {
          ...dataItem,
          display_det_section_code:
            dataItem.display_det_section_code?.trim() ||
            existing?.display_det_section_code?.trim() ||
            null,
          schedules: existing?.schedules ?? [],
          channels: existing?.channels ?? [],
          vouchers: existing?.vouchers ?? [],
          channel_distributors:
            existing?.channel_distributors ?? dataItem.channel_distributors ?? {},
          is_active: existing?.is_active ?? dataItem.is_active ?? true,
          pricing_tag: existing?.pricing_tag ?? dataItem.pricing_tag ?? 'REGULAR',
        };
      }),
    }));

    // Build a mapping from ticket class names to their respective IDs.
    const classIDList: Record<string, number> = {};
    for (const item of existingEventPricingRows) {
      if (item.ticket_class && typeof item.ticket_class['name'] === 'string') {
        classIDList[item.ticket_class['name']] = item.ticket_class_id;
      }
    }

    for (const item of class_list) {
      if (item.ticket_class_name && typeof item.ticket_class_name === 'string') {
        const classId = classIDList[item.ticket_class_name];
        if (classId) {
          item.ticket_class_id = classId;
        }
      }
    }

    // console.log("class_list", class_list)

    const mergedClassList = mergeDetPriceMapperClassList(class_list);

    console.log("mergedClassList", mergedClassList)

    const cleanClassList = this.removeDuplicateCodes(mergedClassList);


    console.log(JSON.stringify(mergedClassList))


    const response: ProductDetPriceMapperResponse = {
      product_id: productId,
      class_list: cleanClassList,
      // combined_performance_json: combinedPerformanceJson,
    };

    if (options?.voucherId != null && options.voucherId > 0) {
      response.voucher_event_product_ids = await this.getVoucherLinkedEventProductIds(
        options.voucherId,
      );
    }

    return response;
  }


  removeDuplicateCodes(items: DetPriceMapperClassGroup[]): DetPriceMapperClassGroup[] {
    return items.map((ticketClass) => {
      const codeMap = new Map<string, DetPriceMapperRow[]>();

      // Group by code
      ticketClass.data.forEach((item) => {
        const existing = codeMap.get(item.code) || [];
        existing.push(item);
        codeMap.set(item.code, existing);
      });

      const filteredData: DetPriceMapperRow[] = [];

      codeMap.forEach((group) => {
        if (group.length === 1) {
          // No duplicate, keep it
          filteredData.push(group[0]!);
        } else {
          // Duplicate found, prefer det_pricing === true
          const detPricingItem = group.find(
            (item) => item.det_pricing === true
          );

          if (detPricingItem) {
            filteredData.push(detPricingItem);
          } else {
            // Fallback: keep first item if none has det_pricing=true
            filteredData.push(group[0]!);
          }
        }
      });

      return {
        ...ticketClass,
        data: filteredData,
      };
    });
  }

  async updateProductDetPriceMapperByProductId(
    productId: number,
    payload: ProductDetPriceMapperResponse,
    user: any,
  ): Promise<Record<string, never>> {
    // Mock update route: validate that path/product payload alignment is preserved.
    if (payload.product_id !== productId) {
      throw new Error('Payload product_id does not match route id');
    }

    const activePricingKeys = new Set<string>();
    const allDistributorIds = new Set<number>();

    console.log('payload===>', JSON.stringify(payload, null, 2));

    //get Type
    let ticketType = await prisma.ticket_type.findFirst({
      where: {
        name: 'Adult',
        is_deleted: false,
      },
    });
    if (!ticketType) {
      ticketType = await prisma.ticket_type.create({
        data: {
          organization_id: user.organization.id,
          name: 'Adult',
          is_deleted: false,
          is_active: true,
        },
      });
    } else {
      ticketType = await prisma.ticket_type.update({
        where: { id: ticketType.id },
        data: {
          is_active: true,
          is_deleted: false,
        },
      });
    }

    for (const item of payload.class_list) {
      const isDetPricingClass = item.data.some(row => row.det_pricing === true);
      let ticketClass = null as Awaited<ReturnType<typeof prisma.ticket_class.findFirst>>;
      if (typeof item.ticket_class_id === 'number' && item.ticket_class_id > 0) {
        ticketClass = await prisma.ticket_class.findFirst({
          where: {
            id: item.ticket_class_id,
          },
        });
      }
      if (!ticketClass) {
        ticketClass = await prisma.ticket_class.findFirst({
          where: {
            name: item.ticket_class_name,
            is_deleted: false,
          },
        });
      }
      if (!ticketClass) {
        ticketClass = await prisma.ticket_class.create({
          data: {
            organization_id: user.organization.id,
            name: item.ticket_class_name || (isDetPricingClass ? 'DET Category' : 'Manual Class'),
            is_deleted: false,
            is_active: true,
          },
        });
      } else {
        ticketClass = await prisma.ticket_class.update({
          where: { id: ticketClass.id },
          data: {
            is_active: true,
            is_deleted: false,
          },
        });
      }

      // product_id      Int
      // ticket_class_id Int
      // ticket_type_id  Int

      // det_category    String?
      // det_category_id    String?

      // det_section    String?
      // det_section_code    String?

      // price Decimal @db.Decimal(10, 2)

      // let data: any = {
      //   product_id: payload.product_id,
      //   ticket_class_id: ticketClass.id,
      //   ticket_type_id: ticketType.id,
      //   det_category: item.ticket_class_name,
      //   det_category_id: item.ticket_class_id,
      // };
      const resolvedTicketClassId =
        typeof item.ticket_class_id === 'number' && item.ticket_class_id > 0
          ? item.ticket_class_id
          : ticketClass.id;

      const classPrices = item.data
        .map(row => Number(row.price))
        .filter(price => Number.isFinite(price));
      const maxClassPrice = classPrices.length > 0 ? Math.max(...classPrices) : 0;

      const rawClassLabel =
        typeof (item as { class_label?: string | null }).class_label === 'string'
          ? (item as { class_label?: string | null }).class_label!.trim()
          : '';
      const normalizedClassLabel = rawClassLabel === '' ? null : rawClassLabel;

      for (const data of item.data) {
        console.log('data===>', JSON.stringify(data, null, 2));
        activePricingKeys.add(`${ticketClass.id}::${data.code}`);
        const numericPrice = Number(data.price);
        const normalizedPrice = Number.isFinite(numericPrice) ? numericPrice : 0;
        const pricingTag: 'REGULAR' | 'DISCOUNTED' | 'COMPLIMENTRY' =
          normalizedPrice === 0
            ? 'COMPLIMENTRY'
            : normalizedPrice >= maxClassPrice
              ? 'REGULAR'
              : 'DISCOUNTED';
        const displayDetSectionCode =
          typeof (data as { display_det_section_code?: string | null }).display_det_section_code ===
          'string'
            ? (data as { display_det_section_code?: string | null }).display_det_section_code!.trim()
            : '';
        const finalData = {
          product_id: payload.product_id,
          ticket_class_id: ticketClass.id,
          ticket_type_id: ticketType.id,
          class_label: normalizedClassLabel,
          det_category: item.ticket_class_name,
          det_category_id: resolvedTicketClassId.toString(),
          det_section: data.name,
          det_section_code: data.code,
          display_det_section_code:
            displayDetSectionCode === '' ? null : displayDetSectionCode,
          price: new Prisma.Decimal(normalizedPrice),
          is_active: (data as { is_active?: boolean }).is_active ?? true,
          pricing_tag: pricingTag,
        };

        let detPricing = await prisma.event_pricing.findFirst({
          where: {
            product_id: payload.product_id,
            // ticket_class_id: ticketClass.id,
            det_section_code: data.code,
          },
        });

        if (!detPricing) {
          detPricing = await prisma.event_pricing.create({
            data: finalData,
          });
        } else {
          detPricing = await prisma.event_pricing.update({
            where: { id: detPricing.id },
            data: finalData,
          });
        }

        await prisma.event_pricing_schedule.updateMany({
          where: {
            event_pricing_id: detPricing.id,
          },
          data: {
            is_active: false,
            is_deleted: true,
          },
        });

        if (finalData.is_active) {
          for (const schedule of data.schedules) {
            let eventPricingSchedule = await prisma.event_pricing_schedule.findFirst({
              where: {
                event_pricing_id: detPricing.id,
                schedule_id: schedule,
              },
            });
            if (!eventPricingSchedule) {
              eventPricingSchedule = await prisma.event_pricing_schedule.create({
                data: {
                  event_pricing_id: detPricing.id,
                  schedule_id: schedule,
                },
              });
            } else {
              eventPricingSchedule = await prisma.event_pricing_schedule.update({
                where: { id: eventPricingSchedule.id },
                data: {
                  is_active: true,
                  is_deleted: false,
                },
              });
            }
          }
        }

        console.log('data.channels', data.channels);

        await prisma.event_pricing_sale_channel.updateMany({
          where: {
            event_pricing_id: detPricing.id,
          },
          data: {
            is_active: false,
            is_deleted: true,
          },
        });

        if (finalData.is_active) {
          const rawChannelDistributors =
            (data as { channel_distributors?: Record<string, number[] | undefined | null> })
              .channel_distributors ?? {};
          const distributorsForChannel = (channelId: number): number[] => {
            const raw = rawChannelDistributors[String(channelId)];
            if (!Array.isArray(raw)) return [];
            const cleaned = raw.map(v => Number(v)).filter(v => Number.isFinite(v) && v > 0);
            return Array.from(new Set(cleaned));
          };
          for (const channel of data.channels) {
            const distributorIds = distributorsForChannel(channel);
            for (const d of distributorIds) allDistributorIds.add(d);
            let eventPricingSaleChannel = await prisma.event_pricing_sale_channel.findFirst({
              where: {
                event_pricing_id: detPricing.id,
                sale_channel_id: channel,
              },
            });
            if (!eventPricingSaleChannel) {
              eventPricingSaleChannel = await prisma.event_pricing_sale_channel.create({
                data: {
                  event_pricing_id: detPricing.id,
                  sale_channel_id: channel,
                  distributor_ids: distributorIds,
                },
              });
            } else {
              eventPricingSaleChannel = await prisma.event_pricing_sale_channel.update({
                where: { id: eventPricingSaleChannel.id },
                data: {
                  is_active: true,
                  is_deleted: false,
                  distributor_ids: distributorIds,
                },
              });
            }
          }
        }

        await prisma.event_pricing_vouchers.updateMany({
          where: {
            event_pricing_id: detPricing.id,
          },
          data: {
            is_active: false,
            is_deleted: true,
          },
        });

        if (finalData.is_active) {
          for (const voucher of data.vouchers) {
            let eventPricingVoucher = await prisma.event_pricing_vouchers.findFirst({
              where: {
                event_pricing_id: detPricing.id,
                voucher_id: voucher,
              },
            });
            if (!eventPricingVoucher) {
              eventPricingVoucher = await prisma.event_pricing_vouchers.create({
                data: {
                  event_pricing_id: detPricing.id,
                  voucher_id: voucher,
                },
              });
            } else {
              eventPricingVoucher = await prisma.event_pricing_vouchers.update({
                where: { id: eventPricingVoucher.id },
                data: {
                  is_active: true,
                  is_deleted: false,
                },
              });
            }
          }
        }

        // console.log(finalData);
      }
    }

    const allProductPricing = await prisma.event_pricing.findMany({
      where: {
        product_id: payload.product_id,
        is_deleted: false,
      },
      select: {
        id: true,
        ticket_class_id: true,
        det_section_code: true,
      },
    });
    for (const row of allProductPricing) {
      const code = row.det_section_code ?? '';
      const key = `${row.ticket_class_id}::${code}`;
      if (!activePricingKeys.has(key)) {
        await prisma.event_pricing.update({
          where: { id: row.id },
          data: { is_active: false },
        });
      }
    }

    // Ensure every distributor referenced via channel_distributors is linked to
    // the product (distributor_products) and the product's business unit
    // (distributor_business_unit). Both tables are pure join tables with no
    // unique constraint or is_deleted flag, so we additively upsert by hand.
    if (allDistributorIds.size > 0) {
      const productRow = await prisma.product.findFirst({
        where: { id: productId },
        select: { business_unit_id: true },
      });
      const businessUnitId = productRow?.business_unit_id ?? null;

      for (const distributorId of allDistributorIds) {
        const existingProductLink = await prisma.distributor_products.findFirst({
          where: { distributor_id: distributorId, product_id: productId },
          select: { id: true },
        });
        if (!existingProductLink) {
          await prisma.distributor_products.create({
            data: { distributor_id: distributorId, product_id: productId },
          });
        }

        if (businessUnitId != null) {
          const existingBuLink = await prisma.distributor_business_unit.findFirst({
            where: { distributor_id: distributorId, business_unit_id: businessUnitId },
            select: { id: true },
          });
          if (!existingBuLink) {
            await prisma.distributor_business_unit.create({
              data: { distributor_id: distributorId, business_unit_id: businessUnitId },
            });
          }
        }
      }
    }

    return {};
  }

  async syncDetPerformanceData(
    organization_id: number,
    scheduleId: number,
    performanceCodeInput?: string,
  ): Promise<DetPerformanceSyncResponse> {
    try {
      const schedule = await prisma.schedule.findFirst({
        where: {
          id: scheduleId,
          //organization_id,
          is_deleted: false,
          start_datetime: { gte: new Date() },
        },
        select: {
          id: true,
          // product_type: true,
          product: {
            select: {
              id: true,
              product_type: true,
              business_unit_id: true,
            },
          },
          det_performance_code: true,
          business_unit_id: true,
        },
      });

      if (!schedule) {
        throw new Error('Product was not found');
      }
      if (schedule.product.product_type !== 'EVENT') {
        throw new Error('DET sync is only supported for EVENT products');
      }
      if (!schedule.product.business_unit_id) {
        throw new Error('Product must have a business unit to sync DET pricing');
      }

      const performanceCode = (performanceCodeInput ?? schedule.det_performance_code ?? '').trim();
      if (!performanceCode) {
        throw new Error('DET performance code is required to sync');
      }

      await detService.getAccessToken(false, organization_id);
      const performanceMap = await detService.getPerformanceMap(performanceCode, organization_id);
      const map = performanceMap as Record<string, unknown>;
      const getNum = (input: unknown, fallback = 0): number => {
        if (typeof input === 'number' && Number.isFinite(input)) return input;
        if (typeof input === 'string' && input.trim() !== '') {
          const parsed = Number(input);
          if (Number.isFinite(parsed)) return parsed;
        }
        return fallback;
      };
      const getMapStr = (key: string, fallback = ''): string => {
        const value = map[key];
        return typeof value === 'string' ? value : fallback;
      };
      const getStr = (input: unknown, fallback = ''): string =>
        typeof input === 'string' ? input : fallback;

      const priceCategories = Array.isArray(map['priceCategories'])
        ? (map['priceCategories'] as Array<Record<string, unknown>>)
        : [];
      const sections = Array.isArray(map['sections'])
        ? (map['sections'] as Array<Record<string, unknown>>)
        : [];
      const priceTypes = Array.isArray(map['priceTypes'])
        ? (map['priceTypes'] as Array<Record<string, unknown>>)
        : [];
      const ticketPrices = Array.isArray(map['ticketPrices'])
        ? (map['ticketPrices'] as Array<Record<string, unknown>>)
        : [];

      const categoryById = new Map<number, Record<string, unknown>>();
      for (const category of priceCategories) {
        categoryById.set(getNum(category['id']), category);
      }

      const sectionByCategoryId = new Map<number, Record<string, unknown>>();
      for (const section of sections) {
        const categoryId = getNum(section['categoryId']);
        if (!sectionByCategoryId.has(categoryId)) {
          sectionByCategoryId.set(categoryId, section);
        }
      }

      const priceTypeById = new Map<number, Record<string, unknown>>();
      for (const priceType of priceTypes) {
        priceTypeById.set(getNum(priceType['id']), priceType);
      }

      const finalTicketPrices = ticketPrices.map(ticketPrice => {
        const categoryId = getNum(ticketPrice['categoryId']);
        const typeId = getNum(ticketPrice['typeId']);
        const price = getNum(ticketPrice['price']);

        const category = categoryById.get(categoryId);
        const section = sectionByCategoryId.get(categoryId);
        const priceType = priceTypeById.get(typeId);

        return {
          ...ticketPrice,
          categoryId,
          typeId,
          price,
          category: category
            ? {
              id: getNum(category['id']),
              code: getStr(category['code']),
              name: getStr(category['name']),
              maxQtyPerTransaction: getNum(category['maxQtyPerTransaction']),
            }
            : null,
          section: section
            ? {
              id: getNum(section['id']),
              code: getStr(section['code']),
              name: getStr(section['name']),
              categoryId: getNum(section['categoryId']),
            }
            : null,
          priceType: priceType
            ? {
              id: getNum(priceType['id']),
              code: getStr(priceType['code']),
              name: getStr(priceType['name']),
              description: getStr(priceType['description']),
            }
            : null,
        };
      });

      const regularPriceByCategoryId = new Map<number, number>();
      for (const row of finalTicketPrices) {
        const categoryId = getNum((row as Record<string, unknown>)['categoryId']);
        const price = getNum((row as Record<string, unknown>)['price']);
        const existingMax = regularPriceByCategoryId.get(categoryId);
        if (existingMax == null || price > existingMax) {
          regularPriceByCategoryId.set(categoryId, price);
        }
      }

      const taggedFinalTicketPrices = finalTicketPrices.map(row => {
        // console.log("row", row)
        const categoryId = getNum((row as Record<string, unknown>)['categoryId']);
        const price = getNum((row as Record<string, unknown>)['price']);
        const regularPrice = regularPriceByCategoryId.get(categoryId) ?? 0;

        let tag = 'Regular';
        if (price === 0) {
          tag = 'Comp';
        } else if (regularPrice > 0 && price < regularPrice) {
          const discountPct = ((regularPrice - price) / regularPrice) * 100;
          const roundedDiscountPct = Math.round(discountPct * 100) / 100;
          tag = roundedDiscountPct > 0 ? `Discounted ${roundedDiscountPct}%` : 'Discounted';
        } else if (price >= regularPrice) {
          tag = 'Regular';
        }

        return {
          ...row,
          regularPrice,
          tag,
        };
      });

      const groupedTicketPricesByTag: Record<string, typeof taggedFinalTicketPrices> = {};
      for (const row of taggedFinalTicketPrices) {
        // console.log("row", row);
        const record = row as Record<string, unknown>;
        const tag = String(record['tag'] ?? 'Regular');
        if (!groupedTicketPricesByTag[tag]) {
          groupedTicketPricesByTag[tag] = [];
        }
        // console.log('record', record);
        const regularPrice = getNum(record['price']);
        groupedTicketPricesByTag[tag].push({
          ...row,
          price: regularPrice / 100,
          regularPrice: regularPrice / 100,
        });
        // console.log('groupedTicketPricesByTag', regularPrice / 100);
      }

      console.log('groupedTicketPricesByTag', groupedTicketPricesByTag);

      const detEventName = getMapStr('name');
      if (!detEventName) {
        throw new Error('DET response missing required field: name');
      }

      const getDate = (key: string): Date => {
        const value = map[key];
        if (typeof value !== 'string' || !value.trim()) {
          throw new Error(`DET response missing required date field: ${key}`);
        }
        const parsed = new Date(value);
        if (Number.isNaN(parsed.getTime())) {
          throw new Error(`DET response has invalid date field: ${key}`);
        }
        return parsed;
      };

      const detEvent = await prisma.$transaction(async detTx => {
        //craeted DET Event
        const existingDetEvent = await detTx.det_event.findFirst({
          where: {
            product_id: schedule.product.id,
            schedule_id: schedule.id,
            performance_code: performanceCode,
            is_deleted: false,
          },
        });

        const detEventData = {
          product_id: schedule.product.id,
          schedule_id: schedule.id,
          performance_code: performanceCode,
          name: detEventName,
          start_date: getDate('startDate'),
          end_date: getDate('endDate'),
          web_sale_start_date: getDate('webSaleStartDate'),
          web_sale_end_date: getDate('webSaleEndDate'),
          show_code: getMapStr('showCode'),
          venue_code: getMapStr('venueCode'),
          description: null as string | null,
          image_url: null as string | null,
          is_active: true,
          is_deleted: false,
        };

        const detEventRecord = existingDetEvent
          ? await detTx.det_event.update({
            where: { id: existingDetEvent.id },
            data: detEventData,
          })
          : await detTx.det_event.create({
            data: detEventData,
          });
        const existingDetEventPerformance = await detTx.det_event_performance.findFirst({
          where: {
            event_id: detEventRecord.id,
          },
        });
        if (!existingDetEventPerformance) {
          await detTx.det_event_performance.create({
            data: {
              event_id: detEventRecord.id,
              performance_json: groupedTicketPricesByTag,
            },
          });
        } else {
          await detTx.det_event_performance.update({
            where: { id: existingDetEventPerformance.id },
            data: { performance_json: groupedTicketPricesByTag },
          });
        }

        //created DET Venue
        const checkVenue = await detTx.det_venue.findFirst({
          where: {
            venue_code: getMapStr('venueCode'),
          },
        });

        if (!checkVenue) {
          await detTx.det_venue.create({
            data: {
              venue_code: getMapStr('venueCode'),
              name: '-',
              is_active: true,
              is_deleted: false,
            },
          });
        }

        const buildDetKeyedDescription = (name: string, detId: number) => `DET-${name}-${detId}`;

        if (priceCategories.length > 0) {
          for (const item of priceCategories) {
            const detCategoryId = getNum(item['id']);
            const catNameRaw = String(item['name'] ?? '').trim();
            const code = String(item['code'] ?? '').trim();
            const displayName = catNameRaw || code || `Category ${detCategoryId}`;
            const detDesc = buildDetKeyedDescription(displayName, detCategoryId);

            let ticketClass = await detTx.ticket_class.findFirst({
              where: {
                organization_id,
                name: displayName,
              },
            });

            if (!ticketClass) {
              ticketClass = await detTx.ticket_class.create({
                data: {
                  organization_id,
                  name: displayName,
                  description: detDesc,
                  is_active: true,
                  is_deleted: false,
                },
              });
            } else if (ticketClass.is_deleted) {
              ticketClass = await detTx.ticket_class.update({
                where: { id: ticketClass.id },
                data: {
                  is_deleted: false,
                  is_active: true,
                  name: displayName,
                },
              });
            }

            const existingDetEventCategory = await detTx.det_event_category.findFirst({
              where: {
                event_id: detEventRecord.id,
                code,
              },
            });

            if (existingDetEventCategory) {
              await detTx.det_event_category.update({
                where: { id: existingDetEventCategory.id },
                data: {
                  det_category_id: detCategoryId,
                  name: displayName,
                  description: null,
                  ticket_class_id: ticketClass.id,
                  max_qty_per_transaction: getNum(item['maxQtyPerTransaction']),
                  is_active: true,
                  is_deleted: false,
                  schedule_id: schedule.id,
                },
              });
            } else {
              await detTx.det_event_category.create({
                data: {
                  event_id: detEventRecord.id,
                  det_category_id: detCategoryId,
                  code,
                  name: displayName,
                  description: null,
                  ticket_class_id: ticketClass.id,
                  max_qty_per_transaction: getNum(item['maxQtyPerTransaction']),
                  is_active: true,
                  is_deleted: false,
                  schedule_id: schedule.id,
                },
              });
            }
          }
        }

        if (sections.length > 0) {
          for (const item of sections) {
            const detSectionId = getNum(item['id']);
            const sectionCode = String(item['code'] ?? '');

            // console.log('sectionCode', {
            //   event_id: detEventRecord.id,
            //   det_section_id: detSectionId,
            //   code: sectionCode,
            // });

            const existingSection = await detTx.det_event_section.findFirst({
              where: {
                event_id: detEventRecord.id,
                det_section_id: detSectionId,
                code: sectionCode,
              },
            });

            const sectionData = {
              event_id: detEventRecord.id,
              det_section_id: detSectionId,
              schedule_id: schedule.id,
              code: sectionCode,
              name: String(item['name'] ?? ''),
              description: null as string | null,
              det_price_category_id: getNum(item['categoryId']),
              capacity: getNum(item['capacity']),
              comps: getNum(item['comps']),
              holds: getNum(item['holds']),
              is_ga: Boolean(item['isGA']),
              is_active: true,
              is_deleted: false,
            };

            if (existingSection) {
              await detTx.det_event_section.update({
                where: { id: existingSection.id },
                data: sectionData,
              });
            } else {
              await detTx.det_event_section.create({
                data: sectionData,
              });
            }
          }
        }

        if (ticketPrices.length > 0) {
          for (const item of ticketPrices) {
            const detTicketPriceId = getNum(item['id']);
            const priceTag =
              typeof item['priceTag'] === 'string' && item['priceTag'].trim()
                ? String(item['priceTag'])
                : null;
            const categoryId = getNum(item['categoryId']);
            const categoryCode = getNum(item['categoryCode']);
            const typeId = getNum(item['typeId']);

            const existingDetEventTicketPrice = await detTx.det_event_ticket_price.findFirst({
              where: {
                event_id: detEventRecord.id,
                schedule_id: schedule.id,
                det_ticket_price_id: detTicketPriceId,
                category_id: categoryId,
                category_code: categoryCode,
                type_id: typeId,
                price_tag: priceTag,
              },
            });

            const ticketPriceData = {
              event_id: detEventRecord.id,
              schedule_id: schedule.id,
              det_ticket_price_id: detTicketPriceId,
              price_tag: priceTag,
              index_number: getNum(item['indexNumber']),
              sheet_id: getNum(item['sheetId']),
              sheet_name:
                typeof item['sheetName'] === 'string' && item['sheetName'].trim()
                  ? String(item['sheetName'])
                  : null,
              category_id: categoryId,
              category_code: getNum(item['categoryCode'], 0) || null,
              type_id: typeId,
              type_code:
                typeof item['typeCode'] === 'string' && item['typeCode'].trim()
                  ? String(item['typeCode'])
                  : null,
              fee_id: typeof item['feeId'] === 'string' ? item['feeId'] : null,
              fee_code:
                typeof item['feeCode'] === 'string' && item['feeCode'].trim()
                  ? String(item['feeCode'])
                  : null,
              face_value: getNum(item['faceValue']),
              price: getNum(item['price']),
              face_value_gst: getNum(item['faceValueGst']),
              gst: getNum(item['gst']),
              gst_rate: getNum(item['gstRate']),
              is_active: true,
              is_deleted: false,
            };

            if (existingDetEventTicketPrice) {
              await detTx.det_event_ticket_price.update({
                where: { id: existingDetEventTicketPrice.id },
                data: ticketPriceData,
              });
            } else {
              await detTx.det_event_ticket_price.create({
                data: ticketPriceData,
              });
            }
          }
        }

        // const allkeys = Object.keys(groupedTicketPricesByTag);

        //diable all price cards
        let allPriceCards = await detTx.schedule_price_card.findMany({
          where: {
            schedule_id: schedule.id,
          },
        });
        for (const priceCard of allPriceCards) {
          await detTx.schedule_price_card.update({
            where: { id: priceCard.id },
            data: {
              is_active: false,
            },
          });
        }

        // await detTx.product_det_price_mapper.updateMany({
        //   where: {
        //     product_id: schedule.product.id,
        //     price_card_id: {
        //       in: allPriceCards.map(priceCard => priceCard.price_card_id),
        //     },
        //     schedule_id: schedule.id,
        //   },
        //   data: {
        //     is_active: false,
        //     is_deleted: true,
        //   },
        // });

        // for (const key of allkeys) {

        // const cardName = `${performanceCode} - ${key}`;
        // const markerPrefix = `DET-AUTO-PRICECARD:${performanceCode}:`;
        // const cardDescription = `${markerPrefix}${key}`;

        // let priceCard = await detTx.price_card.findFirst({
        //   where: {
        //     business_unit_id: Number(schedule.product.business_unit_id),
        //     description: cardDescription,
        //     is_deleted: false,
        //   },
        // });
        // if (priceCard) {
        //   await detTx.price_card.update({
        //     where: { id: priceCard.id },
        //     data: {
        //       name: cardName,
        //       // description: cardDescription,
        //       is_active: true,
        //       is_deleted: false,
        //     },
        //   });
        // } else {
        //   priceCard = await detTx.price_card.create({
        //     data: {
        //       name: cardName,
        //       description: cardDescription,
        //       business_unit_id: Number(schedule.product.business_unit_id),
        //     },
        //   });
        // }

        // if (key == 'Regular') {
        //   await detTx.product.update({
        //     where: { id: schedule.product.id },
        //     data: {
        //       base_price_card_id: priceCard.id,
        //     },
        //   })

        //   await detTx.schedule.update({
        //     where: { id: schedule.id },
        //     data: {
        //       price_card_id: priceCard.id,
        //     },
        //   })
        // }

        //create schedule price card
        // const existingSchedulePriceCard = await detTx.schedule_price_card.findFirst({
        //   where: {
        //     schedule_id: schedule.id,
        //     price_card_id: priceCard.id,
        //   },
        // });
        // if (!existingSchedulePriceCard) {
        //   await detTx.schedule_price_card.create({
        //     data: {
        //       schedule_id: schedule.id,
        //       price_card_id: priceCard.id,

        //     },
        //   })
        // }else {
        //   await detTx.schedule_price_card.update({
        //     where: { id: existingSchedulePriceCard.id },
        //     data: {
        //       // is_deleted: false,
        //       is_active: true,
        //     },
        //   })
        // }

        //create product det price mapper
        // const existingPriceCardMapper = await detTx.product_det_price_mapper.findFirst({
        //   where: {
        //     product_id: schedule.product.id,
        //     price_card_id: priceCard.id,
        //     schedule_id: schedule.id,
        //   },
        // });
        // if (!existingPriceCardMapper) {
        //   await detTx.product_det_price_mapper.create({
        //     data: {
        //       product_id: schedule.product.id,
        //       price_card_id: priceCard.id,
        //       schedule_id: schedule.id,
        //       tag: key,
        //     },
        //   });
        // } else {
        //   await detTx.product_det_price_mapper.update({
        //     where: { id: existingPriceCardMapper.id },
        //     data: {
        //       tag: key,
        //     },
        //   });
        // }

        // const allPriceData = groupedTicketPricesByTag[key] ?? [];
        // for (const item of allPriceData) {
        //   const detCategoryId = getNum(item['categoryId']);
        //   const ticketClass = await detTx.det_event_category.findFirst({
        //     where: {
        //       event_id: detEventRecord.id,
        //       schedule_id: schedule.id,
        //       det_category_id: detCategoryId,
        //     },
        //     select: {
        //       ticket_class_id: true,
        //     },
        //   });
        //   const ticketClassId = ticketClass?.ticket_class_id;
        //   if (!ticketClassId) continue;

        //   const existingPriceCardClass = await detTx.price_card_class.findFirst({
        //     where: {
        //       price_card_id: priceCard.id,
        //       ticket_class_id: ticketClassId,
        //     },
        //   });
        //   if (existingPriceCardClass) {
        //     await detTx.price_card_class.update({
        //       where: { id: existingPriceCardClass.id },
        //       data: {
        //         price: new Prisma.Decimal(Number(item.price) / 100),
        //         det_category_id: item.category?.id,
        //         det_category_code: item.category?.code,
        //         det_section_name: item.section?.code ?? '',
        //         ticket_class_id: ticketClassId,
        //         det_type_code: item.priceType?.code ?? '',
        //       },
        //     });
        //   } else {
        //     await detTx.price_card_class.create({
        //       data: {
        //         price_card_id: priceCard.id,
        //         ticket_class_id: ticketClassId,
        //         price: new Prisma.Decimal(Number(item.price) / 100),
        //         det_category_id: item.category?.id,
        //         det_category_code: item.category?.code,
        //         det_section_name: item.section?.code ?? '',
        //         det_type_code: item.priceType?.code ?? '',
        //       },
        //     });
        //   }
        // }

        return detEventRecord;
      });

      return {
        performance_code: performanceCode,
        det_api_response: performanceMap,
        event_id: detEvent.id,
        product_id: detEvent.product_id,
        schedule_id: schedule.id,
        grouped_ticket_prices_by_tag: groupedTicketPricesByTag,
        synced_at: new Date().toISOString(),
      };
    } catch (err) {
      if (err instanceof DetApiError) {
        throw err;
      }
      console.log('Error syncing DET performance data:', err);
      throw new Error('Failed to sync DET performance data', { cause: err });
    }
  }

  async verifyDetPerformanceDateTime(
    organization_id: number,
    performanceCode: string,
    startDateTime: string,
    endDateTime: string,
  ) {
    await detService.getAccessToken(false, organization_id);
    const performanceMap: any = await detService.getPerformanceMap(
      performanceCode,
      organization_id,
    );

    const extractDateAndTime = (
      value: string | Date | null | undefined,
    ): { date: string | null; time: string | null } => {
      if (value == null) return { date: null, time: null };
      const raw = String(value).trim();
      const match = raw.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/);
      if (match) {
        return {
          date: match[1] ?? null,
          time: match[2] ?? null,
        };
      }

      const parsed = new Date(raw);
      if (Number.isNaN(parsed.getTime())) {
        return { date: null, time: null };
      }
      const date = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
      const time = `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
      return { date, time };
    };

    const startInput = extractDateAndTime(startDateTime);
    const endInput = extractDateAndTime(endDateTime);
    const detStartInput = extractDateAndTime(performanceMap?.startDate);
    const detEndInput = extractDateAndTime(performanceMap?.endDate);

    const verifyStartDateTime =
      startInput.date != null &&
      startInput.time != null &&
      detStartInput.date != null &&
      detStartInput.time != null &&
      startInput.date === detStartInput.date &&
      startInput.time === detStartInput.time;
    const verifyEndDateTime =
      endInput.date != null &&
      endInput.time != null &&
      detEndInput.date != null &&
      detEndInput.time != null &&
      endInput.date === detEndInput.date &&
      endInput.time === detEndInput.time;

    return {
      verifyStartDateTime,
      verifyEndDateTime,
      performanceMap,
    };
  }
}
