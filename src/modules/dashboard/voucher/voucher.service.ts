import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import { GetAllVouchersParams, VoucherPayload, UpdateVoucherPayload, BulkVoucherUpdatePayload } from './voucher.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { $Enums } from '@prisma/client';
import { randomUUID } from 'crypto';

function toDecimal(value: string | number | undefined | null) {
    if (value === undefined || value === null) {
        return null;
    }
    return new Prisma.Decimal(typeof value === 'string' ? value : value.toString());
}

export class VoucherService {
    async getAllVouchers(params: GetAllVouchersParams) {
        const { page, limit, search, sort, is_all, is_limited } = params;
        const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

        const { where, orderBy } = buildPrismaQuery({
            query: { search, sort },
            searchFields: [
                { field: 'name' },
                { field: 'code' },
                { field: 'description' },
            ],
            filterFields: [
                { key: 'status', field: 'status', type: 'string' },
                { key: 'type', field: 'type', type: 'string' },
                { key: 'is_sponsored', field: 'is_sponsored', type: 'boolean' },
            ],
            sortFields: [
                { key: 'created_at', field: 'created_at' },
                { key: 'updated_at', field: 'updated_at' },
                { key: 'name', field: 'name' },
                { key: 'code', field: 'code' },
                { key: 'valid_from', field: 'valid_from' },
                { key: 'valid_until', field: 'valid_until' },
            ],
            defaultSort: { key: 'created_at', sortOrder: 'desc' },
            modelWhereType: prisma.voucher,
        });

        const selectFields = is_limited
            ? {
                id: true,
                name: true,
                code: true,
            }
            : {
                id: true,
                code: true,
                name: true,
                description: true,
                type: true,
                status: true,
                is_sponsored: true,
                valid_from: true,
                valid_until: true,
                value_type: true,
                discount_amount: true,
                percent: true,
                max_discount_amount: true,
                created_at: true,
                updated_at: true,
            };

        const [vouchers, total] = await Promise.all([
            prisma.voucher.findMany({
                skip,
                take,
                where: {
                    is_bulk: false,
                    ...where,
                },
                orderBy,
                select: selectFields,
            }),
            prisma.voucher.count({ where: { ...where, is_bulk: false } }),
        ]);

        const dataToSend = {
            pageHeader: {
                title: 'Vouchers',
                key: 'vouchers',
                showSearch: true,
                showAdd: true,
                addType: 'page', // drawer,modal,page
                showDateRangeFilter: false,
                filterBy: [
                    {
                        key: 'status',
                        label: 'Status',
                        type: 'select',
                        options: [
                            { label: 'Draft', value: 'DRAFT' },
                            { label: 'Active', value: 'ACTIVE' },
                            { label: 'Inactive', value: 'INACTIVE' },
                            { label: 'Suspended', value: 'SUSPENDED' },
                            { label: 'Expired', value: 'EXPIRED' },
                            { label: 'Redeemed', value: 'REDEEMED' },
                        ],
                    },
                    {
                        key: 'type',
                        label: 'Type',
                        type: 'select',
                        options: [
                            { label: 'Fixed Amount', value: 'FIXED_AMOUNT' },
                            { label: 'Percentage', value: 'PERCENTAGE' },
                            { label: 'Complementary', value: 'COMPLEMENTARY' },
                            { label: 'Promotional', value: 'PROMOTIONAL' },
                            { label: 'Corporate', value: 'CORPORATE' },
                            { label: 'BXGY', value: 'BXGY' },
                            { label: 'Sponsored', value: 'SPONSORED' },
                            { label: 'Gift Card', value: 'GIFT_CARD' },
                            { label: 'Discount', value: 'DISCOUNT' },
                        ],
                    },
                    {
                        key: 'is_sponsored',
                        label: 'Sponsored',
                        type: 'boolean',
                        options: [
                            { label: 'Yes', value: true },
                            { label: 'No', value: false },
                        ],
                    },
                ],
            },
            tableHeader: [
                {
                    key: 'code',
                    title: 'Code',
                    type: 'text',
                    width: 150,
                    sortable: true,
                },
                {
                    key: 'name',
                    title: 'Name',
                    type: 'text',
                    width: 200,
                    sortable: true,
                },
                {
                    key: 'type',
                    title: 'Type',
                    type: 'text',
                    width: 150,
                    sortable: false,
                },
                {
                    key: 'status',
                    title: 'Status',
                    type: 'text',
                    width: 120,
                    sortable: false,
                },
                {
                    key: 'value_type',
                    title: 'Value Type',
                    type: 'text',
                    width: 150,
                    sortable: false,
                },
                {
                    key: 'valid_from',
                    title: 'Valid From',
                    type: 'date',
                    width: 150,
                    sortable: true,
                },
                {
                    key: 'valid_until',
                    title: 'Valid Until',
                    type: 'date',
                    width: 150,
                    sortable: true,
                },
                {
                    key: 'is_sponsored',
                    title: 'Sponsored',
                    type: 'boolean',
                    width: 100,
                    sortable: false,
                },
                {
                    key: 'created_at',
                    title: 'Created At',
                    type: 'date',
                    width: 150,
                    sortable: true,
                },
                {
                    key: 'updated_at',
                    title: 'Updated At',
                    type: 'date',
                    width: 150,
                    sortable: true,
                },
            ],
            data: vouchers,
        };

        return { vouchers: dataToSend, total };
    }

