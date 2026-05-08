// import { Prisma } from '@prisma/client';
// import { prisma } from '@/config/prisma';
// // import { VoucherPromotionService } from '../voucherPromotion/voucher-promotion.service';
// import { detService } from '@/utils/det.service';
// // import { CreateVoucherPromotionPayloadForDet } from '../voucherPromotion/voucher-promotion.types';
// import { ProductDetPriceMapperResponse } from './products.types';

// export class ProductService {
//   async getProductDetPriceMapperByProductId(
//     productId: number,
//   ): Promise<ProductDetPriceMapperResponse> {
//     const mapperRows = await prisma.product_det_price_mapper.findMany({
//       where: {
//         product_id: productId,
//         is_deleted: false,
//       },
//       orderBy: { id: 'asc' },
//       select: {
//         id: true,
//         tag: true,
//         price_card_id: true,
//         price_card: {
//           select: {
//             id: true,
//             name: true,
//             priceCardClasses: {
//               select: {
//                 id: true,
//                 ticket_class_id: true,
//                 det_type_code: true,
//                 det_section_name: true,
//                 price: true,
//                 ticket_class: {
//                   select: {
//                     id: true,
//                     name: true,
//                   },
//                 },
//               },
//             },
//           },
//         },
//         schedule: {
//           select: {
//             start_datetime: true,
//           },
//         },
//       },
//     });

//     if (mapperRows.length === 0) {
//       return {
//         product_id: productId,
//         class_list: [],
//       };
//     }

//     const priceCardIds = Array.from(new Set(mapperRows.map(row => row.price_card_id)));
//     const schedulePriceCards = await prisma.schedule_price_card.findMany({
//       where: {
//         price_card_id: {
//           in: priceCardIds,
//         },
//       },
//       select: {
//         schedule_id: true,
//         price_card_id: true,
//       },
//     });

//     const scheduleIdsByPriceCard = new Map<number, number[]>();
//     for (const row of schedulePriceCards) {
//       const current = scheduleIdsByPriceCard.get(row.price_card_id) ?? [];
//       if (!current.includes(row.schedule_id)) {
//         current.push(row.schedule_id);
//       }
//       scheduleIdsByPriceCard.set(row.price_card_id, current);
//     }

//     const allScheduleIds = Array.from(
//       new Set(schedulePriceCards.map(row => row.schedule_id)),
//     );
//     const scheduleSaleChannels = allScheduleIds.length
//       ? await prisma.schedule_sale_channel.findMany({
//           where: {
//             schedule_id: {
//               in: allScheduleIds,
//             },
//           },
//           select: {
//             schedule_id: true,
//             sale_channel: {
//               select: {
//                 id: true,
//                 name: true,
//                 code: true,
//               },
//             },
//           },
//         })
//       : [];

//     const channelsByScheduleId = new Map<
//       number,
//       Array<{ id: number; name: string; code: string }>
//     >();
//     for (const row of scheduleSaleChannels) {
//       const current = channelsByScheduleId.get(row.schedule_id) ?? [];
//       if (!current.some(channel => channel.id === row.sale_channel.id)) {
//         current.push(row.sale_channel);
//       }
//       channelsByScheduleId.set(row.schedule_id, current);
//     }

//     const voucherScopes = await prisma.voucher_applicability_scope.findMany({
//       where: {
//         price_card_id: {
//           in: priceCardIds,
//         },
//       },
//       select: {
//         price_card_id: true,
//         voucher_id: true,
//       },
//     });

//     const voucherIdsByPriceCard = new Map<number, number[]>();
//     for (const row of voucherScopes) {
//       if (row.price_card_id == null) continue;
//       const current = voucherIdsByPriceCard.get(row.price_card_id) ?? [];
//       if (!current.includes(row.voucher_id)) {
//         current.push(row.voucher_id);
//       }
//       voucherIdsByPriceCard.set(row.price_card_id, current);
//     }

//     const uniqueClassIds = Array.from(
//       new Set(
//         mapperRows.flatMap((row) =>
//           row.price_card.priceCardClasses.map((cls) => cls.ticket_class_id),
//         ),
//       ),
//     ).filter((classId): classId is number => typeof classId === 'number');

