export interface PriceCardTicketType {
  name: string;
  price: number;
}

export interface PriceCardClass {
  name: string;
  ticket_types: PriceCardTicketType[];
}

export interface PriceCardResponse {
  name: string;
  description: string | null;
  color: string | null;
  classes: PriceCardClass[];
}

export interface ProductResponse {
  name: string;
  short_description: string | null;
  description: string | null;
  product_type: 'SINGLE' | 'BUNDLE' | 'COURSE';
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  business_unit_code: string | null;
  is_tax_inclusive: boolean;
  base_price_card: string | null;
  category: string | null;
  time_slots: string[];
  addons: string[];
  sale_channels: string[];
}