    async getVoucherById(id: number) {
        const voucher = await prisma.voucher.findFirst({
            where: { id, is_deleted: false },
            include: {
                voucherUsageLimit: true,
                voucherApplicabilities: true,
                voucherProducts: true
            },
        });

        if (!voucher) {
            throw new Error('Voucher not found');
        }

        return voucher;
    }

    async createVoucher(payload: VoucherPayload, organization_id: string) {
        return await prisma.$transaction(async tx => {
            const {
                code,
                name,
                description,
                type,
                status = "DRAFT",
                valid_from,
                valid_until,
                time_start,
                time_end,
                value_type,
                applies_to,
                discount_amount,
                currency_id,
                min_transaction_amount,
                percent,
                max_discount_amount,
                free_ticket_quantity,
                max_free_tickets_txn,
                free_ticket_type_id,
                free_ticket_class_id,
                buy_quantity,
                get_quantity,
                max_free_tickets,
                bogo_type,
                bogo_ticket_type_id,
                bogo_ticket_class_id,
                custom_discount_percent,
                valid_days,
                blackout_dates,
                applicability,
                product_ids,
                usage_limits,
                sponsors,
                notifications,
                bank_offer_ids
            } = payload;

            // 1️ CHECK DUPLICATE CODE
            const duplicate = await tx.voucher.findFirst({ where: { code } });
            if (duplicate) throw new Error("Voucher code already exists");

            // 2️ CREATE MAIN VOUCHER
            const voucher = await tx.voucher.create({
                data: {
                    code,
                    name,
                    description,
                    type,
                    status,
                    is_sponsored: type === "SPONSORED",
                    valid_from: new Date(valid_from),
                    valid_until: new Date(valid_until),
                    time_start: time_start ? new Date(time_start) : null,
                    time_end: time_end ? new Date(time_end) : null,
                    value_type: value_type ?? null,
                    applies_to: applies_to ?? null,

                    // VALUES
                    discount_amount: toDecimal(discount_amount),
                    currency_id: currency_id ?? null,
                    min_transaction_amount: toDecimal(min_transaction_amount),
                    percent: toDecimal(percent),
                    max_discount_amount: toDecimal(max_discount_amount),

                    // FREE TICKET
                    free_ticket_quantity: free_ticket_quantity ?? null,
                    max_free_tickets_txn: max_free_tickets_txn ?? null,
                    free_ticket_type_id: free_ticket_type_id ?? null,
                    free_ticket_class_id: free_ticket_class_id ?? null,

                    // BOGO
                    buy_quantity: buy_quantity ?? null,
                    get_quantity: get_quantity ?? null,
                    max_free_tickets: max_free_tickets ?? null,
                    bogo_type: bogo_type ?? null,
                    bogo_ticket_type_id: bogo_ticket_type_id ?? null,
                    bogo_ticket_class_id: bogo_ticket_class_id ?? null,
                    custom_discount_percent: custom_discount_percent ?? null
                }
            });

            const voucherId = voucher.id;

            // 3️ APPLICABILITY
            if (applicability?.length) {
                await tx.voucher_applicability_scope.createMany({
                    data: applicability.map(a => ({
                        voucher_id: voucherId,
                        organization_id,
                        business_unit_id: a.business_unit_id ?? null,
                        location_id: a.location_id ?? null,
                        sub_location_id: a.sub_location_id ?? null,
                        sale_channel_type_id: a.sale_channel_type_id
                    }))
                });
            }

            // 4️ USAGE LIMITS
            await tx.voucher_usage_limit.create({
                data: {
                    voucher_id: voucherId,
                    usage_type: usage_limits.usage_type,
                    max_redemptions: usage_limits.max_redemptions,
                    max_redemptions_per_txn: usage_limits.max_redemptions_per_txn,
                    max_redemptions_per_day: usage_limits.max_redemptions_per_day,
                    max_redemptions_per_week: usage_limits.max_redemptions_per_week,
                    max_redemptions_per_month: usage_limits.max_redemptions_per_month,
                    max_redemptions_per_year: usage_limits.max_redemptions_per_year,
                    max_redemptions_per_user: usage_limits.max_redemptions_per_user,
                    max_amount_per_redemption: toDecimal(usage_limits.max_amount_per_redemption),
                    max_tickets_per_redemption: usage_limits.max_tickets_per_redemption,
                    allow_partial_redemption: usage_limits.allow_partial_redemption ?? false,
                    combinable_with_offers: usage_limits.combinable_with_offers ?? false,
                    combinable_with_bank_offers: usage_limits.combinable_with_bank_offers ?? false
                }
            });

            // 5️ VALID DAYS
            if (valid_days?.length) {
                await tx.voucher_valid_days.createMany({
                    data: valid_days.map(day => ({
                        voucher_id: voucherId,
                        day
                    }))
                });
            }

            // 6️ BLACKOUT DATES
            if (blackout_dates?.length) {
                await tx.voucher_blackout_dates.createMany({
                    data: blackout_dates.map(d => ({
                        voucher_id: voucherId,
                        date: new Date(d)
                    }))
                });
            }

            // 7️ PRODUCTS
            if (product_ids?.length) {
                await tx.voucher_products.createMany({
                    data: product_ids.map(pid => ({
                        voucher_id: voucherId,
                        product_id: pid
                    }))
                });
            }

            // 8️ SPONSORS
            if (sponsors?.length) {
                await tx.voucher_sponsors.createMany({
                    data: sponsors.map(s => ({
                        voucher_id: voucherId,
                        name: s.name,
                        logo_url: s.logo_url,
                        contact_person: s.contact_person,
                        contact_number: s.contact_number,
                        contact_email: s.contact_email,
                        type: s.type,
                        sponsor_contribution: toDecimal(s.sponsor_contribution),
                        invoice_number: s.invoice_number,
                        remarks: s.remarks,
                        terms_conditions: s.terms_conditions
                    }))
                });
            }

            // 9️ NOTIFICATIONS
            if (notifications) {
                await tx.voucher_notification.create({
                    data: {
                        voucher_id: voucherId,
                        send_email: notifications.send_email,
                        send_sms: notifications.send_sms,
                        email_template_id: notifications.email_template_id,
                        sms_template_id: notifications.sms_template_id,
                        schedule_at: notifications.schedule_at
                            ? new Date(notifications.schedule_at)
                            : null,
                        status: notifications.status ?? "PENDING"
                    }
                });
            }

            // 🔟 BANK OFFERS
            if (bank_offer_ids?.length) {
                await tx.voucher_bank_offer.createMany({
                    data: bank_offer_ids.map(id => ({
                        voucher_id: voucherId,
                        bank_offer_id: id
                    }))
                });
            }

            return voucher;
        });
    }