//     const class_list = uniqueClassIds.map((classId) => {
//       const firstClass = mapperRows
//         .flatMap(row => row.price_card.priceCardClasses)
//         .find(cls => cls.ticket_class_id === classId);

//       return {
//         ticket_class_id: classId,
//         ticket_class_name: firstClass?.ticket_class?.name ?? `Class #${classId}`,
//         data: mapperRows
//           .map(mapperRow => {
//             const classRow = mapperRow.price_card.priceCardClasses.find(
//               cls => cls.ticket_class_id === classId,
//             );
//             if (!classRow) return null;
//             const schedules = scheduleIdsByPriceCard.get(mapperRow.price_card_id) ?? [];
//             const channel = schedules.flatMap((scheduleId) =>
//               channelsByScheduleId.get(scheduleId) ?? [],
//             );
//             const uniqueChannels = Array.from(new Map(
//               channel.map((entry) => [entry.id, entry]),
//             ).values()).filter(
//               (entry): entry is { id: number; name: string; code: string } => entry != null,
//             );
//             const channelIds = uniqueChannels.map((entry) => entry.id);
//             const vouchers = voucherIdsByPriceCard.get(mapperRow.price_card_id) ?? [];

            

//             return {
//               name: classRow.det_section_name ?? mapperRow.price_card.name,
//               price: classRow.price != null ? Number(classRow.price.toString()) : 0,
//               code: classRow.det_type_code ?? mapperRow.tag ?? '',
//               date: mapperRow.schedule.start_datetime
//                 ? mapperRow.schedule.start_datetime.toISOString()
//                 : '',
//               price_card_id: mapperRow.price_card_id,
//               price_card_class_id: classRow.id,
//               schedules,
//               channels: channelIds,
//               vouchers,
//             };
//           })
//           .filter((item): item is NonNullable<typeof item> => item != null),
//       };
//     });

//     return {
//       product_id: productId,
//       class_list,
//     };
//   }

//   async updateProductDetPriceMapperByProductId(
//     productId: number,
//     payload: ProductDetPriceMapperResponse,
//   ): Promise<Record<string, never>> {
//     // Mock update route: validate that path/product payload alignment is preserved.
//     if (payload.product_id !== productId) {
//       throw new Error('Payload product_id does not match route id');
//     }

//     return {};
//   }

//   async syncDetPerformanceData(
//     organization_id: number,
//     scheduleId: number,
//     performanceCodeInput?: string,
//   ) {
//     try {
//       const schedule = await prisma.schedule.findFirst({
//         where: {
//           id: scheduleId,
//           //organization_id,
//           is_deleted: false,
//         },
//         select: {
//           id: true,
//           // product_type: true,
//           product: {
//             select: {
//               id: true,
//               product_type: true,
//               business_unit_id: true,
//             },
//           },
//           det_performance_code: true,
//           business_unit_id: true,
//         },
//       });

//       if (!schedule) {
//         throw new Error('Product was not found');
//       }
//       if (schedule.product.product_type !== 'EVENT') {
//         throw new Error('DET sync is only supported for EVENT products');
//       }
//       if (!schedule.product.business_unit_id) {
//         throw new Error('Product must have a business unit to sync DET pricing');
//       }

//       const performanceCode = (performanceCodeInput ?? schedule.det_performance_code ?? '').trim();
//       if (!performanceCode) {
//         throw new Error('DET performance code is required to sync');
//       }

//       await detService.getAccessToken(false, organization_id);
//       const performanceMap = await detService.getPerformanceMap(performanceCode, organization_id);
//       const map = performanceMap as Record<string, unknown>;
//       const getNum = (input: unknown, fallback = 0): number => {
//         if (typeof input === 'number' && Number.isFinite(input)) return input;
//         if (typeof input === 'string' && input.trim() !== '') {
//           const parsed = Number(input);
//           if (Number.isFinite(parsed)) return parsed;
//         }
//         return fallback;
//       };
//       const getStr = (input: unknown, fallback = ''): string =>
//         typeof input === 'string' ? input : fallback;

