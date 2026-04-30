export type VoucherReportQuery = {
  business_unit_id?: number;
  user_id?: number;
  search?: string;
  limit?: number;
  page?: number;
  sort?: string;
  created_at_min?: string;
  created_at_max?: string;
  is_all?: string;
};

export type VoucherReportRow = {
  voucher_name: string;
  voucher_code: string;
  booking_id: number | string;

  event_name: string;
  event_location: string;
  event_date: string;
  event_time: string;

  customer_name: string;
  customer_email: string;
  customer_mobile: string;

  operator: string;

  no_of_tickets: number;
  ticket_description: string;
  seats: string;

  transaction_amt: number;
  voucher_amt: number;
  amt_paid: number;

  channels: string;
  remarks: string;

  booking_datetime: string;
};