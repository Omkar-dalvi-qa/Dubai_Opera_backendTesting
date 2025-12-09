export interface StartSessionPayload {
  opening_balance_denominations: {
    denomination_value: number;
    quantity: number;
  }[];
}

export interface calculateClosingBalancePayload {
  // currency_id: string;
  closing_balance_denominations: {
    denomination_value: number;
    quantity: number;
  }[];
}