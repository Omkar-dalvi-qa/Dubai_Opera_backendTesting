export interface GetOffersParams {
  reservation_id: number;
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
  is_sponsored: boolean;
}
