export interface ReserveAddon {
  id: number;
  quantity: number;
}
export interface ReserveItem {
  product_id: number;
  schedule_id: number;
  ticket_class_id: number;
  ticket_type_id: number;
  quantity: number;
  /** Event seat pricing path in POS; send when required by your catalog. */
  //   base_price_card_id?: number | null;
  /** Soft-remove this line when upserting an existing reservation. */
  is_deleted?: boolean;
  /** Add-ons for this line item (`selected_addons` is accepted as an alias). */
  selected_addons?: ReserveAddon[];
  addons?: ReserveAddon[];
}


export interface ReserveNewItem {
  product_id: number;
  schedule_id: number;
  ticket_class_id?: number;
  ticket_type_id?: number;
  quantity?: number;
  /** Event seat pricing path in POS; send when required by your catalog. */
  //   base_price_card_id?: number | null;
  /** Soft-remove this line when upserting an existing reservation. */
  is_deleted?: boolean;
  seat_id?: string;
  /** Add-ons for this line item (`selected_addons` is accepted as an alias). */
  selected_addons?: ReserveAddon[];
  addons?: ReserveAddon[];
}

export interface ReserveSeat {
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

export interface ReservePayload {
  /** When set, updates this open reservation (must belong to the same distributor). */
  reservation_id?: string;
  customer_name: string;
  email: string;
  phone: string;
  items: ReserveItem[];
  selected_seats?: ReserveSeat[];
  voucher?: VoucherPayload;
}

export interface ReserveNewPayload {
  /** When set, updates this open reservation (must belong to the same distributor). */
  reservation_id?: string;
  external_user_id?: string;
  customer_name: string;
  email: string;
  phone: string;
  items: ReserveNewItem[];
  voucher?: VoucherPayload;
}

export interface VoucherPayload {
  voucher_code: string;
  card_number?: string;
}

export interface CheckoutPayload {
  reservation_id: string;
  pos_user_id?: number;
  customer_name: string;
  email: string;
  phone: string;
  payment_mode_id: number;
  payment_notes?: string;
}

export interface RedeemBookingsPayload {
  transaction_id: number;
  business_unit_id: number;
  product_id: number;
  booking_ids: number[];
}

export interface RefundBookingPayload {
  order_number: string;
}
