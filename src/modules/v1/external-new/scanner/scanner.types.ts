
export interface RedeemBookingsPayload {
  barcode: string;
}

export interface RedeemAddonPayload {
  barcode: string;
  addon_id: number;
  quantity: number;
}