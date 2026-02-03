export interface PricingRuleTemplate {
  id: number;
  name: string;
  description: string | null;
  business_unit_id: number;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllPricingRuleTemplatesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  business_unit_id?: number;
  is_active?: boolean;
}

export interface CreatePricingRuleTemplatePayload {
  name: string;
  description?: string | null;
  business_unit_id: number;
  product_id: number;
  sale_channel_ids: number[];
  is_active?: boolean;
  configurations?: TemplateConfigurationPayload[];
  update_existing: boolean;
}

export interface TemplateConfigurationPayload {
  date_from: Date | string;
  date_to: Date | string;
  priority_order?: number;
  is_allow_override?: boolean;
  is_active?: boolean;
  config?: TemplateConfigPayload[];
}

export interface TemplateConfigPayload {
  day_of_week: string;
  product_time_slot_id: number;
  price_card_id: number;
  is_active?: boolean;
}

export interface UpdatePricingRuleTemplatePayload {
  name?: string;
  description?: string | null;
  business_unit_id?: number;
  product_id?: number;
  sale_channel_ids?: number[];
  is_active?: boolean;
  configurations?: TemplateConfigurationPayload[];
  update_existing: boolean;
}

