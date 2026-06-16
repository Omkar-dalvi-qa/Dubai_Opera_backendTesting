export type CloseShiftEventSummary = {
  event_id: number;
  event_name: string;
  tickets_booked: number;
  addons_sold: number;
  event_sales_total: number;
};

export type CloseShiftProductSale = {
  product_type: string;
  product_id: number;
  product_name: string;
  quantity: number;
  total_amount: number;
  addons_sold: number;
  addon_sales_total: number;
};

export type CloseShiftProductAddonLine = {
  order_number: string | null;
  parent_product_type: string;
  parent_product_name: string;
  addon_name: string;
  quantity: number;
  total_amount: number;
};

export type CloseShiftPaymentModeSummary = {
  payment_mode_name: string;
  payment_mode_code: string | null;
  transaction_count: number;
  total_amount: number;
};

export type CloseShiftSwapLine = {
  order_number: string | null;
  product_name: string | null;
  seat_detail: string | null;
  amount: number;
  payment_mode_name: string | null;
  occurred_at: string;
};

export type CloseShiftCancellationLine = {
  order_number: string | null;
  product_name: string | null;
  seat_detail: string | null;
  quantity: number;
  refund_amount: number;
  cancellation_type: 'PARTIAL' | 'FULL';
  occurred_at: string;
};

export type CloseShiftVoucherLine = {
  order_number: string | null;
  voucher_code: string;
  voucher_name: string | null;
  discount_amount: number;
  product_name: string | null;
  occurred_at: string;
};

export type CloseShiftGiftCardLine = {
  activity_type: 'PURCHASE' | 'REDEMPTION' | 'RECHARGE' | 'OTHER';
  order_number: string | null;
  product_name: string | null;
  card_number: string | null;
  amount: number;
  occurred_at: string;
};

export type CloseShiftTotals = {
  tickets_booked: number;
  addons_sold: number;
  sales_amount: number;
  refunds_amount: number;
  voids_amount: number;
  swaps_count: number;
  cancellations_count: number;
  vouchers_applied: number;
  gift_card_purchases: number;
  gift_card_redemptions: number;
};

export type CloseShiftUserReport = {
  session_id: number;
  session_code: string;
  organization_name: string;
  location_name: string;
  station_name: string;
  station_code: string | null;
  cashier_name: string;
  opening_time: string;
  closing_time: string;
  opening_balance_total: number;
  currency_code: string;
  currency_symbol: string | null;
  events: CloseShiftEventSummary[];
  product_sales: CloseShiftProductSale[];
  product_addons: CloseShiftProductAddonLine[];
  payment_modes: CloseShiftPaymentModeSummary[];
  swaps: CloseShiftSwapLine[];
  cancellations: CloseShiftCancellationLine[];
  vouchers: CloseShiftVoucherLine[];
  gift_cards: CloseShiftGiftCardLine[];
  totals: CloseShiftTotals;
};
