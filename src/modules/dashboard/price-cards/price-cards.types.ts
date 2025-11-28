export interface PriceCard {
  id: string;
  business_unit_id: string;
  location_id: string | null;
  sub_location_id: string | null;
  capacity_business_unit: number | null;
  capacity_location: number | null;
  capacity_sub_location: number | null;
  color: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface PriceCardClass {
  id: string;
  price_card_id: string;
  ticket_class_id: string;
  created_at: Date;
  updated_at: Date;
}

export interface PriceCardTicketType {
  id: string;
  price_card_class_id: string;
  ticket_type_id: string;
  price: number;
  created_at: Date;
  updated_at: Date;
}

export interface PriceCardWithRelations extends PriceCard {
  classes: (PriceCardClass & {
    ticket_type: PriceCardTicketType[];
  })[];
}

export interface GetAllPriceCardsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  business_unit_id?: string | null;
  location_id?: string | null;
  sub_location_id?: string | null;
}

export interface PriceCardClassPayload {
  ticket_class_id: string;
  ticket_types: {
    ticket_type_id: string;
    price: number;
  }[];
}

export interface CreatePriceCardPayload {
  business_unit_id: string;
  location_id?: string | null;
  sub_location_id?: string | null;
  capacity_business_unit?: number | null;
  capacity_location?: number | null;
  capacity_sub_location?: number | null;
  color?: string | null;
  is_active?: boolean;
  classes: PriceCardClassPayload[];
}

export interface UpdatePriceCardPayload {
  business_unit_id?: string;
  location_id?: string | null;
  sub_location_id?: string | null;
  capacity_business_unit?: number | null;
  capacity_location?: number | null;
  capacity_sub_location?: number | null;
  color?: string | null;
  is_active?: boolean;
  classes?: PriceCardClassPayload[];
}
