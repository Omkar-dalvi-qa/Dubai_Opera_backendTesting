
export interface RedeemBookingsPayload {
  order_number: string;
  business_unit_id: number;
  product_id: number;
  booking_ids: number[];
}

export interface RedeemAddonPayload {
  order_number: string;
  addon_id: number;
  quantity: number;
}