//       const priceCategories = Array.isArray(map['priceCategories'])
//         ? (map['priceCategories'] as Array<Record<string, unknown>>)
//         : [];
//       const sections = Array.isArray(map['sections'])
//         ? (map['sections'] as Array<Record<string, unknown>>)
//         : [];
//       const priceTypes = Array.isArray(map['priceTypes'])
//         ? (map['priceTypes'] as Array<Record<string, unknown>>)
//         : [];
//       const ticketPrices = Array.isArray(map['ticketPrices'])
//         ? (map['ticketPrices'] as Array<Record<string, unknown>>)
//         : [];

//       const categoryById = new Map<number, Record<string, unknown>>();
//       for (const category of priceCategories) {
//         categoryById.set(getNum(category['id']), category);
//       }

//       const sectionByCategoryId = new Map<number, Record<string, unknown>>();
//       for (const section of sections) {
//         const categoryId = getNum(section['categoryId']);
//         if (!sectionByCategoryId.has(categoryId)) {
//           sectionByCategoryId.set(categoryId, section);
//         }
//       }

//       const priceTypeById = new Map<number, Record<string, unknown>>();
//       for (const priceType of priceTypes) {
//         priceTypeById.set(getNum(priceType['id']), priceType);
//       }

//       const finalTicketPrices = ticketPrices.map(ticketPrice => {
//         const categoryId = getNum(ticketPrice['categoryId']);
//         const typeId = getNum(ticketPrice['typeId']);
//         const price = getNum(ticketPrice['price']);

//         const category = categoryById.get(categoryId);
//         const section = sectionByCategoryId.get(categoryId);
//         const priceType = priceTypeById.get(typeId);

//         return {
//           ...ticketPrice,
//           categoryId,
//           typeId,
//           price,
//           category: category
//             ? {
//                 id: getNum(category['id']),
//                 code: getStr(category['code']),
//                 name: getStr(category['name']),
//                 maxQtyPerTransaction: getNum(category['maxQtyPerTransaction']),
//               }
//             : null,
//           section: section
//             ? {
//                 id: getNum(section['id']),
//                 code: getStr(section['code']),
//                 name: getStr(section['name']),
//                 categoryId: getNum(section['categoryId']),
//               }
//             : null,
//           priceType: priceType
//             ? {
//                 id: getNum(priceType['id']),
//                 code: getStr(priceType['code']),
//                 name: getStr(priceType['name']),
//                 description: getStr(priceType['description']),
//               }
//             : null,
//         };
//       });

//       const regularPriceByCategoryId = new Map<number, number>();
//       for (const row of finalTicketPrices) {
//         const categoryId = getNum((row as Record<string, unknown>)['categoryId']);
//         const price = getNum((row as Record<string, unknown>)['price']);
//         const existingMax = regularPriceByCategoryId.get(categoryId);
//         if (existingMax == null || price > existingMax) {
//           regularPriceByCategoryId.set(categoryId, price);
//         }
//       }

//       const taggedFinalTicketPrices = finalTicketPrices.map(row => {
//         const categoryId = getNum((row as Record<string, unknown>)['categoryId']);
//         const price = getNum((row as Record<string, unknown>)['price']);
//         const regularPrice = regularPriceByCategoryId.get(categoryId) ?? 0;

//         let tag = 'Regular';
//         if (price === 0) {
//           tag = 'Comp';
//         } else if (regularPrice > 0 && price < regularPrice) {
//           const discountPct = ((regularPrice - price) / regularPrice) * 100;
//           const roundedDiscountPct = Math.round(discountPct * 100) / 100;
//           tag = roundedDiscountPct > 0 ? `Discounted ${roundedDiscountPct}%` : 'Discounted';
//         } else if (price >= regularPrice) {
//           tag = 'Regular';
//         }

//         return {
//           ...row,
//           regularPrice,
//           tag,
//         };
//       });

//       const groupedTicketPricesByTag: Record<string, typeof taggedFinalTicketPrices> = {};
//       for (const row of taggedFinalTicketPrices) {
//         const tag = String((row as Record<string, unknown>)['tag'] ?? 'Regular');
//         if (!groupedTicketPricesByTag[tag]) {
//           groupedTicketPricesByTag[tag] = [];
//         }
//         groupedTicketPricesByTag[tag].push(row);
//       }

