
export interface RedeemBookingsPayload {
  barcode: string;
  business_unit_id: number;
  product_id: number;
  booking_ids: number[];
}

export interface RedeemAddonPayload {
  barcode: string;
  addon_id: number;
  quantity: number;
}