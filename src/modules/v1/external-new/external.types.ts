/**
 * External API Type Definitions
 * Types for third-party distributor API endpoints
 */

export interface ExternalProduct {
  id: number;
  name: string;
  sku: string;
  description: string | null;
  short_description: string | null;
  product_type: string;
  status: string;
  business_unit_id: string;
  base_price_card_id?: number | null;
  base_price_card_min_price?: number | null;
  is_tax_inclusive: boolean;
  created_at: Date;
  updated_at: Date;
  business_unit: {
    id: string;
    name: string;
    currency?: {
      id: number;
      name: string;
      code: string;
      symbol: string;
    } | null;
  };
}

export interface ExternalProductsResponse {
  data: ExternalProduct[];
  total: number;
}

/** Public fields from `event_series` for GET /external/events/event-series */
export interface ExternalEventSeries {
  id: number;
  name: string;
  short_description: string | null;
  description: string | null;
  slug: string;
  thumbnail_url: string | null;
  business_unit_id: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

// Lightweight schedule summary used by GET /external/schedules
export interface ExternalScheduleSummary {
  id: number;
  business_unit_id: number;
  sale_channel_id?: number;
  product_id: number;
  date: Date;
  days_of_week: string;
  time_slots: number;
  // pricing_rule_id?: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  product: {
    id: number;
    name: string;
    description?: string;
  };
  product_time_slot: {
    id: number;
    time_slot_range: {
      id: number;
      start_time: string | null;
      end_time: string | null;
    };
  };
  business_unit: {
    id: number;
    name: string;
  };
  sale_channel?: {
    id: number;
    name: string;
  };
  price_card?: {
    id: number;
    name: string;
    color: string;
  } | null;
}

// Detailed schedule used by GET /external/schedules/date/:date/product/:product_id
// Response has nested structure: ticket_classes -> ticket_types -> time_slots
export interface ExternalScheduleDetail {
  business_unit_id: number;
  product_id: number;
  date: string; // YYYY-MM-DD
  days_of_week: string; // computed from date (MON/TUE/...)
  ticket_classes: Array<{
    ticket_class: string;
    ticket_class_id: number;
    ticket_types: Array<{
      ticket_type: string;
      ticket_type_id: number;
      time_slots: Array<{
        schedule_id: number;
        price_card_id: number;
        price: number;
        sale_channel_id: number;
        sale_channel: string | null;
        // pricing_rule_id: number | null;
        schedule_date: string; // ISO
        schedule_days_of_week: string;
        time_slot_range: {
          id: number;
          start_time: string | null; // ISO
          end_time: string | null; // ISO
        } | null;
      }>;
    }>;
  }>;
}

// No-price version used by GET /external/schedules (sync endpoint).
export interface ExternalScheduleDetailNoPrice {
  business_unit_id: number;
  product_id: number;
  date: string; // YYYY-MM-DD
  days_of_week: string; // computed from date (MON/TUE/...)
  ticket_classes: Array<{
    ticket_class: string;
    ticket_class_id: number;
    ticket_types: Array<{
      ticket_type: string;
      ticket_type_id: number;
      time_slots: Array<{
        schedule_id: number;
        sale_channel_id: number;
        sale_channel: string | null;
        // pricing_rule_id: number | null;
        schedule_date: string; // ISO
        schedule_days_of_week: string;
        time_slot_range: {
          id: number;
          start_time: string | null; // ISO
          end_time: string | null; // ISO
        } | null;
      }>;
    }>;
  }>;
}

export interface ExternalSchedulesResponse {
  data: ExternalScheduleDetailNoPrice[];
  total: number;
}

export interface GetProductsQuery {
  search?: string;
  product_type?: string;
  status?: string;
}

export interface GetSchedulesQuery {
  date_from?: string; // YYYY-MM-DD format
  date_to?: string; // YYYY-MM-DD format
}

