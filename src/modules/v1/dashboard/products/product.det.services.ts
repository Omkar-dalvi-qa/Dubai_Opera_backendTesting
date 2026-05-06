
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '@/config/prisma';
import { config } from '@/config/env';
import { VoucherPromotionService } from '../voucherPromotion/voucher-promotion.service';
import {
    formatTimeToString,
    isBusinessUnitUser,
    isLocationUser,
    isOrganizationUser,
    isSubLocationUser,
    slugify,
} from '@/utils/commonFunctions';
import {
    CreateProductPayload,
    EventCastAndCrewPayload,
    EventConfigPayload,
    EventGalleryPayload,
    EventOrganiserPayload,
    EventTimelinePayload,
    ProductTranslationPayload,
    UpdateProductPayload,
} from './products.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { detService } from '@/utils/det.service';
import { CreateVoucherPromotionPayloadForDet } from '../voucherPromotion/voucher-promotion.types';
import moment from 'moment';

export class ProductService {
    async syncDetPerformanceData(
        organization_id: number,
        scheduleId: number,
        performanceCodeInput?: string,
    ) {
        const schedule = await prisma.schedule.findFirst({
            where: {
                id: scheduleId,
                // organization_id,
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
                                },
                            });
                        }
                    }
                }

                if (sections.length > 0) {
                    for (const item of sections) {
                        const detSectionId = getNum(item['id']);
                        const sectionCode = String(item['code'] ?? '');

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

                            allPriceCardClasses.push({
                                ticket_class_id: ticketClassId,
                                ticket_class_name: String(cat['name'] ?? ''),
                                type: displayTypeName,
                                type_code: typeCode,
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

                        let adultTicketType = await detTx.ticket_type.findFirst({
                            where: {
                                organization_id,
                                name: { equals: 'Adult', mode: 'insensitive' },
                                is_deleted: false,
                            },
                        });
                        if (!adultTicketType) {
                            adultTicketType = await detTx.ticket_type.create({
                                data: {
                                    organization_id,
                                    name: 'Adult',
                                    description: 'Auto-created for DET price card sync',
                                    is_active: true,
                                    is_deleted: false,
                                },
                            });
                        }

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
                                        price_on_class: false,
                                        is_active: true,
                                        is_deleted: false,
                                    },
                                });
                                console.log('pricecard2', priceCard);
                            }

                            console.log('uniqueClassRows', uniqueClassRows);

                            discountPriceCardClasses.push({
                                tag: tag,
                                price_card_id: priceCard.id,
                            });

                            for (const classRow of uniqueClassRows.values()) {
                                const priceCardClass = await detTx.price_card_class.create({
                                    data: {
                                        price_card_id: priceCard.id,
                                        ticket_class_id: classRow.ticket_class_id,
                                    },
                                });

                                await detTx.price_card_ticket_types.create({
                                    data: {
                                        price_card_class_id: priceCardClass.id,
                                        ticket_type_id: adultTicketType.id,
                                        price: classRow.price,
                                    },
                                });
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
                        const typeId = getNum(item['typeId']);

                        const existingDetEventTicketPrice = await detTx.det_event_ticket_price.findFirst({
                            where: {
                                event_id: detEventRecord.id,
                                det_ticket_price_id: detTicketPriceId,
                                category_id: categoryId,
                                type_id: typeId,
                                price_tag: priceTag,
                            },
                        });

                        const ticketPriceData = {
                            event_id: detEventRecord.id,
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

                await tx.product.update({
                    where: { id: schedule.product.id },
                    data: {
                        det_performance_code: performanceCode,
                    },
                });

                return detEventRecord;
            });


            return {
                event_id: detEvent.id,
                product_id: detEvent.product_id,
                performance_code: detEvent.performance_code,
                synced_at: new Date().toISOString(),
            };
        } catch (err) {
            console.log(err)
            throw new Error("Failed to sync DET performance data")
        }
    }

    async syncDetPerformanceDateTime(organization_id: number, performanceCode: string) {

        await detService.getAccessToken(false, organization_id);
        const performanceMap = await detService.getPerformanceMap(performanceCode, organization_id);

        return performanceMap;
    }
}