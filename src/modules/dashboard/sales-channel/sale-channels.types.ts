export interface SaleChannel {
  id: string;
  name: string;
  code: string | null;
  commission_type: string | null;
  commission_definition: any;
  api_credentials: any;
  integration_details: any;
  support_email: string | null;
  support_phone: string | null;
  is_direct_sales: boolean;
  is_active: boolean;
  is_deleted: boolean;
  rate_override_allowed: boolean;
  sale_channel_type_id: string;
  created_at: Date;
  updated_at: Date;
}

export interface SalesChannelSettings {
  // Allowed days of week (e.g. ['MON','TUE',...])
  allowed_days_of_week?: string[] | null;

  // Date range restrictions (YYYY-MM-DD or ISO strings)
  sales_start_date?: string | Date | null;
  sales_end_date?: string | Date | null;
  grace_period_after_end_date?: number | null;

  // Time-of-day restrictions (HH:mm or HH:mm:ss)
  start_time?: string | null;
  end_time?: string | null;

  // Quantity restrictions
  daily_ticket_cap?: number | null;
  weekly_ticket_cap?: number | null;
  monthly_ticket_cap?: number | null;
  yearly_ticket_cap?: number | null;
  total_ticket_cap?: number | null;

  // Discount rules
  allow_voucher_promotions?: boolean;
}

export interface CreateSalesChannelPayload {
  name: string;
  code: string;
  commission_type: 'FIXED' | 'PERCENTAGE';
  support_email?: string;
  support_phone?: string;
  is_active?: boolean;
  rate_override_allowed?: boolean;
  is_direct_sales?: boolean;
  sale_channel_type_id: string;
  tokens?: {
    token_key: string;
    token_secret: string;
    valid_from?: Date;
    valid_until?: Date;
    ip_restriction?: string;
    is_active?: boolean;
  }[];
  sale_channel_group?: {
    child_sale_channel_id: string;
    is_active?: boolean;
  }[];
  product_price?: {
    product_id: number;
    price_card_id: string;
    is_active?: boolean;
  }[];

  // Settings tab
  settings?: SalesChannelSettings;
}

export interface UpdateSalesChannelPayload {
  name?: string;
  code?: string;
  commission_type?: 'FIXED' | 'PERCENTAGE';
  support_email?: string;
  support_phone?: string;
  is_active?: boolean;
  rate_override_allowed?: boolean;
  is_direct_sales?: boolean;
  sale_channel_type_id?: string;
  tokens?: {
    token_key: string;
    token_secret: string;
    valid_from?: Date;
    valid_until?: Date;
    ip_restriction?: string;
    is_active?: boolean;
  }[];
  sale_channel_group?: {
    child_sale_channel_id: string;
    is_active?: boolean;
  }[];
  product_price?: {
    product_id: number;
    price_card_id: string;
    is_active?: boolean;
  }[];

  // Settings tab
  settings?: SalesChannelSettings;
}
