export type CustomerModuleHealthResponse = {
  module: 'customer';
  status: string;
};

export type CustomerBookingHistoryRecord = {
  id: number;
  order_number: string | null;
  reservation_id: string;
  transaction_id: number | null;
  product_id: number;
  product_name: string;
  schedule_start: Date | null;
  schedule_end: Date | null;
  zone_name: string | null;
  seat_name: string | null;
  seat_number: string | null;
  ticket_class_name: string | null;
  total_price: unknown;
  currency_code: string | null;
  currency_symbol: string | null;
  booking_status: string | null;
  event_thumbnail_url: string | null;
  screen_name: string | null;
};

export type CustomerBookingHistoryItem = {
  order_number: string | null;
  reservation_id: string;
  transaction_id: number | null;
  event_title: string;
  date_time: string;
  schedule_start: string | null;
  schedule_end: string | null;
  seats: string;
  seat_numbers: string[];
  total_price: number;
  currency_code: string | null;
  currency_symbol: string | null;
  price_label: string;
  booking_status: string | null;
  ticket_count: number;
  booking_ids: number[];
  event_thumbnail_url: string | null;
  venue: string | null;
};

export type CustomerBookingHistoryResponse = {
  type: 'all' | 'past' | 'upcoming';
  bookings: CustomerBookingHistoryItem[];
};
