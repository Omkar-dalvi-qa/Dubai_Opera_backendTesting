export interface TicketType {
  id: string;
  name: string;
  description: string | null;
  valid_from: Date | null;
  refundable: boolean;
  transferable: boolean;
  allow_reschedule: boolean;
  default_quantity: number | null;
  image_url: string | null;
  rules_json: Record<string, unknown> | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllTicketTypesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export interface TicketTypePayload {
  name: string;
  description?: string | null;
  valid_from?: string | Date | null;
  refundable?: boolean;
  transferable?: boolean;
  allow_reschedule?: boolean;
  default_quantity?: number | null;
  image_url?: string | null;
  rules_json?: Record<string, unknown> | null;
  is_active?: boolean;
}

export type UpdateTicketTypePayload = Partial<TicketTypePayload>;

