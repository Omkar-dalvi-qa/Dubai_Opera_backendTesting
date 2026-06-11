export type ApiAccessMode = 'ALL' | 'EXTERNAL';

export interface SalesChannelSettings {
  /** ALL = full external API; EXTERNAL = sellable product + booking whitelist only. */
  api_access_mode?: ApiAccessMode | null;

  // 1. Allowed days of week
  allowed_days_of_week?: ('MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN')[] | null;

  // 1.2 Date Range Restrictions
  // sales_start_date?: string | null; // YYYY-MM-DD
  // sales_end_date?: string | null; // YYYY-MM-DD
  // grace_period_after_end_date?: number | null; // days

  // // Time-of-Day Restrictions
  // start_time?: string | null; // HH:mm
  // end_time?: string | null; // HH:mm

  // // 3.2 Quantity Restrictions
  // daily_ticket_cap?: number | null;
  // weekly_ticket_cap?: number | null;
  // monthly_ticket_cap?: number | null;
  // yearly_ticket_cap?: number | null;
  // total_ticket_cap?: number | null;

  // 4.2 Discount Rules
  allow_voucher_promotions?: boolean;
}

export interface SaleChannel {
  id: number;
  name: string;
  code: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateSaleChannelPayload {
  name: string;
  code: string;
  is_active?: boolean;
}

export interface UpdateSaleChannelPayload {
  name?: string;
  code?: string;
  is_active?: boolean;
}
