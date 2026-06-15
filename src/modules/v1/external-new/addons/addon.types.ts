export interface PostCheckoutAddonLine {
  product_id: number;
  schedule_id: number;
  ticket_class_id: number;
  ticket_type_id: number;
  selected_addons?: Array<{ id: number; quantity?: number; price?: number }>;
}

/** Preview add-on totals for a paid booking (no new reservation). */
export interface PostCheckoutAddonsReservePayload {
  items: PostCheckoutAddonLine[];
}

/** Pay for post-checkout add-ons; creates a supplemental transaction on the existing reservation. */
export interface PostCheckoutAddonsCheckoutPayload extends PostCheckoutAddonsReservePayload {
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
