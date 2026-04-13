export type TransactionReportQuery = {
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

export type TransactionReportRow = {
  ticket_no: number;
  booking_id: number;

  // Ticket Holder Info
  first_name: string;
  last_name: string;
  full_name: string | null;
  nationality: string;
  dob: string;
  email: string | null;

  // Address
  address_1: string;
  address_2?: string;
  city: string;
  country: string;
  county: string;
  postal_code: string;

  // Product / Ticket Info
  product_name: string;
  product_variant: string | null;
  visitor_category: string;

  // Pricing
  ticket_price_base: number;
  final_price: number;
  total_amount_booking: number;
  total_payment_base: number;

  // Dates
  fulfillment_datetime: String;
  event_start_datetime: Date | null;
  event_end_datetime: Date | null;

  // Status & Tracking
  status_reason: string;
  last_printed_on?: string;
  last_valid_scan?: string;

  // Metadata
  created_on: Date;
  ticket_generation_method: string;
  partner?: string;
  sales_channel: string;
  external_ticket_no?: string;

  // Payment / Venue
  payment_mode: string;
  wallet_type: string;
  card_number: string;
  offer_name: string;
  screen_type: string;
  seats: string;
};