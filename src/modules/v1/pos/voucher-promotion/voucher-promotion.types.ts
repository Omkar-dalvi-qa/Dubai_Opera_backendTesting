export interface BankListItem {
  id: number;
  name: string;
}

export interface GetOffersParams {
  reservation_id: string;
}

/** Body for POST /offers/by-bank-card — BIN + last 4 used like apply voucher (123456xxxx1234). */
export interface GetOffersByBankCardParams {
  bank_id: number;
  card_first6: string;
  card_last4: string;
}

export interface ProductApplicability {
  product_id: number | null;
  product_name?: string | null;
  ticket_class_id: number | null;
  ticket_class_name?: string | null;
  ticket_type_id: number | null;
  ticket_type_name?: string | null;
  business_unit_id: number | null;
  sale_channel_type_id: number | null;
  sale_channel_type_name?: string | null;
  sale_channel_type_code?: string | null;
  price_card_id?: number | null;
  price_card_name?: string | null;
}

export interface Offer {
  voucher_id: number;
  code: string;
  name: string;
  description: string | null;
  voucher_type: string;
  voucher_status: string;
  discount_amount: string | null;
  percent: string | null;
  max_discount_amount: string | null;
  min_transaction_amount: string | null;
  valid_from: Date;
  valid_until: Date;
  time_start: Date | null;
  time_end: Date | null;
  value_type: string | null;
  /** BXGY only — mirrors `voucher.bxgy_type`. */
  bxgy_type?: string | null;
  /** BXGY only — buy N. */
  buy_quantity?: number | null;
  /** BXGY only — get M. */
  get_quantity?: number | null;
  /** When true, line pricing comes from the price card; `value` / `value_type` may be null. */
  is_price_card_based?: boolean;
  is_sponsored: boolean;
  applicability: ProductApplicability[];
  valid_days: string[]; // Array of valid days (e.g., ['MON', 'TUE', 'WED'])
  current_day: string | null; // Current day of the week (e.g., 'MON')
  /** Linked banks for BANK_OFFER vouchers; empty for other types or when none. */
  bank_ids: number[];
}

export interface ApplyVoucherPayload {
  reservation_id: string;
  voucher_id?: number;
  voucher_code?: string;
  card_number?: string; // Format: "123456xxxx1234" for bank offers
  /** Required with card_first6 / card_last4 for BANK_OFFER — re-validated via getOffersByBankAndCard rules */
  bank_id?: number;
  card_first6?: string;
  card_last4?: string;
}

export interface ApplyVoucherResponse {
  success: boolean;
  message: string;
  discount_details: {
    discount_amount: number;
    value_type: string;
    discount_basis: string; // 'FIXED_AMOUNT' | 'PERCENTAGE' | 'BXGY' | 'PRICE_CARD' | ...
    original_amount: number;
    discounted_amount: number;
    percentage?: number;
    fixed_amount?: number;
    max_discount_cap?: number;
    min_transaction_amount?: number;
  };
  voucher_info: {
    voucher_id: number;
    voucher_code: string;
    voucher_name: string;
    /** When true, discount is applied via price card line repricing; headline discount amount may be zero. */
    is_price_card_based: boolean;
  };
  reservation_info: {
    reservation_id: string;
    sub_total: number;
    tax_amount: number;
    discount_amount: number;
    grand_total: number;
  };
}

export interface RemoveVoucherPayload {
  reservation_id: string;
}

export interface RemoveVoucherResponse {
  success: boolean;
  message: string;
  reservation_info: {
    reservation_id: string;
    sub_total: number;
    tax_amount: number;
    discount_amount: number;
    grand_total: number;
  };
  removed_voucher: {
    voucher_id: number;
    voucher_code: string;
    voucher_name: string;
    discount_amount: number;
  };
}
