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
  source: string;
  terminal: string;
  product_name: string;
  schedule_start_datetime: string;
  schedule_end_datetime: string;
  area_name: string;
  seats: string;
  created_at: string;
  expires_at: string;
  hold_type: string;
  pos_user: string;
  customer_name: string;
  customer_email: string;
  phone: string;
  grand_total: number;
};