//       const detEventName = getStr('name');
//       if (!detEventName) {
//         throw new Error('DET response missing required field: name');
//       }

//       const getDate = (key: string): Date => {
//         const value = map[key];
//         if (typeof value !== 'string' || !value.trim()) {
//           throw new Error(`DET response missing required date field: ${key}`);
//         }
//         const parsed = new Date(value);
//         if (Number.isNaN(parsed.getTime())) {
//           throw new Error(`DET response has invalid date field: ${key}`);
//         }
//         return parsed;
//       };

//       const detEvent = await prisma.$transaction(async detTx => {
//         //craeted DET Event
//         const existingDetEvent = await detTx.det_event.findFirst({
//           where: {
//             product_id: schedule.product.id,
//             schedule_id: schedule.id,
//             performance_code: performanceCode,
//             is_deleted: false,
//           },
//         });

//         const detEventData = {
//           product_id: schedule.product.id,
//           schedule_id: schedule.id,
//           performance_code: performanceCode,
//           name: detEventName,
//           start_date: getDate('startDate'),
//           end_date: getDate('endDate'),
//           web_sale_start_date: getDate('webSaleStartDate'),
//           web_sale_end_date: getDate('webSaleEndDate'),
//           show_code: getStr('showCode'),
//           venue_code: getStr('venueCode'),
//           description: null as string | null,
//           image_url: null as string | null,
//           is_active: true,
//           is_deleted: false,
//         };

//         const detEventRecord = existingDetEvent
//           ? await detTx.det_event.update({
//               where: { id: existingDetEvent.id },
//               data: detEventData,
//             })
//           : await detTx.det_event.create({
//               data: detEventData,
//             });


//         await detTx.det_event_performance.create({
//           data: {
//             event_id: detEventRecord.id,
//             performance_json: groupedTicketPricesByTag,
//           },
//         });

//         //created DET Venue
//         const checkVenue = await detTx.det_venue.findFirst({
//           where: {
//             venue_code: getStr('venueCode'),
//           },
//         });

//         if (!checkVenue) {
//           await detTx.det_venue.create({
//             data: {
//               venue_code: getStr('venueCode'),
//               name: '-',
//               is_active: true,
//               is_deleted: false,
//             },
//           });
//         }

//         const buildDetKeyedDescription = (name: string, detId: number) => `DET-${name}-${detId}`;
        
//         if (priceCategories.length > 0) {
//           for (const item of priceCategories) {

//             const detCategoryId = getNum(item['id']);
//             const catNameRaw = String(item['name'] ?? '').trim();
//             const code = String(item['code'] ?? '').trim();
//             const displayName = catNameRaw || code || `Category ${detCategoryId}`;
//             const detDesc = buildDetKeyedDescription(displayName, detCategoryId);

//             let ticketClass = await detTx.ticket_class.findFirst({
//               where: {
//                 organization_id,
//                 name: displayName,
//               },
//             });

//             if (!ticketClass) {
//               ticketClass = await detTx.ticket_class.create({
//                 data: {
//                   organization_id,
//                   name: displayName,
//                   description: detDesc,
//                   is_active: true,
//                   is_deleted: false,
//                 },
//               });
//             } else if (ticketClass.is_deleted) {
//               ticketClass = await detTx.ticket_class.update({
//                 where: { id: ticketClass.id },
//                 data: {
//                   is_deleted: false,
//                   is_active: true,
//                   name: displayName,
//                 },
//               });
//             }

//             const existingDetEventCategory = await detTx.det_event_category.findFirst({
//               where: {
//                 event_id: detEventRecord.id,
//                 code,
//               },
//             });

