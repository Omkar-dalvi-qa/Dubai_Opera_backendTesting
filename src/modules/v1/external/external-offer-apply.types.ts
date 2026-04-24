/**
 * Types for `external-offer-apply.engine` (duplicated from POS voucher promotion
 * so the external module does not depend on `pos/voucher-promotion`).
 */

export interface BankListItem {
  id: number;
  name: string;
}

export interface GetOffersParams {
  reservation_id: number;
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
  /** When true, line pricing comes from the price card; `value` / `value_type` may be null. */
  is_price_card_based?: boolean;
  is_sponsored: boolean;
  applicability: ProductApplicability[];
  valid_days: string[];
  current_day: string | null;
  bank_ids: number[];
}

export interface ApplyVoucherPayload {
  reservation_id: number;
  voucher_id?: number;
  voucher_code?: string;
  card_number?: string;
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
    discount_basis: string;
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
    is_price_card_based: boolean;
  };
  reservation_info: {
    reservation_id: number;
    sub_total: number;
    tax_amount: number;
    discount_amount: number;
    grand_total: number;
  };
}

export interface RemoveVoucherPayload {
  reservation_id: number;
}

export interface RemoveVoucherResponse {
  success: boolean;
  message: string;
  reservation_info: {
    reservation_id: number;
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

export interface ExternalPreviewVoucherSyntheticPayload {
  voucher_id?: number;
  voucher_code?: string;
  organizationId: number;
  reservationItems: any[];
  reservationDate?: Date;
  bank_id?: number;
  card_first6?: string;
  card_last4?: string;
  card_number?: string;
}

export interface ExternalPreviewVoucherSyntheticResponse {
  voucher_info: ApplyVoucherResponse['voucher_info'];
  discount_details: ApplyVoucherResponse['discount_details'];
  seats: Array<{
    line_id: number;
    unit_price_before: number;
    total_price_before: number;
    discount_amount: number;
    unit_price_after: number;
    total_price_after: number;
  }>;
  sub_total_before: number;
  sub_total_after: number;
}

/** Base pricing (no voucher) for external remove-offer preview on synthetic lines. */
export interface ExternalPreviewRemoveVoucherSyntheticResponse {
  sub_total: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
  seats: Array<{
    line_id: number;
    unit_price: number;
    total_price: number;
    discount_amount: number;
  }>;
}
