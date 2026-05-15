export interface TicketClass {
  id: number;
  business_unit_id: number | null;
  name: string;
  description: string | null;
  color: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllTicketClassesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  business_unit_id?: number | null;
  is_active?: boolean;
}

export interface TicketClassPayload {
  business_unit_id?: number | null;
  name: string;
  description?: string | null;
  color?: string | null;
  is_active?: boolean;
}

export type UpdateTicketClassPayload = Partial<TicketClassPayload>;

