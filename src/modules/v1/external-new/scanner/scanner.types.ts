

export interface RedeemBookingsPayload {
    transaction_id: number;
    business_unit_id: number;
    product_id: number;
    booking_ids: number[];
  }