//             if (existingDetEventCategory) {
//               await detTx.det_event_category.update({
//                 where: { id: existingDetEventCategory.id },
//                 data: {
//                   det_category_id: detCategoryId,
//                   name: displayName,
//                   description: null,
//                   ticket_class_id: ticketClass.id,
//                   max_qty_per_transaction: getNum(item['maxQtyPerTransaction']),
//                   is_active: true,
//                   is_deleted: false,
//                   schedule_id: schedule.id,
//                 },
//               });
//             } else {
//               await detTx.det_event_category.create({
//                 data: {
//                   event_id: detEventRecord.id,
//                   det_category_id: detCategoryId,
//                   code,
//                   name: displayName,
//                   description: null,
//                   ticket_class_id: ticketClass.id,
//                   max_qty_per_transaction: getNum(item['maxQtyPerTransaction']),
//                   is_active: true,
//                   is_deleted: false,
//                   schedule_id: schedule.id,
//                 },
//               });
//             }

//           }
//         }

//         if (sections.length > 0) {
//           for (const item of sections) {
//             const detSectionId = getNum(item['id']);
//             const sectionCode = String(item['code'] ?? '');

//             console.log('sectionCode', {
//               event_id: detEventRecord.id,
//               det_section_id: detSectionId,
//               code: sectionCode,
//             });

//             const existingSection = await detTx.det_event_section.findFirst({
//               where: {
//                 event_id: detEventRecord.id,
//                 det_section_id: detSectionId,
//                 code: sectionCode,
//               },
//             });

//             const sectionData = {
//               event_id: detEventRecord.id,
//               det_section_id: detSectionId,
//               schedule_id: schedule.id,
//               code: sectionCode,
//               name: String(item['name'] ?? ''),
//               description: null as string | null,
//               det_price_category_id: getNum(item['categoryId']),
//               capacity: getNum(item['capacity']),
//               comps: getNum(item['comps']),
//               holds: getNum(item['holds']),
//               is_ga: Boolean(item['isGA']),
//               is_active: true,
//               is_deleted: false,
//             };

//             if (existingSection) {
//               await detTx.det_event_section.update({
//                 where: { id: existingSection.id },
//                 data: sectionData,
//               });
//             } else {
//               await detTx.det_event_section.create({
//                 data: sectionData,
//               });
//             }
//           }
//         }

//         if (ticketPrices.length > 0) {
//           for (const item of ticketPrices) {
//             const detTicketPriceId = getNum(item['id']);
//             const priceTag =
//               typeof item['priceTag'] === 'string' && item['priceTag'].trim()
//                 ? String(item['priceTag'])
//                 : null;
//             const categoryId = getNum(item['categoryId']);
//             const categoryCode = getNum(item['categoryCode']);
//             const typeId = getNum(item['typeId']);

//             const existingDetEventTicketPrice = await detTx.det_event_ticket_price.findFirst({
//               where: {
//                 event_id: detEventRecord.id,
//                 schedule_id: schedule.id,
//                 det_ticket_price_id: detTicketPriceId,
//                 category_id: categoryId,
//                 category_code: categoryCode,
//                 type_id: typeId,
//                 price_tag: priceTag,
//               },
//             });

//             const ticketPriceData = {
//               event_id: detEventRecord.id,
//               schedule_id: schedule.id,
//               det_ticket_price_id: detTicketPriceId,
//               price_tag: priceTag,
//               index_number: getNum(item['indexNumber']),
//               sheet_id: getNum(item['sheetId']),
//               sheet_name:
//                 typeof item['sheetName'] === 'string' && item['sheetName'].trim()
//                   ? String(item['sheetName'])
//                   : null,
//               category_id: categoryId,
//               category_code: getNum(item['categoryCode'], 0) || null,
//               type_id: typeId,
//               type_code:
//                 typeof item['typeCode'] === 'string' && item['typeCode'].trim()
//                   ? String(item['typeCode'])
//                   : null,
//               fee_id: typeof item['feeId'] === 'string' ? item['feeId'] : null,
//               fee_code:
//                 typeof item['feeCode'] === 'string' && item['feeCode'].trim()
//                   ? String(item['feeCode'])
//                   : null,
//               face_value: getNum(item['faceValue']),
//               price: getNum(item['price']),
//               face_value_gst: getNum(item['faceValueGst']),
//               gst: getNum(item['gst']),
//               gst_rate: getNum(item['gstRate']),
//               is_active: true,
//               is_deleted: false,
//             };

