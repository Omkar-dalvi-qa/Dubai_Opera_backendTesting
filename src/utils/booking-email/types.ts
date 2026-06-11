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

export type GroupedAddon = {
  id: number;
  name: string;
  type: string;
  quantity: number;
  price: number;
  totalPrice: number;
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

export type GroupedEventSeatInfo = {
  seatNames: string[];
  gate_name: string | null;
};

export type GroupedEventTicketClassInfo = {
  product_class: string;
  ticket_count: number;
  seats: GroupedEventSeatInfo[];
};

export type GroupedEventProductInfo = {
  product_name: string;
  product_type: string;
  screen_name: string;
  event_thumbnail_url: string | null;
  event_start_time: string;
  total_price: number;
  ticket_classes: GroupedEventTicketClassInfo[];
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
};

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