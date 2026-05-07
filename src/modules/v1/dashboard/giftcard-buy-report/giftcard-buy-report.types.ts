export type GiftCardBuyReportQuery = {
  business_unit_id?: number;
  user_id?: number;
  search?: string;
  limit?: number;
  page?: number;
  sort?: string;
  created_at_min?: string;
  created_at_max?: string;
  is_all?: string;
};

export type GiftCardBuyReportRow = {
  transaction_id: number;
  giftcard_name: string;
  giftcard_number: string;
  giftcard_amount: number;
  giftcard_balance: number;
  transaction_date: string;
  transaction_time: string;
  customer_name: string;
  customer_email: string;
  sold_price: number;
  discount_name: string;
  discount_type: string;
  discount_amount: number;
  gross_amount: number;
  tax_amount: number;
  net_price: number;
  mode_of_payment: string;
  source: string;
  terminal_name: string;
  cashier_name: string;
  payment_notes: string;
  transaction_status: string;
};
