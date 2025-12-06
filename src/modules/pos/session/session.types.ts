export interface StartSessionPayload {
  business_unit_id: string;
  location_id?: string;
  sub_location_id?: string;
  currency_id: string;
  opening_balance_denominations: {
    denomination_value: number;
    quantity: number;
  }[];
}

export interface calculateClosingBalancePayload {
  currency_id: string;
  closing_balance_denominations: {
    denomination_value: number;
    quantity: number;
  }[];
}