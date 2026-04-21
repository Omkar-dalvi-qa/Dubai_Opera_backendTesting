export interface GetAllPricingRulesParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  is_all?: boolean;
  is_limited?: boolean;
  filters?: Record<string, unknown>;
}

// Product Pricing Rule (child) payload
export interface ProductPricingRulePayload {
  id?: number; // For updates - existing rule ID
  name?: string;
  description?: string;
  ruleType: 'DATE_RANGE' | 'FIXED_DATE' | 'TIME_RANGE' | 'DAYS' | 'ALWAYS';
  price_card_id?: number | null;
  business_unit_id?: number | null;
  validFrom?: string;
  validTo?: string;
  time_slot_range_id?: number | null;
  sale_channel_id?: number | null;
  priority?: number;
  isStackable?: boolean;
  isBlocking?: boolean;
  product_ids?: number[];
  fixed_date?: string;
  days_of_week?: string[];
}

// Pricing Rule Master (parent) create payload
export interface CreatePricingRulePayload {
  name: string;
  description?: string;
  is_active?: boolean;
  productPricingRules?: ProductPricingRulePayload[];
}

// Pricing Rule Master (parent) update payload
export interface UpdatePricingRulePayload {
  name?: string;
  description?: string;
  is_active?: boolean;
  productPricingRules?: ProductPricingRulePayload[];
}
