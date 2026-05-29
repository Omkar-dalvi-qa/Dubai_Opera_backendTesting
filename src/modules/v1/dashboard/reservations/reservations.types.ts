export interface GetOpenReservationsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  sale_channel_id?: string;
  external_distributor_id?: string;
}

export interface OpenReservationListRow {
  id: string;
  order_number: string;
  customer_name: string;
  email: string;
  phone: string;
  terminal: string;
  pos_user: string;
  sale_channel: string;
  distributor: string;
  created_at: Date;
  expires_at: Date;
  sub_total: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
  source: string;
}

export interface DeactivateReservationsPayload {
  ids: string[];
}
