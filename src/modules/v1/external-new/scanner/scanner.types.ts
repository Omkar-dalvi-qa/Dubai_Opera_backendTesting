

export interface RedeemBookingsPayload {
    order_number: string;
    business_unit_id: number;
    product_id: number;
    booking_ids: number[];
  }