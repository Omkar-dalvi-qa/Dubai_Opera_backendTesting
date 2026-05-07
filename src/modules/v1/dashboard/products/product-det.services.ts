import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { VoucherPromotionService } from '../voucherPromotion/voucher-promotion.service';
import { detService } from '@/utils/det.service';
import { CreateVoucherPromotionPayloadForDet } from '../voucherPromotion/voucher-promotion.types';
import { ProductDetPriceMapperResponse } from './products.types';

export class ProductService {
  async getProductDetPriceMapperByProductId(
    productId: number,
  ): Promise<ProductDetPriceMapperResponse> {
    const mapperRows = await prisma.product_det_price_mapper.findMany({
      where: {
        product_id: productId,
        is_deleted: false,
      },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        tag: true,
        price_card_id: true,
        price_card: {
          select: {
            id: true,
            name: true,
            priceCardClasses: {
              select: {
                id: true,
                ticket_class_id: true,
                det_type_code: true,
                det_section_name: true,
                price: true,
                ticket_class: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
        schedule: {
          select: {
            start_datetime: true,
          },
        },
      },
    });

    if (mapperRows.length === 0) {
      return {
        product_id: productId,
        class_list: [],
      };
    }

    const uniqueClassIds = Array.from(
      new Set(
        mapperRows.flatMap((row) =>
          row.price_card.priceCardClasses.map((cls) => cls.ticket_class_id),
        ),
      ),
    ).filter((classId): classId is number => typeof classId === 'number');

    const class_list = uniqueClassIds.map((classId) => {
      const firstClass = mapperRows
        .flatMap(row => row.price_card.priceCardClasses)
        .find(cls => cls.ticket_class_id === classId);

      return {
        ticket_class_id: classId,
        ticket_class_name: firstClass?.ticket_class?.name ?? `Class #${classId}`,
        data: mapperRows
          .map(mapperRow => {
            const classRow = mapperRow.price_card.priceCardClasses.find(
              cls => cls.ticket_class_id === classId,
            );
            if (!classRow) return null;

            return {
              name: classRow.det_section_name ?? mapperRow.price_card.name,
              price: classRow.price != null ? Number(classRow.price.toString()) : 0,
              code: classRow.det_type_code ?? mapperRow.tag ?? '',
              date: mapperRow.schedule.start_datetime
                ? mapperRow.schedule.start_datetime.toISOString()
                : '',
              price_card_id: mapperRow.price_card_id,
              price_card_class_id: classRow.id,
            };
          })
          .filter((item): item is NonNullable<typeof item> => item != null),
      };
    });

    return {
      product_id: productId,
      class_list,
    };
  }

  async syncDetPerformanceData2(
    organization_id: number,
    scheduleId: number,
    performanceCodeInput?: string,
  ) {
    const schedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        //organization_id,
        is_deleted: false,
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
    const getStr = (key: string) => {
      const value = map[key];
      return typeof value === 'string' ? value : '';
    };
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
    const getNum = (input: unknown, fallback = 0): number => {
      if (typeof input === 'number' && Number.isFinite(input)) return input;
      if (typeof input === 'string' && input.trim() !== '') {
        const parsed = Number(input);
        if (Number.isFinite(parsed)) return parsed;
      }
      return fallback;
    };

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

    const detEventName = getStr('name');
    if (!detEventName) {
      throw new Error('DET response missing required field: name');
    }
    try {
      const detEvent = await prisma.$transaction(async tx => {
        const detTx = tx as any;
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
          show_code: getStr('showCode'),
          venue_code: getStr('venueCode'),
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

        const checkVenue = await detTx.det_venue.findFirst({
          where: {
            venue_code: getStr('venueCode'),
          },
        });
        if (!checkVenue) {
          await detTx.det_venue.create({
            data: {
              venue_code: getStr('venueCode'),
              name: '-',
              is_active: true,
              is_deleted: false,
            },
          });
        }

        const buildDetKeyedDescription = (name: string, detId: number) => `DET-${name}-${detId}`;

        /** DET price category id → local ticket_class.id after upsert */
        const detCategoryIdToTicketClassId = new Map<number, number>();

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

            detCategoryIdToTicketClassId.set(detCategoryId, ticketClass.id);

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

            console.log('sectionCode', {
              event_id: detEventRecord.id,
              det_section_id: detSectionId,
              code: sectionCode,
            });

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

        const clearPriceCardChildren = async (priceCardId: number) => {
          const cls = await detTx.price_card_class.findMany({
            where: { price_card_id: priceCardId },
            select: { id: true },
          });
          for (const row of cls) {
            await detTx.price_card_ticket_types.deleteMany({
              where: { price_card_class_id: row.id },
            });
          }
          await detTx.price_card_class.deleteMany({
            where: { price_card_id: priceCardId },
          });
        };

        let discountPriceCardClasses: Array<{
          tag: string;
          price_card_id: number;
        }> = [];

        if (priceTypes.length > 0) {
          let allPriceCardClasses: Array<{
            ticket_class_id: number;
            ticket_class_name: string;
            type: string;
            type_code: string;
            det_category_id: number;
            det_category_code: string;
            det_section_name: string;
            price: Prisma.Decimal;
            tag: string;
            price_card_id: number;
          }> = [];

          const retagPriceClassRows = (ticketClassId: number): void => {
            const sameClassIndexes: number[] = [];
            for (let i = 0; i < allPriceCardClasses.length; i++) {
              if (allPriceCardClasses[i]?.ticket_class_id === ticketClassId) {
                sameClassIndexes.push(i);
              }
            }
            if (sameClassIndexes.length === 0) return;

            let maxIndex = sameClassIndexes[0] as number;
            for (const idx of sameClassIndexes) {
              const row = allPriceCardClasses[idx];
              const maxRow = allPriceCardClasses[maxIndex];
              if (row && maxRow && row.price.greaterThan(maxRow.price)) {
                maxIndex = idx;
              }
            }

            const maxRow = allPriceCardClasses[maxIndex];
            if (!maxRow) return;

            for (const idx of sameClassIndexes) {
              const row = allPriceCardClasses[idx];
              if (!row) continue;
              if (row.price.greaterThanOrEqualTo(maxRow.price)) {
                row.tag = 'Regular';
                continue;
              }

              if (row.price.equals(new Prisma.Decimal(0))) {
                row.tag = 'Comp';
                continue;
              }

              const discountPct = maxRow.price.minus(row.price).div(maxRow.price).mul(100);
              const roundedDiscountPct = Number(
                discountPct.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toString(),
              );
              row.tag = roundedDiscountPct > 0 ? `Discounted ${roundedDiscountPct}%` : 'Discounted';
            }
          };

          for (const item of priceTypes) {
            const detPriceTypeId = getNum(item['id']);
            const typeNameRaw = String(item['name'] ?? '').trim();
            const typeCode = String(item['code'] ?? '').trim();
            const displayTypeName = typeNameRaw || typeCode || `Type ${detPriceTypeId}`;
            // const typeDesc = buildDetKeyedDescription(displayTypeName, detPriceTypeId);

            // console.log("typeDesc",priceTypes,performanceCodeInput)

            const nestedCreates: Array<{
              ticket_class_id: number;
              price: Prisma.Decimal;
            }> = [];

            const matchesTicketPriceForPriceType = (
              tp: Record<string, unknown>,
              detCatId: number,
            ): boolean => {
              if (getNum(tp['categoryId']) !== detCatId) {
                return false;
              }
              if (getNum(tp['typeId']) !== detPriceTypeId) {
                return false;
              }
              const rowTypeCode = String(tp['typeCode'] ?? '').trim();
              if (typeCode || rowTypeCode) {
                return rowTypeCode === typeCode;
              }
              return true;
            };

            for (const cat of priceCategories) {
              const detCatId = getNum(cat['id']);
              const ticketClassId = detCategoryIdToTicketClassId.get(detCatId);
              if (ticketClassId === undefined) {
                continue;
              }
              const tpRow = ticketPrices.find((tp: Record<string, unknown>) =>
                matchesTicketPriceForPriceType(tp, detCatId),
              );
              const rawMinor = tpRow ? getNum(tpRow['price']) : 0;
              const priceMajor = new Prisma.Decimal(rawMinor).div(new Prisma.Decimal(100));
              if (priceMajor.isZero()) {
                continue;
              }
              nestedCreates.push({
                ticket_class_id: ticketClassId,
                price: priceMajor,
              });

              // console.log("nestedCreates.",nestedCreates)
              console.log("detCatId",sections,detCatId,String(sections.find(section => getNum(section['categoryId']) === detCatId)?.['code'] ?? ''))
              allPriceCardClasses.push({
                ticket_class_id: ticketClassId,
                ticket_class_name: String(cat['name'] ?? ''),
                type: displayTypeName,
                type_code: typeCode,
                det_category_id: detCatId,
                det_category_code: String(cat['code'] ?? ''),
                det_section_name: String(sections.find(section => getNum(section['categoryId']) === detCatId)?.['code'] ?? ''),
                price: priceMajor,
                tag: 'Regular',
                price_card_id: 0,
              });
              retagPriceClassRows(ticketClassId);
            }
          }
          // console.log("allPriceCardClasses",allPriceCardClasses)

          if (allPriceCardClasses.length > 0) {
            const markerPrefix = `DET-AUTO-PRICECARD:${performanceCode}:`;
            const activeTagSet = new Set(allPriceCardClasses.map(row => row.tag));
            const existingAutoCards = await detTx.price_card.findMany({
              where: {
                business_unit_id: schedule.product.business_unit_id,
                is_deleted: false,
                description: { startsWith: markerPrefix },
              },
              select: { id: true, description: true },
            });

            for (const existingCard of existingAutoCards) {
              const currentTag = String(existingCard.description ?? '').replace(markerPrefix, '');
              if (!activeTagSet.has(currentTag)) {
                await clearPriceCardChildren(existingCard.id);
                await detTx.price_card.update({
                  where: { id: existingCard.id },
                  data: { is_active: false, is_deleted: true },
                });
              }
            }

            // let adultTicketType = await detTx.ticket_type.findFirst({
            //   where: {
            //     organization_id,
            //     name: { equals: 'Adult', mode: 'insensitive' },
            //     is_deleted: false,
            //   },
            // });
            // if (!adultTicketType) {
            //   adultTicketType = await detTx.ticket_type.create({
            //     data: {
            //       organization_id,
            //       name: 'Adult',
            //       description: 'Auto-created for DET price card sync',
            //       is_active: true,
            //       is_deleted: false,
            //     },
            //   });
            // }

            const groupedByTag = new Map<string, typeof allPriceCardClasses>();
            for (const row of allPriceCardClasses) {
              const existing = groupedByTag.get(row.tag) ?? [];
              existing.push(row);
              groupedByTag.set(row.tag, existing);
            }

            for (const [tag, rows] of groupedByTag.entries()) {
              const uniqueClassRows = new Map<number, (typeof allPriceCardClasses)[number]>();
              for (const row of rows) {
                const existing = uniqueClassRows.get(row.ticket_class_id);
                if (!existing || row.price.lessThan(existing.price)) {
                  uniqueClassRows.set(row.ticket_class_id, row);
                }
              }

              const cardDescription = `${markerPrefix}${tag}`;
              const cardName = `${performanceCode} - ${tag}`;
              let priceCard = await detTx.price_card.findFirst({
                where: {
                  business_unit_id: schedule.product.business_unit_id,
                  description: cardDescription,
                  is_deleted: false,
                },
              });

              if (priceCard) {
                // console.log("priceCard1",priceCard)
                await detTx.price_card.update({
                  where: { id: priceCard.id, is_deleted: false },
                  data: {
                    name: cardName,
                    is_active: true,
                    is_deleted: false,
                  },
                });
                await clearPriceCardChildren(priceCard.id);
              } else {
                priceCard = await detTx.price_card.create({
                  data: {
                    business_unit_id: schedule.product.business_unit_id,
                    name: cardName,
                    description: cardDescription,
                    price_on_class: true,
                    is_active: true,
                    is_deleted: false,
                  },
                });
                console.log('pricecard2', priceCard);
              }

              const existingPriceCardMapper = await detTx.product_det_price_mapper.findFirst({
                where: {
                  product_id: schedule.product.id,
                  price_card_id: priceCard.id,
                  schedule_id: schedule.id,
                },
              });
              if (!existingPriceCardMapper) {
                await detTx.product_det_price_mapper.create({
                  data: {
                    product_id: schedule.product.id,
                    price_card_id: priceCard.id,
                    schedule_id: schedule.id,
                    tag: tag,
                  },
                });
              } else {
                await detTx.product_det_price_mapper.update({
                  where: { id: existingPriceCardMapper.id },
                  data: {
                    tag: tag,
                  },
                });
              }

              console.log('uniqueClassRows', uniqueClassRows);

              discountPriceCardClasses.push({
                tag: tag,
                price_card_id: priceCard.id,
              });

              for (const classRow of uniqueClassRows.values()) {
                console.log('classRow', classRow);

                const priceCardClass = await detTx.price_card_class.findFirst({
                  where: {
                    price_card_id: priceCard.id,
                    ticket_class_id: classRow.ticket_class_id,
                  },
                });
                console.log("classRow",classRow)
                if (!priceCardClass) {
                  await detTx.price_card_class.create({
                    data: {
                      price_card_id: priceCard.id,
                      det_type_code: classRow.type_code,
                      // det_type_id:classRow.type_id,
                      // category_code: classRow.category_code,
                      det_category_id: classRow.det_category_id,
                      det_category_code: classRow.det_category_code,
                      det_section_name: classRow.det_section_name,
                      ticket_class_id: classRow.ticket_class_id,
                      price: classRow.price,
                    },
                  });
                } else {
                  await detTx.price_card_class.update({
                    where: { id: priceCardClass.id },
                    data: {
                      det_category_code: classRow.det_category_code,
                      det_category_id: classRow.det_category_id,
                      det_section_name: classRow.det_section_name,
                      price: classRow.price,
                    },
                  });
                }
              }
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

        console.log('discountPriceCardClasses', discountPriceCardClasses);

        for (const priceCardClass of discountPriceCardClasses) {
          if (priceCardClass.tag !== 'Regular') {
            console.log('priceCardClass', priceCardClass);
            const tagCodePart = priceCardClass.tag
              .toUpperCase()
              .replace(/[^A-Z0-9]+/g, '_')
              .replace(/^_+|_+$/g, '')
              .slice(0, 30);
            const voucherCode = `${performanceCode}_${tagCodePart}`.slice(0, 60);
            const existingVoucher = await detTx.voucher.findFirst({
              where: { code: voucherCode, is_deleted: false },
              select: { id: true },
            });
            if (!existingVoucher) {
              const now = new Date();
              const nowDate = now.toISOString().slice(0, 10);
              const nowPlus90 = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
              const nowPlus90Date = nowPlus90.toISOString().slice(0, 10);
              const voucherPayload: CreateVoucherPromotionPayloadForDet = {
                name: `${performanceCode} - ${priceCardClass.tag}`,
                description: `DET auto voucher for ${priceCardClass.tag}`,
                business_unit_id: schedule.product.business_unit_id,
                is_price_card_based: true,

                code: voucherCode,
                start_date: nowDate,
                end_date: nowPlus90Date,
                price_card_id: priceCardClass.price_card_id,
                product_id: schedule.product.id,
              };

              console.log('voucherPayload', voucherPayload);

              await new VoucherPromotionService().createVoucherPromotionForDet(
                detTx,
                organization_id,
                voucherPayload,
              );
            }
          }
        }

        // await tx.product.update({
        //   where: { id: schedule.product.id },
        //   data: {
        //     det_performance_code: performanceCode,
        //   },
        // });

        return detEventRecord;
      });

      return {
        event_id: detEvent.id,
        product_id: detEvent.product_id,
        performance_code: detEvent.performance_code,
        synced_at: new Date().toISOString(),
      };
    } catch (err) {
      console.log('Error syncing DET performance data:', err);
      throw new Error('Failed to sync DET performance data', { cause: err });
    }
  }

  async syncDetPerformanceData(
    organization_id: number,
    scheduleId: number,
    performanceCodeInput?: string,
  ) {
    try {
      const schedule = await prisma.schedule.findFirst({
        where: {
          id: scheduleId,
          //organization_id,
          is_deleted: false,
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
        const tag = String((row as Record<string, unknown>)['tag'] ?? 'Regular');
        if (!groupedTicketPricesByTag[tag]) {
          groupedTicketPricesByTag[tag] = [];
        }
        groupedTicketPricesByTag[tag].push(row);
      }

      const detEventName = getStr('name');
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
          show_code: getStr('showCode'),
          venue_code: getStr('venueCode'),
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

        //created DET Venue
        const checkVenue = await detTx.det_venue.findFirst({
          where: {
            venue_code: getStr('venueCode'),
          },
        });

        if (!checkVenue) {
          await detTx.det_venue.create({
            data: {
              venue_code: getStr('venueCode'),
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

            console.log('sectionCode', {
              event_id: detEventRecord.id,
              det_section_id: detSectionId,
              code: sectionCode,
            });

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

        const allkeys = Object.keys(groupedTicketPricesByTag);
        for (const key of allkeys) {
          const cardName = `${performanceCode} - ${key}`;
          const markerPrefix = `DET-AUTO-PRICECARD:${performanceCode}:`;
          const cardDescription = `${markerPrefix}${key}`;

          let priceCard = await detTx.price_card.findFirst({
            where: {
              business_unit_id: Number(schedule.product.business_unit_id),
              description: cardDescription,
              is_deleted: false,
            },
          });
          if (priceCard) {
            await detTx.price_card.update({
              where: { id: priceCard.id },
              data: {
                name: cardName,
                // description: cardDescription,
                is_active: true,
                is_deleted: false,
              },
            });
          } else {
            priceCard = await detTx.price_card.create({
              data: {
                name: cardName,
                description: cardDescription,
                business_unit_id: Number(schedule.product.business_unit_id),
              },
            });
          }

          const existingPriceCardMapper = await detTx.product_det_price_mapper.findFirst({
            where: {
              product_id: schedule.product.id,
              price_card_id: priceCard.id,
              schedule_id: schedule.id,
            },
          });
          if (!existingPriceCardMapper) {
            await detTx.product_det_price_mapper.create({
              data: {
                product_id: schedule.product.id,
                price_card_id: priceCard.id,
                schedule_id: schedule.id,
                tag: key,
              },
            });
          } else {
            await detTx.product_det_price_mapper.update({
              where: { id: existingPriceCardMapper.id },
              data: {
                tag: key,
              },
            });
          }

          const allPriceData = groupedTicketPricesByTag[key] ?? [];
          for (const item of allPriceData) {
            const detCategoryId = getNum(item['categoryId']);
            const ticketClass = await detTx.det_event_category.findFirst({
              where: {
                event_id: detEventRecord.id,
                schedule_id: schedule.id,
                det_category_id: detCategoryId,
              },
              select: {
                ticket_class_id: true,
              },
            });
            const ticketClassId = ticketClass?.ticket_class_id;
            if (!ticketClassId) continue;

            const existingPriceCardClass = await detTx.price_card_class.findFirst({
              where: {
                price_card_id: priceCard.id,
                ticket_class_id: ticketClassId,
              },
            });
            if (existingPriceCardClass) {
              await detTx.price_card_class.update({
                where: { id: existingPriceCardClass.id },
                data: {
                  price: new Prisma.Decimal(Number(item.price) / 100),
                  det_category_id: item.category?.id,
                  det_category_code: item.category?.code,
                  det_section_name: item.section?.code ?? '',
                  ticket_class_id: ticketClassId,
                  det_type_code: item.typeCode ?? ''
                },
              });
            } else {
              await detTx.price_card_class.create({
                data: {
                  price_card_id: priceCard.id,
                  ticket_class_id: ticketClassId,
                  price: new Prisma.Decimal(Number(item.price) / 100),
                  det_category_id: item.category?.id,
                  det_category_code: item.category?.code,
                  det_section_name: item.section?.code ?? '',
                  det_type_code: item.typeCode ?? ''

                  // det_category_id: classRow.det_category_id,
                  // det_category_code: classRow.det_category_code,
                  // det_section_name: classRow.det_section_name,
                  // ticket_class_id: classRow.ticket_class_id,
                },
              });
            }
          }

        }




      });

      return {
        // ticketPrices: taggedFinalTicketPrices,
        // groupedTicketPricesByType,
        groupedTicketPricesByTag,
      };
    } catch (err) {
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
