export type EventBookingRecordEmailRow = {
  customer_name: string | null;
  order_number: string | null;
  reservation_item_id: number | null;
  customer_email: string | null;
  currency_code: string | null;
  schedule_date: Date | null;
  schedule_start: Date | null;
  product_name: string;
  product_type: string | null;
  event_organiser_name: string[];
  screen_name: string | null;
  event_thumbnail_url: string | null;
  quantity: number;
  unit_price: number;
  sub_total: number;
  tax_amount: number;
  total_price: number;
  ticket_class_name: string | null;
  seat_name: string | null;
  seat_number: string | null;
  zone_name: string | null;
  gate_name: string | null;
  tax_type_names: string[];
  tax_natures: string[];
  tax_values: number[];
  tax_amounts: number[];
  is_addon_purchased?: boolean;
  offer_applied?: boolean | null;
  offer_discount_amount?: number | null;
  payment_date?: Date | null;
};

export type Addon = {
  id: number;
  name: string;
  type: string;
  quantity: number;
  price: number;
};

// Grouped addon: merges same addon (by id) across all products
export type GroupedAddon = {
  id: number;
  name: string;
  type: string;
  quantity: number;   // sum of qty across all products
  price: number;      // unit price (same for same addon)
  totalPrice: number; // quantity * price
};

export type SingleBookingRecordEmailRow = {
  customer_name: string | null;
  order_number: string | null;
  reservation_item_id: number | null;
  customer_email: string | null;
  currency_code: string | null;
  schedule_date: Date | null;
  schedule_start: Date | null;
  product_name: string;
  product_type: string | null;
  event_organiser_name: string[];
  screen_name: string | null;
  event_thumbnail_url: string | null;
  quantity: number;
  unit_price: number;
  sub_total: number;
  tax_amount: number;
  total_price: number;
  ticket_class_name: string | null;
  tax_type_names: string[];
  tax_natures: string[];
  tax_values: number[];
  tax_amounts: number[];
  is_addon_purchased?: boolean;
  offer_applied?: boolean | null;
  offer_discount_amount?: number | null;
  payment_date?: Date | null;
};

export type GroupedEventProductInfo = {
  product_name: string;
  product_type: string;
  screen_name: string;
  event_thumbnail_url: string | null;
  product_class: string;
  event_start_time: string;
  ticket_count: number;
  seats: string[];
  total_price: number;
  // addons removed from product level — now top-level grouped
};

export type GroupedSingleProductInfo = {
  product_name: string;
  product_type: string;
  screen_name: string;
  event_thumbnail_url: string | null;
  product_class: string;
  event_start_time: string;
  doors_open_time: string;
  total_price: number;
  ticket_count: number;
  ticket_qr_url?: string;
  tnc_qr_url?: string;
  // addons removed from product level — now top-level grouped
};

// New: returned alongside product info arrays
export type BookingEmailResult<T> = {
  products: T[];
  groupedAddons: GroupedAddon[];
};

export type CashCardEmailInfo = {
  cardNumber: string;
  balance: string;
  pin: string;
  expiryDate: string;
  name: string;
};