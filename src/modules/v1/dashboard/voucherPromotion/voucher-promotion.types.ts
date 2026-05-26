import { $Enums } from '@prisma/client';

/** Prisma `VoucherType` — amount discount, BXGY, or bank-linked offer. */
export type VoucherType = 'AMOUNT' | 'BXGY' | 'BANK_OFFER';

/** Prisma `VoucherValueType` — only used when `voucher_type` is AMOUNT. */
export type VoucherValueType = 'FIXED_AMOUNT' | 'PERCENTAGE';

export type VoucherStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'EXPIRED';

/** Prisma `BogoType` for BXGY vouchers. */
export type BogoType = 'AMOUNT' | 'QUANTITY';

export type DayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export interface VoucherPromotion {
  id: number;
  code: string;
  name: string;
  description: string | null;
  voucher_type: VoucherType;
  voucher_status: VoucherStatus;
  business_unit_id: number | null;
  is_price_card_based: boolean;
  valid_from: Date;
  valid_until: Date;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllVoucherPromotionsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  voucher_status?: VoucherStatus | null;
  voucher_type?: VoucherType | null;
}

export interface ApplicabilityRule {
  business_unit_id?: number | null;
  product_id?: number | null;
  /** Optional unless the voucher has `is_price_card_based` true (then required on every rule). */
  ticket_type_id?: number | null;
  ticket_class_id?: number | null;
  /** Optional unless the voucher has `is_price_card_based` true (then required on every rule). */
  price_card_id?: number | null;
  /** Sale channel id (alias: `sale_channel_type_id` in some clients). */
  sale_channel_id?: number | null;
  sale_channel_type_id?: number | null;
}

/** Maps to redemption caps + `min_cart_items` on `voucher`. */
export interface UsageLimits {
  max_redemptions?: number | null;
  /** Maximum distinct transactions (checkouts) this voucher can be applied on. */
  max_transactions?: number | null;
  max_redemptions_per_day?: number | null;
  max_redemptions_per_week?: number | null;
  max_redemptions_per_month?: number | null;
  max_redemptions_per_year?: number | null;
  max_redemptions_per_user?: number | null;
  /** Stored as `voucher.min_cart_items`. */
  min_tickets_per_redemption?: number | null;
}

/** Per-schedule redemption cap for EVENT vouchers (`voucher_schedule_usage`). */
export interface VoucherScheduleUsageRule {
  product_id: number;
  schedule_id: number;
  max_redemptions?: number | null;
}

export interface EventScheduleOption {
  product_id: number;
  product_name: string;
  schedule_id: number;
  schedule_name: string | null;
  start_datetime: string | null;
  end_datetime: string | null;
}

export interface Sponsor {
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
}

export interface NotificationSettings {
  send_email: boolean;
  send_sms: boolean;
  email_template_id?: string | null;
  sms_template_id?: string | null;
  schedule_at?: string | null;
  status?: $Enums.NotificationStatus;
}

export interface BankOfferDetails {
  bank_id: number;
  card_networks?: number[] | null;
  bin_range_ids?: number[] | null;
}

export interface CreateVoucherPromotionPayload {
  code: string;
  name: string;
  description?: string | null;
  voucher_status: VoucherStatus;
  /** Prefer `AMOUNT` | `BXGY` | `BANK_OFFER`. Legacy discount labels are normalized in the service. */
  voucher_type: VoucherType | string;
  start_date: string;
  start_time?: string | null;
  end_date: string;
  end_time?: string | null;
  valid_days?: DayOfWeek[];
  blackout_dates?: string[];

  business_unit_id?: number | null;

  /** SINGLE = applicability rules; EVENT = multi-event pricing. */
  product_type?: 'SINGLE' | 'EVENT' | string;

  /** EVENT vouchers: linked event product ids (also mapped to applicability when empty). */
  product_ids?: number[];

  /** When true, each applicability rule must include `price_card_id`. */
  is_price_card_based?: boolean;

  /** Required when `voucher_type` is AMOUNT (after normalization). Ignored for BXGY / BANK_OFFER. */
  value_type?: VoucherValueType | string | null;
  /** Single discount field: fixed currency amount or percentage, depending on `value_type`. */
  value?: string | number | null;
  /** Legacy: same as `value` when `value_type` is FIXED_AMOUNT. */
  discount_amount?: string | number | null;
  /** Legacy: same as `value` when `value_type` is PERCENTAGE. */
  percent?: string | number | null;

  min_transaction_amount?: string | number | null;
  min_cart_items?: number | null;
  max_discount_amount?: string | number | null;

  buy_quantity?: number | null;
  get_quantity?: number | null;
  bxgy_type?: BogoType | string | null;

  applicability?: ApplicabilityRule[];

  usage_limits: UsageLimits;

  /** EVENT vouchers: max redemptions per event schedule. */
  schedule_usage?: VoucherScheduleUsageRule[];

  sponsors?: Sponsor[];

  notifications?: NotificationSettings;

  bank_offers?: BankOfferDetails[];
}

export interface CreateVoucherPromotionPayloadForDet {
  code: string;
  name: string;
  description?: string | null;
  start_date: string;
  start_time?: string | null;
  end_date: string;
  end_time?: string | null;
  valid_days?: DayOfWeek[];
  business_unit_id?: number | null;
  is_price_card_based?: boolean;
  price_card_id: number;
  product_id: number;
}

export interface UpdateVoucherPromotionPayload extends Partial<CreateVoucherPromotionPayload> {}

/** Body for `POST .../validate-price-card-applicability` (price-card-based vouchers only). */
export interface ValidatePriceCardApplicabilityPayload {
  price_card_id: number;
  ticket_class_ids: number[];
  ticket_type_ids: number[];
}
