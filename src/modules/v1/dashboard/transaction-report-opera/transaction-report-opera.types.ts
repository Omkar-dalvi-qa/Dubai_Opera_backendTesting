export type TransactionReportOperaDateRangeField =
  | 'booking_created_at'
  | 'payment_date';

export type TransactionReportOperaConfig = {
  pageHeaderKey?: string;
  pageHeaderTitle?: string;
  excelTitle?: string;
  /** Prisma field used for `created_at_min` / `created_at_max` date-range filters. */
  dateRangeField?: TransactionReportOperaDateRangeField;
  /** Extra Prisma `where` AND conditions applied on every query (e.g. success report filters). */
  fixedWhereConditions?: Record<string, unknown>[];
  /** Show date-range picker in listing UI (default: true). */
  showDateRangeFilter?: boolean;
  /** Show Payment Status multi-select in listing UI (default: true). */
  showPaymentStatusFilter?: boolean;
  /** Show Cashier multi-select in listing UI (default: true). */
  showCashierFilter?: boolean;
  /** Show Sale Channel multi-select in listing UI (default: true). */
  showSaleChannelFilter?: boolean;
  /** Show Payment Mode multi-select in listing UI (default: true). */
  showPaymentModeFilter?: boolean;
  /** Event report: product + schedule filters, EVENT product_type scope. */
  eventReportFilters?: boolean;
  /** Exclude rows whose computed `status_reason` matches any of these values (applied before pagination). */
  excludeStatusReasons?: string[];
  /** Keep only rows whose computed `status_reason` is in this list (applied before pagination). */
  includeStatusReasons?: string[];
};

export type TransactionReportQuery = {
  business_unit_id?: number;
  /** Single cashier id or comma-separated ids for multi-select filter */
  user_id?: number | string;
  /** Single payment mode id or comma-separated ids for multi-select filter */
  payment_mode_id?: number | string;
  /** Single sale channel id or comma-separated ids for multi-select filter */
  sale_channel_id?: number | string;
  /** Single external distributor id or comma-separated ids for multi-select filter */
  external_distributor_id?: number | string;
  /** Comma-separated `payment_status` enum values for multi-select filter */
  payment_status?: string;
  search?: string;
  limit?: number;
  page?: number;
  sort?: string;
  /** ISO date string from the client, or `Date` after server-side range normalization. */
  created_at_min?: string | Date;
  created_at_max?: string | Date;
  is_all?: string;
};

export type TransactionReportRow = {
  ticket_no: number;
  order_number: string;

  // Ticket Holder Info
  full_name: string | null;
  nationality: string;
  dob: string;
  email: string | null;
  phone: string | null;

  // Address
  address: string;
  city: string;
  country: string;
  postal_code: string;

  // Product / Ticket Info
  product_name: string;
  product_variant: string | null;

  // Pricing (stored on booking_record)
  sub_total: number;
  discount_amount: number;
  tax_amount: number;
  grand_total: number;

  // Dates
  fulfillment_datetime: string;
  event_start_datetime: string;
  event_end_datetime: string;

  // Status & Tracking
  status_reason: string;
  booking_status: string;
  last_printed_on?: string;
  last_valid_scan?: string;

  // Metadata
  created_on: string;
  ticket_generation_method: string;
  partner?: string;
  sales_channel: string | null;
  external_ticket_no?: string;

  // Payment / Venue
  payment_mode: string;
  wallet_type: string;
  card_number: string;
  offer_name: string;
  screen_type: string;
  zone_name: string;
  seats: string;
};