    async updateVoucher(id: number, payload: UpdateVoucherPayload) {
        const existingVoucher = await prisma.voucher.findFirst({
            where: { id },
        });

        if (!existingVoucher) {
            throw new Error('Voucher not found');
        }

        // Check for duplicate code if code is being updated
        if (payload.code !== undefined && payload.code !== existingVoucher.code) {
            const duplicateCode = await prisma.voucher.findFirst({
                where: {
                    id: { not: id },
                    code: payload.code,
                },
            });

            if (duplicateCode) {
                throw new Error('Voucher code already exists');
            }
        }

        const updateData: any = {};

        if (payload.code !== undefined) {
            updateData.code = payload.code;
        }
        if (payload.name !== undefined) {
            updateData.name = payload.name;
        }
        if (payload.description !== undefined) {
            updateData.description = payload.description ?? null;
        }
        if (payload.type !== undefined) {
            updateData.type = payload.type as $Enums.VoucherType;
        }
        if (payload.status !== undefined) {
            updateData.status = payload.status as $Enums.VoucherStatus;
        }
        if (payload.valid_from !== undefined) {
            updateData.valid_from = new Date(payload.valid_from);
        }
        if (payload.valid_until !== undefined) {
            updateData.valid_until = new Date(payload.valid_until);
        }
        if (payload.time_start !== undefined) {
            updateData.time_start = payload.time_start ? new Date(payload.time_start) : null;
        }
        if (payload.time_end !== undefined) {
            updateData.time_end = payload.time_end ? new Date(payload.time_end) : null;
        }
        if (payload.value_type !== undefined) {
            updateData.value_type = payload.value_type as $Enums.VoucherValueType;
        }
        if (payload.applies_to !== undefined) {
            updateData.applies_to = payload.applies_to ? (payload.applies_to as $Enums.FreeTicketApplyTo) : null;
        }
        if (payload.discount_amount !== undefined) {
            updateData.discount_amount = toDecimal(payload.discount_amount);
        }
        if (payload.currency_id !== undefined) {
            updateData.currency_id = payload.currency_id ?? null;
        }
        if (payload.min_transaction_amount !== undefined) {
            updateData.min_transaction_amount = toDecimal(payload.min_transaction_amount);
        }
        if (payload.percent !== undefined) {
            updateData.percent = toDecimal(payload.percent);
        }
        if (payload.max_discount_amount !== undefined) {
            updateData.max_discount_amount = toDecimal(payload.max_discount_amount);
        }
        if (payload.free_ticket_quantity !== undefined) {
            updateData.free_ticket_quantity = payload.free_ticket_quantity ?? null;
        }
        if (payload.max_free_tickets_txn !== undefined) {
            updateData.max_free_tickets_txn = payload.max_free_tickets_txn ?? null;
        }
        if (payload.free_ticket_type_id !== undefined) {
            updateData.free_ticket_type_id = payload.free_ticket_type_id ?? null;
        }
        if (payload.free_ticket_class_id !== undefined) {
            updateData.free_ticket_class_id = payload.free_ticket_class_id ?? null;
        }
        if (payload.buy_quantity !== undefined) {
            updateData.buy_quantity = payload.buy_quantity ?? null;
        }
        if (payload.get_quantity !== undefined) {
            updateData.get_quantity = payload.get_quantity ?? null;
        }
        if (payload.max_free_tickets !== undefined) {
            updateData.max_free_tickets = payload.max_free_tickets ?? null;
        }
        if (payload.bogo_type !== undefined) {
            updateData.bogo_type = payload.bogo_type ? (payload.bogo_type as $Enums.BogoType) : null;
        }
        if (payload.custom_discount_percent !== undefined) {
            updateData.custom_discount_percent = payload.custom_discount_percent ?? null;
        }

        const updatedVoucher = await prisma.voucher.update({
            where: { id },
            data: updateData,
        });

        return updatedVoucher;
    }

