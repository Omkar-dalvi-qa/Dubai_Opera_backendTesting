export interface TicketClass {
  id: string;
  business_unit_id: string | null;
  name: string;
  description: string | null;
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
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  business_unit_id?: string | null;
}

export interface TicketClassPayload {
  business_unit_id?: string | null;
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export type UpdateTicketClassPayload = Partial<TicketClassPayload>;

