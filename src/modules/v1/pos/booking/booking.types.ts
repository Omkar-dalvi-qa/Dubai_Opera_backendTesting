/** POS line-item split: records a partial payment against a reservation before finalize checkout. */
export interface RegisterSplitPaymentPayload {
  customer_name: string;
  email: string;
  phone: string;
  payment_mode_id: number;
  /** Amount collected for this split leg (must not exceed remaining reservation balance). */
  amount: number;
  /** Manual POS reference / slip transaction number (optional). */
  transaction_number?: string;
  payment_notes?: string;
  receiver_notes?: string;
  sale_notes?: string;
  staff_notes?: string;
  partner_id?: number | null;
}

export interface CreateTransactionPayload {
  customer_name: string;
  email: string;
  phone: string;
  payment_mode_id: number;
  terminal_id: number;
  /** Manual POS reference / slip transaction number (optional). */
  transaction_number?: string;
  payment_notes: string;
  receiver_notes: string;
  sale_notes: string;
  staff_notes: string;
  /** Complimentary checkout: event partner attribution (also stored on reservation from upsert). */
  partner_id?: number | null;
  cash_card_recharges?: Array<{
    product_id: number;
    quantity?: number;
    card_id?: number;
    card_number?: string;
    card_serial?: string;
    rfid_tag?: string;
    barcode?: string;
  }>;
  gift_card_payments?: Array<{
    card_id: number;
    pin_code: string;
    amount?: number;
  }>;
}

export interface UpsertReservationPayload {
  sale_channel_id: number;
  reservation_id?: string;
  external_user_id?: string;
  customer_id: string | null;
  customer_name: string;
  email: string;
  phone: string;
  reservation_items: ReservationItem[];
  selected_date?: string | Date;
  source?: 'DIRECT' | 'EXTERNAL';
  external_distributor_id?: number;
  /** When set to a valid event_partner id, line totals and reservation totals are zeroed (complimentary). */
  partner_id?: number | null;
  /**
   * Selected seats array coming from frontend seat layout.
   * Per-seat EVENT lines on `reservation_item` (with `seat_slot_key`); also used to mark `event_seat` rows RESERVED.
   */
  selected_seats?: any[];
  voucher?: VoucherPayload;
}

export interface VoucherPayload {
  voucher_code: string;
  card_number?: string;
}

/** Sale channel + org for voucher apply on upsert (external distributor only when `is_pos` is not true). */
export interface UpsertReservationOptions {
  sale_channel_id: number;
  organization_id: number;
  pos_user_id?: number | null;
  pos_user_name?: string;
  /** Temporary: when true, skip voucher apply/remove on upsert (POS uses dedicated voucher APIs). */
  is_pos?: boolean;
}

export interface Addon {
  id: number;
  name: string;
  image_url: string;
  price: number;
}

/** Post-checkout add-on line keyed by product + schedule (ticket class/type optional). */
export interface PostCheckoutAddonLine {
  product_id: number;
  schedule_id: number;
  ticket_class_id?: number;
  ticket_type_id?: number;
  selected_addons: Array<{ id: number; quantity?: number; price?: number }>;
}

export interface ReservationItem {
  product_id: number;
  schedule_id: number | null;
  name: string;
  description: string | null;
  short_description: string | null;
  ticket_class: {
    id: number;
    name: string;
  };
  ticket_type: {
    id: number;
    name: string;
  };
  price: number;
  images: string[];
  currency: {
    id: number;
    name: string;
    code: string;
    symbol: string;
  };
  quantity: number;
  is_deleted: boolean;
  time_slot_label?: string;
  selected_addons: {
    id: number;
    quantity: number;
    price: number;
  }[];
  base_price_card_id?: number | null;
  course_days?: string[];
  course_session_count?: number;
  course_selected_dates?: string[];
  course_schedule_ids?: number[];
}