export interface ExternalBusinessUnit {
  id: number;
  name: string;
  code: string | null;
  registration_number: string | null;
  phone_primary: string | null;
  email_primary: string | null;
  is_franchise: boolean;
  is_active: boolean;
  timezone: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface ExternalBusinessUnitsResponse {
  data: ExternalBusinessUnit[];
  total: number;
}

// ---------- External Reservation Payload ----------

export interface ExternalReserveAddon {
  id: number;
  quantity: number;
  price: number;
}

export interface ExternalReserveItem {
  date: string; // YYYY-MM-DD
  category_id?: number | null;
  product_id: number;
  ticket_class: {
    id: number;
    name: string;
  };
  ticket_type: {
    id: number;
    name: string;
  };
  price: number;
  selcted_addons?: ExternalReserveAddon[]; // note: external field name (typo kept for compatibility)
  quantity: number;
  schedule_id?: number | null;
}

export interface ExternalReservePayload {
  reservation_id?: string;
  customer_name?: string;
  email?: string;
  phone?: string;
  expiry_time?: string; // ISO datetime, optional (informational only)
  reservation_items: ExternalReserveItem[];
}

export interface ExternalBookPayload {
  reservation_id: string;
  pos_user_id?: number;
  customer_name: string;
  email: string;
  phone: string;
  payment_mode_id: number;
  terminal_id?: number;
  payment_notes?: string;
}

export interface ExternalPostCheckoutAddonLine {
  product_id: number;
  schedule_id: number;
  ticket_class_id: number;
  ticket_type_id: number;
  selected_addons?: Array<{ id: number; quantity?: number; price?: number }>;
}

/** Preview add-on totals for a paid booking (no new reservation). */
export interface ExternalPostCheckoutAddonsReservePayload {
  items: ExternalPostCheckoutAddonLine[];
}

/** Pay for post-checkout add-ons; creates a supplemental transaction on the existing reservation. */
export interface ExternalPostCheckoutAddonsCheckoutPayload
  extends ExternalPostCheckoutAddonsReservePayload {
  customer_name?: string;
  email?: string;
  phone?: string;
  payment_mode_id: number;
  transaction_number?: string;
  payment_notes?: string;
  receiver_notes?: string;
  sale_notes?: string;
  staff_notes?: string;
}

export interface GetBusinessUnitsQuery {
  search?: string;
  is_active?: boolean;
}

export interface GetEventsQuery {
  page?: number;
  limit?: number;
  category_ids?: string;
  screen_id?: number;
  season?: string;
  date?: string; // dd-mm-yyyy
  tags?: string; // comma-separated: upcoming,past
}

export interface EventSlugParams {
  slug: string;
}

export interface ProductSlugParams {
  slug: string;
}

export interface ExternalProductScheduleTicketType {
  type_id: number;
  type_name: string | null;
  price: number;
}

export interface ExternalProductScheduleTicketClass {
  class_id: number;
  class_name: string | null;
  types: ExternalProductScheduleTicketType[];
}

export interface ExternalProductSchedule {
  id: number;
  date: Date;
  time_slot: {
    id: number | undefined;
    start_time: Date | undefined;
    end_time: Date | undefined;
  };
  tickets: ExternalProductScheduleTicketClass[];
}

export interface ExternalProductScheduleBySlugResponse {
  schedules: ExternalProductSchedule[];
}

export interface ExternalEventScreen {
  id: number;
  name: string;
  code: string | null;
  description: string | null;
  sort_order: number;
}

export interface ExternalCreateEventReservationAddon {
  id: number;
  quantity: number;
  /** Omit to use catalog price from `addon` table. */
  price?: number;
}

export interface ExternalCreateEventReservationItem {
  product_id: number;
  schedule_id: number;
  ticket_class_id: number;
  ticket_type_id: number;
  quantity: number;
  /** Event seat pricing path in POS; send when required by your catalog. */
  base_price_card_id?: number | null;
  /** Soft-remove this line when upserting an existing reservation. */
  is_deleted?: boolean;
  /** Add-ons for this line item (`selected_addons` is accepted as an alias). */
  addons?: ExternalCreateEventReservationAddon[];
  selected_addons?: ExternalCreateEventReservationAddon[];
}

export interface ExternalCreateEventReservationSeat {
  seat_id?: number;
  seatId?: number;
  sl_row_num?: number | string;
  row?: number | string;
  seat_row?: string;
  sl_col_num?: number | string;
  col?: number | string;
  sl_seat_name?: string;
  seat_number?: string;
  label?: string;
  seat_chart_id?: string;
  chart_id?: string;
  sl_zone_name?: string;
  zone_name?: string;
  seat_zone?: string;
  zone_id?: string;
  zoneId?: string;
  seat_class_id?: number;
  ticket_class_id?: number;
  ticket_class?: {
    id?: number;
  };
}

export interface ExternalCreateEventReservationPayload {
  /** When set, updates this open reservation (must belong to the same distributor). */
  reservation_id?: string;
  customer_name: string;
  email: string;
  phone: string;
  items: ExternalCreateEventReservationItem[];
  selected_seats?: ExternalCreateEventReservationSeat[];
}

export interface ExternalCreateEventTransactionPayload {
  reservation_id: string;
  pos_user_id?: number;
  customer_name: string;
  email: string;
  phone: string;
  payment_mode_id: number;