    async deleteVoucher(id: number) {
        const existingVoucher = await prisma.voucher.findFirst({
            where: { id },
        });

        if (!existingVoucher) {
            throw new Error('Voucher not found');
        }

        // Note: Voucher model doesn't have is_deleted field, so we'll set status to INACTIVE
        const deletedVoucher = await prisma.voucher.update({
            where: { id },
            data: {
                is_active: false,
                is_deleted: true,
            },
        });

        return deletedVoucher;
    }

    async validateVoucher(payload: any) {
        const { code } = payload;

        const voucher = await prisma.voucher.findFirst({
            where: { code, is_deleted: false },
        });

        if (!voucher) throw new Error("Invalid voucher code");

        // TODO: your rules:
        // - date/time validity
        // - usage limits
        // - blackout days
        // - applicability
        // - product restrictions

        return {
            valid: true,
            message: "Voucher is valid",
            voucher
        };
    }

    async redeemVoucher(payload: any) {
        const { voucher_id, transaction_id, customer_id, amount, quantity, channel_type_id } = payload;

        const redemption = await prisma.voucher_redemption.create({
            data: {
                voucher_id,
                transaction_id,
                channel_type_id,
                customer_id,
                redeemed_amount: amount,
                redeemed_quantity: quantity,
                status: "COMPLETED"
            }
        });

        return redemption;
    }

