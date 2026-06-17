import type { PostCheckoutAddonLine } from '@/modules/v1/pos/booking/booking.types';

export type { PostCheckoutAddonLine };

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
