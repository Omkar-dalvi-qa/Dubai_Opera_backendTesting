import { Decimal } from '@prisma/client/runtime/client';
import { prisma } from '../../../config/prisma';
import { GetAllVouchersParams, VoucherPayload, UpdateVoucherPayload } from './voucher.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { $Enums } from '@prisma/client';

function toDecimal(value: string | number | undefined | null) {
    if (value === undefined || value === null) {
        return null;
    }
    return new Decimal(typeof value === 'string' ? value : value.toString());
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
                where,
                orderBy,
                select: selectFields,
            }),
            prisma.voucher.count({ where }),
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

    async getVoucherById(id: number | 'new') {
        let voucher = {};
        if (id !== 'new') {
            const voucherData = await prisma.voucher.findFirst({
                where: { id: id as number },
            });

            if (!voucherData) {
                throw new Error('Voucher not found');
            }

            voucher = {
                code: voucherData.code,
                name: voucherData.name,
                description: voucherData.description,
                type: voucherData.type,
                status: voucherData.status,
                is_sponsored: voucherData.is_sponsored,
                valid_from: voucherData.valid_from,
                valid_until: voucherData.valid_until,
                time_start: voucherData.time_start,
                time_end: voucherData.time_end,
                value_type: voucherData.value_type,
                applies_to: voucherData.applies_to,
                discount_amount: voucherData.discount_amount,
                currency_id: voucherData.currency_id,
                min_transaction_amount: voucherData.min_transaction_amount,
                percent: voucherData.percent,
                max_discount_amount: voucherData.max_discount_amount,
                free_ticket_quantity: voucherData.free_ticket_quantity,
                max_free_tickets_txn: voucherData.max_free_tickets_txn,
                ticket_type_id: voucherData.ticket_type_id,
                ticket_class_id: voucherData.ticket_class_id,
                buy_quantity: voucherData.buy_quantity,
                get_quantity: voucherData.get_quantity,
                max_free_tickets: voucherData.max_free_tickets,
                bogo_type: voucherData.bogo_type,
                custom_discount_percent: voucherData.custom_discount_percent,
            };
        }

        return voucher;
    }

    async createVoucher(payload: VoucherPayload) {
        const {
            code,
            name,
            description,
            type,
            status = 'DRAFT',
            is_sponsored = false,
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
            ticket_type_id,
            ticket_class_id,
            buy_quantity,
            get_quantity,
            max_free_tickets,
            bogo_type,
            custom_discount_percent,
        } = payload;

        // Check for duplicate code
        const duplicateCode = await prisma.voucher.findFirst({
            where: { code },
        });

        if (duplicateCode) {
            throw new Error('Voucher code already exists');
        }

        const voucher = await prisma.voucher.create({
            data: {
                code,
                name,
                description: description ?? null,
                type: type as $Enums.VoucherType,
                status: status as $Enums.VoucherStatus,
                is_sponsored,
                valid_from: new Date(valid_from),
                valid_until: new Date(valid_until),
                time_start: time_start ? new Date(time_start) : null,
                time_end: time_end ? new Date(time_end) : null,
                value_type: value_type as $Enums.ValueType,
                applies_to: applies_to ? (applies_to as $Enums.FreeTicketApplyTo) : null,
                discount_amount: toDecimal(discount_amount),
                currency_id: currency_id ?? null,
                min_transaction_amount: toDecimal(min_transaction_amount),
                percent: toDecimal(percent),
                max_discount_amount: toDecimal(max_discount_amount),
                free_ticket_quantity: free_ticket_quantity ?? null,
                max_free_tickets_txn: max_free_tickets_txn ?? null,
                ticket_type_id: ticket_type_id ?? null,
                ticket_class_id: ticket_class_id ?? null,
                buy_quantity: buy_quantity ?? null,
                get_quantity: get_quantity ?? null,
                max_free_tickets: max_free_tickets ?? null,
                bogo_type: bogo_type ? (bogo_type as $Enums.BogoType) : null,
                custom_discount_percent: custom_discount_percent ?? null,
            },
        });

        return voucher;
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
        if (payload.is_sponsored !== undefined) {
            updateData.is_sponsored = payload.is_sponsored;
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
            updateData.value_type = payload.value_type as $Enums.ValueType;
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
        if (payload.ticket_type_id !== undefined) {
            updateData.ticket_type_id = payload.ticket_type_id ?? null;
        }
        if (payload.ticket_class_id !== undefined) {
            updateData.ticket_class_id = payload.ticket_class_id ?? null;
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
}