    async createBulkVouchers(payload: any) {
        const { sets, prefix = "BULK" } = payload;

        const bulk_id = randomUUID();

        const createdVouchers: any[] = [];

        for (const set of sets) {
            const { count, config } = set;

            for (let i = 0; i < count; i++) {
                const code = `${prefix}-${bulk_id.slice(0, 6).toUpperCase()}-${i + 1}`;

                const voucher = await prisma.voucher.create({
                    data: {
                        ...config,
                        code,
                        is_bulk: true,
                        bulk_id,
                        status: "DRAFT",
                        valid_from: new Date(config.valid_from),
                        valid_until: new Date(config.valid_until),
                        time_start: config.time_start ? new Date(config.time_start) : null,
                        time_end: config.time_end ? new Date(config.time_end) : null,
                        discount_amount: toDecimal(config.discount_amount),
                        min_transaction_amount: toDecimal(config.min_transaction_amount),
                        percent: toDecimal(config.percent),
                        max_discount_amount: toDecimal(config.max_discount_amount),
                    }
                });

                createdVouchers.push(voucher);
            }
        }

        return {
            bulk_id,
            total_created: createdVouchers.length,
            vouchers: createdVouchers
        };
    }

    async getBulkVouchers() {
        const groups = await prisma.voucher.groupBy({
            by: ["bulk_id"],
            where: { is_bulk: true, is_deleted: false },
            _count: { id: true },
            orderBy: { bulk_id: "desc" }
        });

        return groups.map(g => ({
            bulk_id: g.bulk_id,
            total: g._count.id
        }));
    }

    async getBulkVouchersByGroup(bulk_id: string) {
        return prisma.voucher.findMany({
            where: { bulk_id, is_deleted: false },
            orderBy: { id: "asc" }
        });
    }

    async updateBulkVouchersByGroup(bulk_id: string, payload: BulkVoucherUpdatePayload) {
        return prisma.voucher.updateMany({
            where: { bulk_id, is_deleted: false },
            data: {
                name: payload.name,
                description: payload.description,

                status: payload.status,
                type: payload.type,
                is_sponsored: payload.is_sponsored,
                value_type: payload.value_type,
                applies_to: payload.applies_to,
                bogo_type: payload.bogo_type,

                valid_from: payload.valid_from ? new Date(payload.valid_from) : undefined,
                valid_until: payload.valid_until ? new Date(payload.valid_until) : undefined,
                time_start: payload.time_start ? new Date(payload.time_start) : null,
                time_end: payload.time_end ? new Date(payload.time_end) : null,

                discount_amount: payload.discount_amount !== undefined ? toDecimal(payload.discount_amount) : undefined,
                min_transaction_amount: payload.min_transaction_amount !== undefined ? toDecimal(payload.min_transaction_amount) : undefined,
                percent: payload.percent !== undefined ? toDecimal(payload.percent) : undefined,
                max_discount_amount: payload.max_discount_amount !== undefined ? toDecimal(payload.max_discount_amount) : undefined,

                free_ticket_quantity: payload.free_ticket_quantity ?? undefined,
                max_free_tickets_txn: payload.max_free_tickets_txn ?? undefined,
                buy_quantity: payload.buy_quantity ?? undefined,
                get_quantity: payload.get_quantity ?? undefined,
                max_free_tickets: payload.max_free_tickets ?? undefined,

                custom_discount_percent: payload.custom_discount_percent ?? undefined
            }
        });
    }

    async deleteBulkVouchersByGroup(bulk_id: string) {
        return prisma.voucher.updateMany({
            where: { bulk_id },
            data: {
                is_deleted: true,
                is_active: false
            }
        });
    }
}
