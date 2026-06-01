export type HoldSessionReportQuery = {
  user_id?: number | string;
  terminal_id?: number | string;
  search?: string;
  limit?: number;
  page?: number;
  sort?: string;
  created_at_min?: string | Date;
  created_at_max?: string | Date;
  is_all?: string;
};

export type HoldSessionReportRow = {
  id: string;
  order_number: string;
  terminal: string;
  pos_user: string;
  customer_name: string;
  email: string;
  phone: string;
  created_at: string;
  expires_at: string;
  hold_count: number;
  sub_total: number;
  discount_amount: number;
  tax_amount: number;
  grand_total: number;
  source: string;
};