//             if (existingDetEventTicketPrice) {
//               await detTx.det_event_ticket_price.update({
//                 where: { id: existingDetEventTicketPrice.id },
//                 data: ticketPriceData,
//               });
//             } else {
//               await detTx.det_event_ticket_price.create({
//                 data: ticketPriceData,
//               });
//             }
//           }
//         }

//         // const allkeys = Object.keys(groupedTicketPricesByTag);

//         //diable all price cards
//         let allPriceCards = await detTx.schedule_price_card.findMany({
//           where: {
//             schedule_id: schedule.id,
//           },
//         });
//         for (const priceCard of allPriceCards) {
//           await detTx.schedule_price_card.update({
//             where: { id: priceCard.id },
//             data: {
//               is_active: false,
//             },
//           });
//         }

//         // await detTx.product_det_price_mapper.updateMany({
//         //   where: {
//         //     product_id: schedule.product.id,
//         //     price_card_id: {
//         //       in: allPriceCards.map(priceCard => priceCard.price_card_id),
//         //     },
//         //     schedule_id: schedule.id,
//         //   },
//         //   data: {
//         //     is_active: false,
//         //     is_deleted: true,
//         //   },
//         // });


//         // for (const key of allkeys) {

//           // const cardName = `${performanceCode} - ${key}`;
//           // const markerPrefix = `DET-AUTO-PRICECARD:${performanceCode}:`;
//           // const cardDescription = `${markerPrefix}${key}`;

//           // let priceCard = await detTx.price_card.findFirst({
//           //   where: {
//           //     business_unit_id: Number(schedule.product.business_unit_id),
//           //     description: cardDescription,
//           //     is_deleted: false,
//           //   },
//           // });
//           // if (priceCard) {
//           //   await detTx.price_card.update({
//           //     where: { id: priceCard.id },
//           //     data: {
//           //       name: cardName,
//           //       // description: cardDescription,
//           //       is_active: true,
//           //       is_deleted: false,
//           //     },
//           //   });
//           // } else {
//           //   priceCard = await detTx.price_card.create({
//           //     data: {
//           //       name: cardName,
//           //       description: cardDescription,
//           //       business_unit_id: Number(schedule.product.business_unit_id),
//           //     },
//           //   });
//           // }

//           // if (key == 'Regular') {
//           //   await detTx.product.update({
//           //     where: { id: schedule.product.id },
//           //     data: {
//           //       base_price_card_id: priceCard.id,
//           //     },
//           //   })

//           //   await detTx.schedule.update({
//           //     where: { id: schedule.id },
//           //     data: {
//           //       price_card_id: priceCard.id,
//           //     },
//           //   })
//           // }

//           //create schedule price card
//           // const existingSchedulePriceCard = await detTx.schedule_price_card.findFirst({
//           //   where: {
//           //     schedule_id: schedule.id,
//           //     price_card_id: priceCard.id,
//           //   },
//           // });
//           // if (!existingSchedulePriceCard) {
//           //   await detTx.schedule_price_card.create({
//           //     data: {
//           //       schedule_id: schedule.id,
//           //       price_card_id: priceCard.id,
                
//           //     },
//           //   })
//           // }else {
//           //   await detTx.schedule_price_card.update({
//           //     where: { id: existingSchedulePriceCard.id },
//           //     data: {
//           //       // is_deleted: false,
//           //       is_active: true,
//           //     },
//           //   })
//           // }

//           //create product det price mapper
//           // const existingPriceCardMapper = await detTx.product_det_price_mapper.findFirst({
//           //   where: {
//           //     product_id: schedule.product.id,
//           //     price_card_id: priceCard.id,
//           //     schedule_id: schedule.id,
//           //   },
//           // });
//           // if (!existingPriceCardMapper) {
//           //   await detTx.product_det_price_mapper.create({
//           //     data: {
//           //       product_id: schedule.product.id,
//           //       price_card_id: priceCard.id,
//           //       schedule_id: schedule.id,
//           //       tag: key,
//           //     },
//           //   });
//           // } else {
//           //   await detTx.product_det_price_mapper.update({
//           //     where: { id: existingPriceCardMapper.id },
//           //     data: {
//           //       tag: key,
//           //     },
//           //   });
//           // }

