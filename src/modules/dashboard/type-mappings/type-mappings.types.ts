export interface TicketTypeClass {
  id: string;
  ticket_type_id: string;
  ticket_class_id: string;
  business_unit_id: string | null;
  location_id: string | null;
  sub_location_id: string | null;
  capacity_business_unit?: number | null;
  capacity_location?: number | null;
  capacity_sub_location?: number | null;
  color: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
  ticket_type?: {
    id: string;
    name: string;
    description?: string | null;
  };
  ticket_class?: {
    id: string;
    name: string;
    description?: string | null;
  };
  business_unit?: {
    id: string;
    name: string;
  } | null;
  location?: {
    id: string;
    name: string;
  } | null;
  sub_location?: {
    id: string;
    name: string;
  } | null;
}

export interface GetAllTypeMappingsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  ticket_type_id?: string | null;
  ticket_class_id?: string | null;
  business_unit_id?: string | null;
  location_id?: string | null;
  sub_location_id?: string | null;
}

export interface TicketTypeClassPayload {
  business_unit_id: string;
  location_id?: string | null;
  sub_location_id?: string | null;
  ticket_type_id: string;
  ticket_class_id: string;
  capacity_business_unit?: number | null;
  capacity_location?: number | null;
  capacity_sub_location?: number | null;
  color?: string | null;
  is_active?: boolean;
}

export type UpdateTicketTypeClassPayload = Partial<TicketTypeClassPayload>;

