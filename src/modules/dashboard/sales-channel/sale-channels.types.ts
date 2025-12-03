export interface SaleChannel {
  id: string;
  name: string;
  code: string | null;
  commission_type: string | null;
  commission_definition: any;
  api_credentials: any;
  integration_details: any;
  support_email: string | null;
  support_phone: string | null;
  is_active: boolean;
  is_deleted: boolean;
  rate_override_allowed: boolean;
  sale_channel_type_id: string;
  created_at: Date;
  updated_at: Date;
}

export interface CreateSalesChannelPayload {
  name: string;
  code: string;
  commission_type: 'FIXED' | 'PERCENTAGE';
  support_email?: string;
  support_phone?: string;
  is_active?: boolean;
  rate_override_allowed?: boolean;
  sale_channel_type_id: string;
  tokens?: {
    token_key: string;
    token_secret: string;
    valid_from?: Date;
    valid_until?: Date;
    ip_restriction?: string;
    is_active?: boolean;
  }[];
  sale_channel_group?: {
    child_sale_channel_id: string;
    is_active?: boolean;
  }[];
  product_price?: {
    product_id: number;
    price_card_id: string;
    is_active?: boolean;
  }[];
}

export interface UpdateSalesChannelPayload {
  name?: string;
  code?: string;
  commission_type?: 'FIXED' | 'PERCENTAGE';
  support_email?: string;
  support_phone?: string;
  is_active?: boolean;
  rate_override_allowed?: boolean;
  sale_channel_type_id?: string;
  tokens?: {
    token_key: string;
    token_secret: string;
    valid_from?: Date;
    valid_until?: Date;
    ip_restriction?: string;
    is_active?: boolean;
  }[];
  sale_channel_group?: {
    child_sale_channel_id: string;
    is_active?: boolean;
  }[];
  product_price?: {
    product_id: number;
    price_card_id: string;
    is_active?: boolean;
  }[];
}
