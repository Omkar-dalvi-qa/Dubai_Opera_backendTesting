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
  /** When `price_on_class` is true: stored on `price_card_class.price`. */
  class_price?: number;
  /** When `price_on_class` is false: required; each row becomes `price_card_ticket_types` with `ticket_type_id` + `price`. */
  ticket_types?: {
    ticket_type_id: number;
    price: number;
  }[];
}

export interface CreatePriceCardPayload {
  name: string;
  description?: string | null;
  color?: string | null;
  is_active?: boolean;
  /** true = one price per ticket class (no ticket type). false = price per ticket type within each class. */
  price_on_class?: boolean;
  classes: PriceCardClassPayload[];
  business_unit_id?: number;
  isCopyMode?: boolean;
}

export interface UpdatePriceCardPayload {
  name?: string;
  description?: string | null;
  color?: string | null;
  is_active?: boolean;
  price_on_class?: boolean;
  classes?: PriceCardClassPayload[];
  business_unit_id?: number;
  isCopyMode?: boolean;
}
