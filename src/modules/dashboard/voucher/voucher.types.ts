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

    type: $Enums.VoucherType;
    status?: $Enums.VoucherStatus;

    valid_from: string | Date;
    valid_until: string | Date;

    time_start?: string | Date | null;
    time_end?: string | Date | null;

    value_type?: $Enums.VoucherValueType | null;
    applies_to?: $Enums.FreeTicketApplyTo | null;

    // FIXED AMOUNT
    discount_amount?: string | number | null;
    currency_id?: string | null;
    min_transaction_amount?: string | number | null;

    // PERCENTAGE
    percent?: string | number | null;
    max_discount_amount?: string | number | null;

    // FREE TICKET
    free_ticket_quantity?: number | null;
    max_free_tickets_txn?: number | null;
    free_ticket_type_id?: string | null;
    free_ticket_class_id?: string | null;

    // BOGO
    buy_quantity?: number | null;
    get_quantity?: number | null;
    max_free_tickets?: number | null;
    bogo_type?: $Enums.BogoType | null;
    bogo_ticket_type_id?: string | null;
    bogo_ticket_class_id?: string | null;
    custom_discount_percent?: number | null;

    // VALID DAYS
    valid_days?: $Enums.DayOfWeek[];

    // BLACKOUT DATES
    blackout_dates?: string[];

    // APPLICABILITY
    applicability: {
        organization_id: string;
        business_unit_id?: string | null;
        location_id?: string | null;
        sub_location_id?: string | null;
        sale_channel_type_id: string;
    }[];

    // PRODUCTS
    product_ids?: number[];

    // USAGE LIMIT
    usage_limits: {
        usage_type: $Enums.UsageType;
        max_redemptions?: number | null;
        max_redemptions_per_txn?: number | null;
        max_redemptions_per_day?: number | null;
        max_redemptions_per_week?: number | null;
        max_redemptions_per_month?: number | null;
        max_redemptions_per_year?: number | null;
        max_redemptions_per_user?: number | null;
        max_amount_per_redemption?: string | number | null;
        max_tickets_per_redemption?: number | null;
        allow_partial_redemption?: boolean;
        combinable_with_offers?: boolean;
        combinable_with_bank_offers?: boolean;
    };

    // SPONSORS
    sponsors?: {
        name: string;
        logo_url?: string | null;
        contact_person?: string | null;
        contact_number?: string | null;
        contact_email?: string | null;
        type?: string | null;
        sponsor_contribution?: string | number | null;
        invoice_number?: string | null;
        remarks?: string | null;
        terms_conditions?: string | null;
    }[];

    // NOTIFICATIONS
    notifications?: {
        send_email: boolean;
        send_sms: boolean;
        email_template_id?: string | null;
        sms_template_id?: string | null;
        schedule_at?: string | Date | null;
        status?: $Enums.NotificationStatus;
    };

    // BANK OFFERS
    bank_offer_ids?: string[];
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