  payment_notes?: string;
}

export interface ExternalLoginOrganiserPayload {
  username: string;
  password: string;
}

/** POST /external/events/apply-offer (validated by `externalApplyOfferBodySchema`). */
export interface ExternalApplyOfferPayload {
  slug: string;
  voucher_code: string;
  /** When set, runs POS `applyVoucher` on this reservation. */
  reservation_id?: string;
  /** Required with non-empty `selected_seats` when `reservation_id` is omitted (preview mode). */
  schedule_id?: number;
  /** Seat payloads (e.g. `screen_seat_type_id`); required in preview mode. */
  selected_seats?: unknown[];
  customer_email?: string | null;
  customer_phone?: string | null;
  card_first6?: string | null;
  card_last4?: string | null;
  bank_id?: number | null;
}

/** POST /external/events/remove-voucher (validated by `externalRemoveVoucherBodySchema`). */
export interface ExternalRemoveVoucherPayload {
  slug: string;
  voucher_code: string;
  reservation_id?: string;
  schedule_id?: number;
  selected_seats?: unknown[];
}

/** Seat row returned by apply-offer preview (`mode: 'preview'`). */
export interface ExternalApplyOfferPreviewSeat extends Record<string, unknown> {
  screen_seat_type_id?: number;
  original_price: number;
  discount_allocated: number;
  discounted_price: number;
}

/** Seat row returned by remove-voucher preview (`mode: 'preview'`). */
export interface ExternalRemoveVoucherPreviewSeat extends Record<string, unknown> {
  screen_seat_type_id?: number;
  actual_price: number;
}

export interface ExternalOfferPriceSummary {
  sub_total: number;
  discount_amount: number;
  grand_total: number;
}

/** POST /external/events/validate-apply-offer — same body as apply-offer; read-only validation. */
export interface ExternalValidateApplyOfferResponse {
  valid: boolean;
  mode: 'preview' | 'reservation_no_voucher' | 'reservation_voucher_applied';
  issues?: string[];
  /** Stable code for UI branching (e.g. DIFFERENT_VOUCHER_APPLIED). */
  code?: string;
  /** Present when another voucher is already on the reservation. */
  applied_voucher?: { id: number; code: string; name: string } | null;
  /** Client should call remove-voucher (or clear cart) before applying a different offer. */
  requires_remove_voucher?: boolean;
  product?: { id: number; name: string; slug: string };
  schedule_id?: number;
  voucher?: {
    id: number;
    code: string;
    name: string;
    voucher_type?: string;
    is_price_card_based?: boolean;
  };
  /** Populated when `mode` is `preview` and validation succeeds. */
  preview?: {
    summary: ExternalOfferPriceSummary;
    selected_seats: ExternalApplyOfferPreviewSeat[];
  };
}
