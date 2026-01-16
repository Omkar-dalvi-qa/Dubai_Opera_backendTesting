import { $Enums } from '@prisma/client';

export type VoucherType =
  | 'FIXED_AMOUNT'
  | 'PERCENTAGE'
  | 'COMPLEMENTARY'
  | 'PROMOTIONAL'
  | 'CORPORATE'
  | 'BXGY'
  | 'SPONSORED'
  | 'GIFT_CARD'
  | 'BANK_OFFER';

export type VoucherStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'EXPIRED' | 'REDEEMED';

export type ValueType = 'FIXED_AMOUNT' | 'PERCENTAGE' | 'COMPLEMENTARY' | 'BXGY';

export type BogoType = 'SAME_TYPE' | 'SAME_CLASS' | 'ANY' | 'SPECIFIC';

export type FreeTicketApplyTo = 'LOWEST_PRICED' | 'HIGHEST_PRICED' | 'SPECIFIC_TYPE';

export type DayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export interface VoucherPromotion {
  id: number;
  code: string;
  name: string;
  description: string | null;
  voucher_type: VoucherType;
  voucher_status: VoucherStatus;
  is_sponsored: boolean;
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
  ticket_type_id?: number | null;
  ticket_class_id?: number | null;
  sale_channel_id?: number | null;
}

export interface UsageLimits {
  max_redemptions?: number | null;
  max_redemptions_per_day?: number | null;
  max_redemptions_per_week?: number | null;
  max_redemptions_per_month?: number | null;
  max_redemptions_per_year?: number | null;
  max_redemptions_per_user?: number | null;
  min_amount_per_redemption?: number | null;
  min_tickets_per_redemption?: number | null;
  allow_partial_redemption?: boolean;
  combinable_with_offers?: boolean;
  combinable_with_bank_offers?: boolean;
}

export interface Sponsor {
  name: string;
  logo_url?: string | null;
  contact_person?: string | null;
  contact_number?: string | null;
  contact_email?: string | null;
  type?: string | null;
  sponsor_contribution?: string | null;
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
  bank_id: number | null;
  card_networks?: number[] | null;
  bin_range_ids?: number[] | null;
}

export interface CreateVoucherPromotionPayload {
  // Basic Details
  code: string;
  name: string;
  description?: string | null;
  voucher_status: VoucherStatus;
  voucher_type: VoucherType;
  start_date: string;
  start_time: string;
  end_date: string;
  end_time: string;
  valid_days?: DayOfWeek[];
  blackout_dates?: string[];

  // Value Settings
  value_type: ValueType;

  // FIXED_AMOUNT
  discount_amount?: string | number | null;
  min_transaction_amount?: string | number | null;

  // PERCENTAGE
  percent?: string | number | null;
  max_discount_amount?: string | number | null;

  // COMPLEMENTARY (Free Ticket)
  ticket_quantity?: number | null;
  max_free_tickets_txn?: number | null;
  ticket_type_id?: number | null;
  ticket_class_id?: number | null;
  applies_to?: FreeTicketApplyTo | null;

  // BXGY (Buy X Get Y)
  buy_quantity?: number | null;
  get_quantity?: number | null;
  max_free_tickets?: number | null;
  bogo_type?: BogoType | null;
  bogo_ticket_type_id?: number | null;
  bogo_ticket_class_id?: number | null;
  custom_discount_percent?: number | null;

  // Applicability
  applicability?: ApplicabilityRule[];

  // Usage Limits
  usage_limits: UsageLimits;

  // Sponsors
  sponsors?: Sponsor[];

  // Notifications
  notifications?: NotificationSettings;

  // Bank Offers
  bank_offers?: BankOfferDetails[];


  // Sponsored flag
  is_sponsored?: boolean;
  business_unit_id: number;
}

export interface UpdateVoucherPromotionPayload extends Partial<CreateVoucherPromotionPayload> { }
