export interface PriceCard {
  id: number;
  name: string;
  description?: string | null;
  color: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface PriceCardClass {
  id: number;
  price_card_id: number;
  ticket_class_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface PriceCardTicketType {
  id: number;
  price_card_class_id: number;
  ticket_type_id: number;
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
  business_unit_id?: number;
  is_active?: boolean;
}

export interface PriceCardClassPayload {
  ticket_class_id: number;
  ticket_types: {
    ticket_type_id: number;
    price: number;
  }[];
}

export interface CreatePriceCardPayload {
  name: string;
  description?: string | null;
  color?: string | null;
  is_active?: boolean;
  classes: PriceCardClassPayload[];
  business_unit_id?: number;
  isCopyMode?: boolean;
}

export interface UpdatePriceCardPayload {
  name?: string;
  description?: string | null;
  color?: string | null;
  is_active?: boolean;
  classes?: PriceCardClassPayload[];
  business_unit_id?: number;
  isCopyMode?: boolean;
}