//           // const allPriceData = groupedTicketPricesByTag[key] ?? [];
//           // for (const item of allPriceData) {
//           //   const detCategoryId = getNum(item['categoryId']);
//           //   const ticketClass = await detTx.det_event_category.findFirst({
//           //     where: {
//           //       event_id: detEventRecord.id,
//           //       schedule_id: schedule.id,
//           //       det_category_id: detCategoryId,
//           //     },
//           //     select: {
//           //       ticket_class_id: true,
//           //     },
//           //   });
//           //   const ticketClassId = ticketClass?.ticket_class_id;
//           //   if (!ticketClassId) continue;

//           //   const existingPriceCardClass = await detTx.price_card_class.findFirst({
//           //     where: {
//           //       price_card_id: priceCard.id,
//           //       ticket_class_id: ticketClassId,
//           //     },
//           //   });
//           //   if (existingPriceCardClass) {
//           //     await detTx.price_card_class.update({
//           //       where: { id: existingPriceCardClass.id },
//           //       data: {
//           //         price: new Prisma.Decimal(Number(item.price) / 100),
//           //         det_category_id: item.category?.id,
//           //         det_category_code: item.category?.code,
//           //         det_section_name: item.section?.code ?? '',
//           //         ticket_class_id: ticketClassId,
//           //         det_type_code: item.priceType?.code ?? '',
//           //       },
//           //     });
//           //   } else {
//           //     await detTx.price_card_class.create({
//           //       data: {
//           //         price_card_id: priceCard.id,
//           //         ticket_class_id: ticketClassId,
//           //         price: new Prisma.Decimal(Number(item.price) / 100),
//           //         det_category_id: item.category?.id,
//           //         det_category_code: item.category?.code,
//           //         det_section_name: item.section?.code ?? '',
//           //         det_type_code: item.priceType?.code ?? '',
//           //       },
//           //     });
//           //   }
//           // }

//         // }




//       });

//       return {
//         // ticketPrices: taggedFinalTicketPrices,
//         // groupedTicketPricesByType,
//         detEvent,
//         groupedTicketPricesByTag,
//       };
//     } catch (err) {
//       console.log('Error syncing DET performance data:', err);
//       throw new Error('Failed to sync DET performance data', { cause: err });
//     }
//   }

//   async verifyDetPerformanceDateTime(
//     organization_id: number,
//     performanceCode: string,
//     startDateTime: string,
//     endDateTime: string,
//   ) {
//     await detService.getAccessToken(false, organization_id);
//     const performanceMap: any = await detService.getPerformanceMap(
//       performanceCode,
//       organization_id,
//     );

//     const extractDateAndTime = (
//       value: string | Date | null | undefined,
//     ): { date: string | null; time: string | null } => {
//       if (value == null) return { date: null, time: null };
//       const raw = String(value).trim();
//       const match = raw.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/);
//       if (match) {
//         return {
//           date: match[1] ?? null,
//           time: match[2] ?? null,
//         };
//       }

//       const parsed = new Date(raw);
//       if (Number.isNaN(parsed.getTime())) {
//         return { date: null, time: null };
//       }
//       const date = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
//       const time = `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
//       return { date, time };
//     };

//     const startInput = extractDateAndTime(startDateTime);
//     const endInput = extractDateAndTime(endDateTime);
//     const detStartInput = extractDateAndTime(performanceMap?.startDate);
//     const detEndInput = extractDateAndTime(performanceMap?.endDate);

//     const verifyStartDateTime =
//       startInput.date != null &&
//       startInput.time != null &&
//       detStartInput.date != null &&
//       detStartInput.time != null &&
//       startInput.date === detStartInput.date &&
//       startInput.time === detStartInput.time;
//     const verifyEndDateTime =
//       endInput.date != null &&
//       endInput.time != null &&
//       detEndInput.date != null &&
//       detEndInput.time != null &&
//       endInput.date === detEndInput.date &&
//       endInput.time === detEndInput.time;

//     return {
//       verifyStartDateTime,
//       verifyEndDateTime,
//       performanceMap,
//     };
//   }
// }
