import { $Enums } from "@prisma/client";

export interface Voucher {
    id: number;
    code: string;
    name: string;
    description: string | null;
    type: string;
    status: string;
    is_sponsored: boolean;
    valid_from: Date;
    valid_until: Date;
    time_start: Date | null;
    time_end: Date | null;
    value_type: string;
    applies_to: string | null;
    discount_amount: string | null;
    currency_id: string | null;
    min_transaction_amount: string | null;
    percent: string | null;
    max_discount_amount: string | null;
    free_ticket_quantity: number | null;
    max_free_tickets_txn: number | null;
    free_ticket_type_id: string | null;
    free_ticket_class_id: string | null;
    buy_quantity: number | null;
    get_quantity: number | null;
    max_free_tickets: number | null;
    bogo_type: string | null;
    custom_discount_percent: number | null;
    created_at: Date;
    updated_at: Date;
}

export interface GetAllVouchersParams {
    page: number;
    limit: number;
    search: string;
    is_all: boolean;
    sort: string;
    is_limited: boolean;
}

export interface VoucherPayload {
    code: string;
    name: string;
    description?: string | null;
    type: string;
    status?: string;
    is_sponsored?: boolean;
    valid_from: Date | string;
    valid_until: Date | string;
    time_start?: Date | string | null;
    time_end?: Date | string | null;
    value_type: string;
    applies_to?: string | null;
    discount_amount?: string | number | null;
    currency_id?: string | null;
    min_transaction_amount?: string | number | null;
    percent?: string | number | null;
    max_discount_amount?: string | number | null;
    free_ticket_quantity?: number | null;
    max_free_tickets_txn?: number | null;
    free_ticket_type_id?: string | null;
    free_ticket_class_id?: string | null;
    buy_quantity?: number | null;
    get_quantity?: number | null;
    max_free_tickets?: number | null;
    bogo_type?: string | null;
    custom_discount_percent?: number | null;
}

export type UpdateVoucherPayload = Partial<VoucherPayload>;


export interface BulkVoucherUpdatePayload {
    name?: string;
    description?: string | null;
    status?: $Enums.VoucherStatus;
    type?: $Enums.VoucherType;
    is_sponsored?: boolean;

    valid_from?: Date | string;
    valid_until?: Date | string;
    time_start?: Date | string | null;
    time_end?: Date | string | null;

    value_type?: $Enums.VoucherValueType;
    applies_to?: $Enums.FreeTicketApplyTo | null;

    discount_amount?: string | number | null;
    min_transaction_amount?: string | number | null;
    percent?: string | number | null;
    max_discount_amount?: string | number | null;

    free_ticket_quantity?: number | null;
    max_free_tickets_txn?: number | null;

    buy_quantity?: number | null;
    get_quantity?: number | null;
    max_free_tickets?: number | null;

    bogo_type?: $Enums.BogoType | null;
    custom_discount_percent?: number | null;
}