export type BankReportQuery = {
  business_unit_id?: number;
  user_id?: number;
  bank_id?: number;
  search?: string;
  limit?: number;
  page?: number;
  sort?: string;
  created_at_min?: string;
  created_at_max?: string;
  is_all?: string;
  view_type?: 'single' | 'consolidated';
};

export type BankReportRow = {
  bank_name: string;
  amount_collectable_from_bank: number;
  transaction_id: number;
  transaction_date: string;
  transaction_time: string;
  visit_date?: string;
  visit_time?: string;
  customer_name: string;
  customer_email: string;
  business_unit: string;
  location: string;
  sub_location: string;
  discount_name: string;
  discount_type: string;
  discount_amount: number;
  gross_amount: number;
  sub_total: number;
  tax_amount: number;
  addon_amount: number;
  mode_of_payment: string;
  source: string;
  terminal_name: string;
  cashier_name: string;
  payment_notes: string;
  transaction_status: string;
};

export type ConsolidatedBankReportRow = {
  bank_name: string;
  total_amount_collectable: number;
  voucher_count: number;
};
